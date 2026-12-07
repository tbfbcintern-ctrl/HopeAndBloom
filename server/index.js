import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { MongoClient } from 'mongodb';
import { DEFAULT_PROGRAMS } from '../HopeAndBloom-main/HopeAndBloom/src/data/defaultPrograms.js';

const port = Number(process.env.PORT || 3001);
const mongoUri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB;
const adminPassword = process.env.ADMIN_PASSWORD;
const sessionSecret = process.env.SESSION_SECRET;
const sessionCookieName = 'hope_bloom_admin';
const sessionDurationSeconds = 8 * 60 * 60;
const paymentMethods = new Set(['gcash', 'maya', 'card', 'bdo', 'rcbc', 'landbank', 'cash']);
const loginAttempts = new Map();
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

function normalizeText(value, field, maxLength, { required = false } = {}) {
  if (typeof value !== 'string') {
    throw Object.assign(new Error(`${field} must be text.`), { status: 400 });
  }
  const text = value.trim();
  if ((required && !text) || text.length > maxLength) {
    throw Object.assign(new Error(`${field} must be ${required ? 'provided and ' : ''}no more than ${maxLength} characters.`), { status: 400 });
  }
  return text;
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

function requireAdmin(req, res, next) {
  if (!hasValidSession(req)) {
    return res.status(401).json({ error: 'Please sign in to access admin data.' });
  }
  next();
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

function getStringList(value, field, maxLength = 500) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string' && item.length <= maxLength)) {
    throw Object.assign(new Error(`${field} must be a list of text values.`), { status: 400 });
  }
  return value;
}

function validateProgram(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw Object.assign(new Error('Each program must be an object.'), { status: 400 });
  }
  if (typeof value.active !== 'boolean') {
    throw Object.assign(new Error('Program visibility must be set.'), { status: 400 });
  }
  const program = {
    id: normalizeText(value.id, 'Program ID', 100, { required: true }),
    title: normalizeText(value.title, 'Program title', 100, { required: true }),
    age: normalizeText(value.age, 'Program audience', 80, { required: true }),
    description: normalizeText(value.description, 'Program description', 1200, { required: true }),
    active: value.active
  };
  const objectives = getStringList(value.objectives, 'Program objectives', 500);
  if (objectives !== undefined) program.objectives = objectives;
  if (value.implementation !== undefined) {
    program.implementation = normalizeText(value.implementation, 'Program implementation', 5000);
  }
  if (value.assessmentFocus !== undefined) {
    program.assessmentFocus = normalizeText(value.assessmentFocus, 'Program assessment focus', 5000);
  }
  if (value.modules !== undefined) {
    if (!Array.isArray(value.modules) || !value.modules.every((module) => (
      module && typeof module.name === 'string' && typeof module.activities === 'string'
    ))) {
      throw Object.assign(new Error('Program modules must include a name and activities.'), { status: 400 });
    }
    program.modules = value.modules.map((module) => ({
      name: normalizeText(module.name, 'Module name', 200, { required: true }),
      activities: normalizeText(module.activities, 'Module activities', 5000, { required: true })
    }));
  }
  return program;
}

function validateInquiry(body, source) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw Object.assign(new Error('Inquiry details are required.'), { status: 400 });
  }
  return {
    id: crypto.randomUUID(),
    name: normalizeText(body.name, 'Name', 100, { required: true }),
    email: normalizeText(body.email || '', 'Email', 254),
    contactNumber: normalizeText(body.contactNumber || '', 'Contact number', 40, { required: true }),
    childName: normalizeText(body.childName || '', 'Child name', 100),
    age: normalizeText(body.age || '', 'Child age', 50, { required: true }),
    relationship: normalizeText(body.relationship || '', 'Relationship', 60),
    address: normalizeText(body.address || '', 'Address', 300),
    message: normalizeText(body.message || '', 'Message', 3000),
    source,
    comment: '',
    status: 'open',
    createdAt: new Date().toISOString()
  };
}

