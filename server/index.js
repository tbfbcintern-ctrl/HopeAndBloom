import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { MongoClient } from 'mongodb';
import { registerApiRoutes } from './routes.js';
import { registerPaymentRoutes } from './paymentRoutes.js';
import { DEFAULT_PROGRAMS } from '../HopeAndBloom-main/HopeAndBloom/src/data/defaultPrograms.js';

const port = Number(process.env.PORT || 3001);
const mongoUri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB;
const parentDatabaseName = process.env.MONGODB_PARENT_DB || 'hope_and_bloom_parents';
const adminDatabaseName = process.env.MONGODB_ADMIN_DB || 'hope_and_bloom_admin';
const adminPassword = process.env.ADMIN_PASSWORD;
const sessionSecret = process.env.SESSION_SECRET;
const sessionCookieName = 'hope_bloom_admin';
const parentSessionCookieName = 'hope_bloom_parent';
const sessionDurationSeconds = 8 * 60 * 60;
const loginAttempts = new Map();
const parentLoginAttempts = new Map();
const publicSubmissionAttempts = new Map();
const app = express();
let mongoClient;
const frontendDist = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../HopeAndBloom-main/HopeAndBloom/dist'
);

function requireConfiguration() {
  const missing = [];
  const isPlaceholder = (value) => /replace-with|<[^>]+>/i.test(value || '');
  if (!mongoUri || isPlaceholder(mongoUri)) missing.push('MONGODB_URI');
  if (!databaseName) missing.push('MONGODB_DB');
  if ([databaseName, parentDatabaseName, adminDatabaseName].filter(Boolean).length === 3
    && new Set([databaseName, parentDatabaseName, adminDatabaseName]).size !== 3) {
    missing.push('MONGODB_DB, MONGODB_PARENT_DB, and MONGODB_ADMIN_DB must be different databases');
  }
  if (!adminPassword || adminPassword.length < 16 || isPlaceholder(adminPassword)) {
    missing.push('ADMIN_PASSWORD (a unique value of at least 16 characters)');
  }
  if (!sessionSecret || sessionSecret.length < 32 || isPlaceholder(sessionSecret)) {
    missing.push('SESSION_SECRET (at least 32 random characters)');
  }
  if (process.env.TRUST_PROXY_HOPS !== undefined
    && (!/^\d+$/.test(process.env.TRUST_PROXY_HOPS) || Number(process.env.TRUST_PROXY_HOPS) < 1)) {
    missing.push('TRUST_PROXY_HOPS (a positive integer when configured)');
  }
  if (missing.length) {
    throw new Error(`Missing or invalid server configuration: ${missing.join(', ')}.`);
  }
}

function serialize(document) {
  if (!document) return document;
  const { _id, ...value } = document;
  return value;
}

function createSessionToken(expiresAt) {
  const expiry = String(expiresAt);
  const signature = crypto.createHmac('sha256', sessionSecret).update(expiry).digest('hex');
  return `${expiry}.${signature}`;
}

function hasValidSession(req) {
  let cookies;
  try {
    cookies = Object.fromEntries(
      (req.headers.cookie || '')
        .split(';')
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const separator = part.indexOf('=');
          return separator === -1
            ? [part, '']
            : [part.slice(0, separator), decodeURIComponent(part.slice(separator + 1))];
        })
    );
  } catch {
    return false;
  }
  const token = cookies[sessionCookieName];
  if (!token) return false;

  const [expiry, signature, extra] = token.split('.');
  if (!expiry || !signature || extra || !/^\d+$/.test(expiry) || Number(expiry) <= Date.now()) {
    return false;
  }

  const expected = crypto.createHmac('sha256', sessionSecret).update(expiry).digest();
  let actual;
  try {
    actual = Buffer.from(signature, 'hex');
  } catch {
    return false;
  }
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function getParentSessionId(req) {
  let cookies;
  try {
    cookies = Object.fromEntries(
      (req.headers.cookie || '')
        .split(';')
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const separator = part.indexOf('=');
          return separator === -1
            ? [part, '']
            : [part.slice(0, separator), decodeURIComponent(part.slice(separator + 1))];
        })
    );
  } catch {
    return null;
  }
  const token = cookies[parentSessionCookieName];
  if (!token) return null;
  const [parentId, expiry, signature, extra] = token.split('.');
  if (!parentId || !expiry || !signature || extra || !/^\d+$/.test(expiry) || Number(expiry) <= Date.now()) {
    return null;
  }
  const payload = `${parentId}.${expiry}`;
  const expected = crypto.createHmac('sha256', sessionSecret).update(payload).digest();
  const actual = Buffer.from(signature, 'hex');
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  return parentId;
}