function validateAppointment(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw Object.assign(new Error('Appointment details are required.'), { status: 400 });
  }
  const appointment = {
    id: crypto.randomUUID(),
    name: normalizeText(body.name, 'Client name', 100, { required: true }),
    date: normalizeText(body.date, 'Appointment date', 10, { required: true }),
    time: normalizeText(body.time, 'Appointment time', 5, { required: true }),
    type: normalizeText(body.type, 'Appointment type', 100, { required: true }),
    notes: normalizeText(body.notes || '', 'Appointment notes', 1000),
    createdAt: new Date().toISOString()
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(appointment.date)) {
    throw Object.assign(new Error('Please provide a valid appointment date.'), { status: 400 });
  }
  const [year, month, day] = appointment.date.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw Object.assign(new Error('Please provide a valid appointment date.'), { status: 400 });
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(appointment.time)) {
    throw Object.assign(new Error('Please provide a valid appointment time.'), { status: 400 });
  }
  const todayInManila = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
  if (appointment.date < todayInManila) {
    throw Object.assign(new Error('Appointments cannot be booked for a date that has already passed.'), {
      status: 400,
      code: 'APPOINTMENT_PAST_DATE'
    });
  }
  return appointment;
}

function validateTestimonial(body, { pending = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw Object.assign(new Error('Testimonial details are required.'), { status: 400 });
  }
  return {
    id: crypto.randomUUID(),
    quote: normalizeText(body.quote, 'Testimonial', 1000, { required: true }),
    author: normalizeText(body.author, 'Display name', 100, { required: true }),
    active: !pending,
    pending,
    createdAt: new Date().toISOString()
  };
}

function validatePromoNotification(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw Object.assign(new Error('Promo selection details are required.'), { status: 400 });
  }
  const parentGuardianName = normalizeText(body.parentGuardianName, 'Parent/guardian name', 100, { required: true });
  if (!body.promo || typeof body.promo.name !== 'string'
    || typeof body.promo.sessions !== 'string' || typeof body.promo.price !== 'string'
    || !paymentMethods.has(body.paymentMethod)) {
    throw Object.assign(new Error('Select a valid demo package and payment method.'), { status: 400 });
  }
  return {
    id: crypto.randomUUID(),
    promoName: normalizeText(body.promo.name, 'Package name', 100, { required: true }),
    sessions: normalizeText(body.promo.sessions, 'Sessions', 100, { required: true }),
    price: normalizeText(body.promo.price, 'Price', 50, { required: true }),
    parentGuardianName,
    paymentMethod: body.paymentMethod,
    createdAt: new Date().toISOString(),
    isRead: false
  };
}

async function start() {
  requireConfiguration();
  mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  const db = mongoClient.db(databaseName);
  const inquiries = db.collection('inquiries');
  const appointments = db.collection('appointments');
  const programs = db.collection('programs');
  const testimonials = db.collection('testimonials');
  const promoNotifications = db.collection('promo_notifications');

  await Promise.all([
    inquiries.createIndex({ createdAt: -1 }),
    appointments.createIndex({ date: 1, time: 1 }, { unique: true }),
    testimonials.createIndex({ active: 1, pending: 1, createdAt: -1 }),
    promoNotifications.createIndex({ isRead: 1, createdAt: -1 })
  ]);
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

  app.get('/api/auth/session', (req, res) => {
    res.json({ authenticated: hasValidSession(req) });
  });

  app.post('/api/auth/login', loginRateLimit, (req, res) => {
    const attempt = loginAttempts.get(req.ip);
    if (!req.body || typeof req.body.password !== 'string' || !safeEqualText(req.body.password, adminPassword)) {
      const current = attempt && attempt.resetAt > Date.now()
        ? attempt
        : { count: 0, resetAt: Date.now() + 15 * 60 * 1000 };
      current.count += 1;
      loginAttempts.set(req.ip, current);
      return res.status(401).json({ error: 'Incorrect admin password.' });
    }
    loginAttempts.delete(req.ip);
    const expiresAt = Date.now() + sessionDurationSeconds * 1000;
    res.cookie(sessionCookieName, createSessionToken(expiresAt), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: sessionDurationSeconds * 1000
    });
    res.json({ authenticated: true });
  });

  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie(sessionCookieName, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/'
    });
    res.status(204).end();
  });

  app.post('/api/inquiries', publicSubmissionRateLimit, async (req, res, next) => {
    try {
      if (req.body?.consent !== true) {
        throw Object.assign(new Error('Please consent to storing your details so Hope & Bloom can respond.'), { status: 400 });
      }
      const inquiry = validateInquiry(req.body, 'website');
      await inquiries.insertOne(inquiry);
      res.status(201).json(serialize(inquiry));
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/admin/inquiries', requireAdmin, async (req, res, next) => {
    try {
      const values = await inquiries.find().sort({ createdAt: -1 }).toArray();
      res.json(values.map(serialize));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin/inquiries', requireAdmin, async (req, res, next) => {
    try {
      const inquiry = validateInquiry(req.body, 'walk-in');
      await inquiries.insertOne(inquiry);
      res.status(201).json(serialize(inquiry));
    } catch (error) {
      next(error);
    }
  });

  app.patch('/api/admin/inquiries/:id', requireAdmin, async (req, res, next) => {
    try {
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw Object.assign(new Error('Inquiry update must be an object.'), { status: 400 });
      }
      const updates = {};
      const editable = {
        name: ['Name', 100, true],
        email: ['Email', 254, false],
        contactNumber: ['Contact number', 40, true],
        childName: ['Child name', 100, false],
        age: ['Child age', 50, true],
        relationship: ['Relationship', 60, false],
        address: ['Address', 300, false],
        message: ['Message', 3000, false],
        comment: ['Internal comment', 1000, false]
      };
      for (const [field, [label, limit, required]] of Object.entries(editable)) {
        if (body[field] !== undefined) {
          updates[field] = normalizeText(body[field], label, limit, { required });
        }
      }
      if (body.status !== undefined) {
        if (body.status !== 'open' && body.status !== 'done') {
          throw Object.assign(new Error('Inquiry status must be open or done.'), { status: 400 });
        }
        updates.status = body.status;
      }
      if (Object.keys(updates).length === 0) {
        throw Object.assign(new Error('No valid inquiry changes were provided.'), { status: 400 });
      }
      const result = await inquiries.updateOne({ id: req.params.id }, { $set: updates });
      if (!result.matchedCount) return res.status(404).json({ error: 'This inquiry no longer exists.' });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/admin/inquiries/:id', requireAdmin, async (req, res, next) => {
    try {
      const result = await inquiries.deleteOne({ id: req.params.id });
      if (!result.deletedCount) return res.status(404).json({ error: 'This inquiry no longer exists.' });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/admin/appointments', requireAdmin, async (req, res, next) => {
    try {
      const values = await appointments.find().sort({ date: 1, time: 1 }).toArray();
      res.json(values.map(serialize));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin/appointments', requireAdmin, async (req, res, next) => {
    try {
      const appointment = validateAppointment(req.body);
      await appointments.insertOne(appointment);
      res.status(201).json(serialize(appointment));
    } catch (error) {
      if (error.code === 11000) {
        const existing = await appointments.findOne({ date: req.body.date, time: req.body.time });
        return res.status(409).json({
          error: `This schedule is full. ${existing?.name || 'Another client'} already has an appointment on ${req.body.date} at ${req.body.time}.`,
          code: 'APPOINTMENT_CONFLICT',
          appointment: existing ? serialize(existing) : null
        });
      }
      next(error);
    }
  });

  app.delete('/api/admin/appointments/:id', requireAdmin, async (req, res, next) => {
    try {
      const result = await appointments.deleteOne({ id: req.params.id });
      if (!result.deletedCount) return res.status(404).json({ error: 'This appointment no longer exists.' });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/programs', async (req, res, next) => {
    try {
      const values = await programs.find({ active: true }).sort({ title: 1 }).toArray();
      res.json(values.map(serialize));
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/admin/programs', requireAdmin, async (req, res, next) => {
    try {
      const values = await programs.find().sort({ title: 1 }).toArray();
      res.json(values.map(serialize));
    } catch (error) {
      next(error);
    }
  });

  app.put('/api/admin/programs', requireAdmin, async (req, res, next) => {
    try {
      if (!Array.isArray(req.body) || req.body.length === 0 || req.body.length > 200) {
        throw Object.assign(new Error('Programs must be a non-empty list of at most 200 items.'), { status: 400 });
      }
      const values = req.body.map(validateProgram);
      const ids = values.map((value) => value.id);
      if (new Set(ids).size !== ids.length) {
        throw Object.assign(new Error('Each program must have a unique ID.'), { status: 400 });
      }
      await programs.bulkWrite(values.map((value) => ({
        updateOne: { filter: { id: value.id }, update: { $set: value }, upsert: true }
      })));
      res.json(values);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/testimonials', async (req, res, next) => {
    try {
      const values = await testimonials.find({ active: true, pending: { $ne: true } })
        .sort({ createdAt: -1 }).toArray();
      res.json(values.map(serialize));
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/admin/testimonials', requireAdmin, async (req, res, next) => {
    try {
      const values = await testimonials.find().sort({ createdAt: -1 }).toArray();
      res.json(values.map(serialize));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/testimonials', publicSubmissionRateLimit, async (req, res, next) => {
    try {
      if (req.body?.consent !== true) {
        throw Object.assign(new Error('Permission to publish this testimonial is required.'), { status: 400 });
      }
      const testimonial = validateTestimonial(req.body, { pending: true });
      await testimonials.insertOne(testimonial);
      res.status(201).json(serialize(testimonial));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin/testimonials', requireAdmin, async (req, res, next) => {
    try {
      const testimonial = validateTestimonial(req.body);
      await testimonials.insertOne(testimonial);
      res.status(201).json(serialize(testimonial));
    } catch (error) {
      next(error);
    }
  });

  app.patch('/api/admin/testimonials/:id', requireAdmin, async (req, res, next) => {
    try {
      const updates = {};
      if (req.body.quote !== undefined) updates.quote = normalizeText(req.body.quote, 'Testimonial', 1000, { required: true });
      if (req.body.author !== undefined) updates.author = normalizeText(req.body.author, 'Display name', 100, { required: true });
      if (req.body.active !== undefined) {
        if (typeof req.body.active !== 'boolean') throw Object.assign(new Error('Visibility must be true or false.'), { status: 400 });
        updates.active = req.body.active;
      }
      if (req.body.pending !== undefined) {
        if (typeof req.body.pending !== 'boolean') throw Object.assign(new Error('Review status must be true or false.'), { status: 400 });
        updates.pending = req.body.pending;
      }
      if (updates.active) updates.pending = false;
      if (Object.keys(updates).length === 0) {
        throw Object.assign(new Error('No valid testimonial changes were provided.'), { status: 400 });
      }
      const result = await testimonials.updateOne({ id: req.params.id }, { $set: updates });
      if (!result.matchedCount) return res.status(404).json({ error: 'This testimonial no longer exists.' });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/admin/testimonials/:id', requireAdmin, async (req, res, next) => {
    try {
      const result = await testimonials.deleteOne({ id: req.params.id });
      if (!result.deletedCount) return res.status(404).json({ error: 'This testimonial no longer exists.' });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/admin/promo-notifications', requireAdmin, async (req, res, next) => {
    try {
      const values = await promoNotifications.find().sort({ createdAt: -1 }).toArray();
      res.json(values.map(serialize));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/promo-notifications', publicSubmissionRateLimit, async (req, res, next) => {
    try {
      const notification = validatePromoNotification(req.body);
      await promoNotifications.insertOne(notification);
      res.status(201).json(serialize(notification));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin/promo-notifications/read', requireAdmin, async (req, res, next) => {
    try {
      await promoNotifications.updateMany({ isRead: false }, { $set: { isRead: true } });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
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