function createParentSessionToken(parentId, expiresAt) {
  const payload = `${parentId}.${expiresAt}`;
  const signature = crypto.createHmac('sha256', sessionSecret).update(payload).digest('hex');
  return `${payload}.${signature}`;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

function verifyPassword(password, passwordHash) {
  const [saltHex, hashHex] = passwordHash.split(':');
  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function requireAdmin(req, res, next) {
  if (!hasValidSession(req)) {
    return res.status(401).json({ error: 'Please sign in to access admin data.' });
  }
  next();
}

function createParentRateLimit(attempts) {
  return (req, res, next) => {
    const now = Date.now();
    const attempt = attempts.get(req.ip);
    if (attempt && attempt.resetAt > now && attempt.count >= 5) {
      return res.status(429).json({ error: 'Too many sign-in attempts. Try again in 15 minutes.' });
    }
    next();
  };
}

function rejectCrossOriginWrites(req, res, next) {
  const origin = req.get('origin');
  let parsedOrigin;
  try {
    parsedOrigin = origin ? new URL(origin) : undefined;
  } catch {
    return res.status(403).json({ error: 'Invalid request origin.' });
  }
  const requestOrigin = `${req.protocol}://${req.get('host')}`;
  const isLocalDevelopmentOrigin = process.env.NODE_ENV === 'development'
    && parsedOrigin?.protocol === 'http:'
    && ['localhost', '127.0.0.1', '[::1]'].includes(parsedOrigin.hostname);
  if (
    (parsedOrigin && parsedOrigin.origin !== requestOrigin && !isLocalDevelopmentOrigin)
    || req.get('sec-fetch-site') === 'cross-site'
  ) {
    return res.status(403).json({ error: 'Cross-origin requests are not allowed.' });
  }
  next();
}

function publicSubmissionRateLimit(req, res, next) {
  const now = Date.now();
  const key = `${req.ip}:${req.path}`;
  const attempt = publicSubmissionAttempts.get(key);
  if (attempt && attempt.resetAt > now && attempt.count >= 10) {
    return res.status(429).json({ error: 'Too many submissions. Please try again later.' });
  }
  if (!attempt || attempt.resetAt <= now) {
    publicSubmissionAttempts.set(key, { count: 0, resetAt: now + 15 * 60 * 1000 });
  }
  publicSubmissionAttempts.get(key).count += 1;
  if (publicSubmissionAttempts.size > 1000) {
    for (const [entry, value] of publicSubmissionAttempts) {
      if (value.resetAt <= now) publicSubmissionAttempts.delete(entry);
    }
  }
  next();
}

function loginRateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip;
  const attempt = loginAttempts.get(key);
  if (attempt && attempt.resetAt > now && attempt.count >= 5) {
    return res.status(429).json({ error: 'Too many sign-in attempts. Try again in 15 minutes.' });
  }
  if (!attempt || attempt.resetAt <= now) {
    loginAttempts.set(key, { count: 0, resetAt: now + 15 * 60 * 1000 });
  }
  next();
}

function safeEqualText(actual, expected) {
  const actualBytes = Buffer.from(actual);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length
    && crypto.timingSafeEqual(actualBytes, expectedBytes);
}

async function start() {
  requireConfiguration();
  mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  const db = mongoClient.db(databaseName);
  const parentDb = mongoClient.db(parentDatabaseName);
  const adminDb = mongoClient.db(adminDatabaseName);
  const inquiries = db.collection('inquiries');
  const appointments = db.collection('appointments');
  const programs = db.collection('programs');
  const testimonials = db.collection('testimonials');
  const promoNotifications = db.collection('promo_notifications');
  const promoPayments = db.collection('promo_payments');
  const parents = parentDb.collection('parent_accounts');
  const promoSubscriptions = parentDb.collection('promo_subscriptions');
  const adminAccounts = adminDb.collection('admin_accounts');
  const children = db.collection('children');
  const parentUpdates = db.collection('parent_updates');
  const parentMigrations = parentDb.collection('schema_migrations');

  await Promise.all([
    inquiries.createIndex({ createdAt: -1 }),
    appointments.createIndex({ date: 1, time: 1 }, { unique: true }),
    testimonials.createIndex({ active: 1, pending: 1, createdAt: -1 }),
    promoNotifications.createIndex({ isRead: 1, createdAt: -1 }),
    promoPayments.createIndex({ referenceNumber: 1 }, { unique: true }),
    parents.createIndex({ email: 1 }, { unique: true }),
    promoSubscriptions.createIndex({ childId: 1, createdAt: -1 }),
    adminAccounts.createIndex({ id: 1 }, { unique: true }),
    children.createIndex({ parentId: 1 }),
    parentUpdates.createIndex({ childId: 1, date: -1 }),
    appointments.createIndex({ childId: 1, date: 1 })
  ]);
  const parentMigrationId = 'copy-parent-accounts-from-main-v1';
  if (!await parentMigrations.findOne({ _id: parentMigrationId })) {
    const legacyParents = await db.collection('parent_accounts').find().toArray();
    if (legacyParents.length) {
      await parents.bulkWrite(legacyParents.map((parent) => ({
        updateOne: {
          filter: { id: parent.id },
          update: { $setOnInsert: parent },
          upsert: true
        }
      })));
    }
    await parentMigrations.insertOne({ _id: parentMigrationId, completedAt: new Date().toISOString() });
  }
  const adminPasswordHash = hashPassword(adminPassword);
  const adminUpdatedAt = new Date().toISOString();
  await adminAccounts.updateOne(
    { id: 'primary' },
    {
      $set: { passwordHash: adminPasswordHash, updatedAt: adminUpdatedAt },
      $setOnInsert: { id: 'primary', createdAt: adminUpdatedAt }
    },
    { upsert: true }
  );
  await programs.bulkWrite(DEFAULT_PROGRAMS.map((program) => ({
    updateOne: {
      filter: { id: program.id },
      update: { $setOnInsert: program },
      upsert: true
    }
  })));

  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY_HOPS) {
    app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));
  }
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '32kb' }));
  app.use('/api', rejectCrossOriginWrites);

  registerPaymentRoutes(app, {
    promoPayments,
    promoNotifications,
    publicSubmissionRateLimit,
    requireAdmin,
    crypto
  });

  registerApiRoutes(app, {
    adminAccounts,
    parents,
    children,
    promoSubscriptions,
    parentUpdates,
    appointments,
    inquiries,
    programs,
    testimonials,
    promoNotifications,
    sessionDurationSeconds,
    sessionCookieName,
    parentSessionCookieName,
    loginAttempts,
    parentLoginAttempts,
    createSessionToken,
    hasValidSession,
    getParentSessionId,
    createParentSessionToken,
    hashPassword,
    verifyPassword,
    requireAdmin,
    createParentRateLimit,
    loginRateLimit,
    publicSubmissionRateLimit,
    safeEqualText,
    serialize,
    crypto
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));
  app.use(express.static(frontendDist));
  app.get(/.*/, (req, res, next) => {
    res.sendFile(path.join(frontendDist, 'index.html'), (error) => {
      if (error) next(error);
    });
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof SyntaxError && 'body' in error) {
      return res.status(400).json({ error: 'Request body must be valid JSON.' });
    }
    const status = Number.isInteger(error.status) ? error.status : 500;
    if (status >= 500) {
      console.error('API request failed:', error.name, error.code || 'NO_ERROR_CODE');
    }
    res.status(status).json({
      error: status >= 500 ? 'The request could not be completed. Please try again.' : error.message,
      ...(error.code ? { code: error.code } : {})
    });
  });

  const server = app.listen(port, () => {
    console.log(`Hope & Bloom API listening on port ${port}.`);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      server.close(async () => {
        await mongoClient.close();
        process.exit(0);
      });
    });
  }
}

start().catch(async (error) => {
  if (error.message.startsWith('Missing or invalid server configuration:')) {
    console.error(error.message);
  } else {
    console.error(
      'Unable to start the Hope & Bloom API. Check the MongoDB connection, network access, and credentials.',
      error.name,
      error.code || 'NO_ERROR_CODE'
    );
  }
  if (mongoClient) await mongoClient.close().catch(() => {});
  process.exitCode = 1;
});
