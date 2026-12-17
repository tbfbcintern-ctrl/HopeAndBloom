import {
  normalizeText,
  parseAmountCents,
  validateAppointment,
  validateInquiry,
  validateProgram,
  validateTestimonial
} from './validation.js';

export function registerApiRoutes(app, dependencies) {
  const {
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
  } = dependencies;

  // Administrator and parent authentication.
  app.get('/api/auth/session', (req, res) => {
    res.json({ authenticated: hasValidSession(req) });
  });

  app.post('/api/auth/login', loginRateLimit, async (req, res, next) => {
    try {
      const attempt = loginAttempts.get(req.ip);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const admin = await adminAccounts.findOne({ id: 'primary' });
      const passwordHash = admin?.passwordHash || `${'00'.repeat(16)}:${'00'.repeat(64)}`;
      const validPassword = password.length <= 128
        && verifyPassword(password.slice(0, 128), passwordHash);
      if (!validPassword) {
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
    } catch (error) {
      next(error);
    }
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

  app.get('/api/parent/auth/session', async (req, res, next) => {
    try {
      const parentId = getParentSessionId(req);
      const parent = parentId ? await parents.findOne({ id: parentId }) : null;
      res.json({
        authenticated: Boolean(parent),
        status: parent?.status || null,
        parentName: parent?.name || null
      });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/parent/auth/signup', publicSubmissionRateLimit, async (req, res, next) => {
    try {
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        throw Object.assign(new Error('Please provide your account details.'), { status: 400 });
      }
      const name = normalizeText(req.body.name, 'Parent/guardian name', 100, { required: true });
      const email = normalizeText(req.body.email, 'Email', 254, { required: true }).toLowerCase();
      const requestedChildName = normalizeText(req.body.childName, 'Child name', 100, { required: true });
      const password = req.body.password;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw Object.assign(new Error('Please provide a valid email address.'), { status: 400 });
      }
      if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
        throw Object.assign(new Error('Choose a password between 12 and 128 characters.'), { status: 400 });
      }
      const parent = {
        id: crypto.randomUUID(),
        name,
        email,
        requestedChildName,
        passwordHash: hashPassword(password),
        status: 'pending',
        childIds: [],
        createdAt: new Date().toISOString()
      };
      await parents.insertOne(parent);
      res.status(201).json({ created: true, status: parent.status });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ error: 'An account already exists for this email address.' });
      }
      next(error);
    }
  });

  app.post('/api/parent/auth/login', createParentRateLimit(parentLoginAttempts), async (req, res, next) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const parent = email ? await parents.findOne({ email }) : null;
      const passwordHash = parent?.passwordHash || `${'00'.repeat(16)}:${'00'.repeat(64)}`;
      const passwordMatches = verifyPassword(password.slice(0, 128), passwordHash);
      const validPassword = Boolean(parent) && password.length <= 128 && passwordMatches;
      if (!parent || !validPassword) {
        const attempt = parentLoginAttempts.get(req.ip);
        const current = attempt && attempt.resetAt > Date.now()
          ? attempt
          : { count: 0, resetAt: Date.now() + 15 * 60 * 1000 };
        current.count += 1;
        parentLoginAttempts.set(req.ip, current);
        return res.status(401).json({ error: 'Incorrect email or password.' });
      }
      parentLoginAttempts.delete(req.ip);
      const expiresAt = Date.now() + sessionDurationSeconds * 1000;
      res.cookie(parentSessionCookieName, createParentSessionToken(parent.id, expiresAt), {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: sessionDurationSeconds * 1000
      });
      res.json({ authenticated: true, status: parent.status, parentName: parent.name });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/parent/auth/logout', (req, res) => {
    res.clearCookie(parentSessionCookieName, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/'
    });
    res.status(204).end();
  });

  const requireParent = async (req, res, next) => {
    try {
      const parentId = getParentSessionId(req);
      const parent = parentId ? await parents.findOne({ id: parentId }) : null;
      if (!parent) return res.status(401).json({ error: 'Please sign in to access the parent portal.' });
      req.parent = parent;
      next();
    } catch (error) {
      next(error);
    }
  };

  // Parent portal data and staff management.
  app.get('/api/parent/portal', requireParent, async (req, res, next) => {
    try {
      if (req.parent.status !== 'active') {
        return res.status(403).json({ error: 'Your account is waiting for center verification.' });
      }
      const childRecords = await children.find({ parentId: req.parent.id }).sort({ name: 1 }).toArray();
      if (!childRecords.length) {
        return res.status(403).json({ error: 'Your child link needs to be verified by the center.' });
      }
      const childIds = childRecords.map((child) => child.id);
      const [updates, childAppointments, announcements, childPromoSubscriptions] = await Promise.all([
        parentUpdates.find({ type: { $in: ['attendance', 'progress'] }, childId: { $in: childIds } })
          .sort({ date: -1, createdAt: -1 }).toArray(),
        appointments.find({ childId: { $in: childIds } }, { projection: { notes: 0 } })
          .sort({ date: 1, time: 1 }).toArray(),
        parentUpdates.find({ type: 'announcement' }).sort({ date: -1, createdAt: -1 }).toArray(),
        promoSubscriptions.find({ childId: { $in: childIds } }).sort({ createdAt: -1 }).toArray()
      ]);
      res.json({
        children: childRecords.map((child) => ({ id: child.id, name: child.name })),
        updates: updates.map(serialize),
        appointments: childAppointments.map(serialize),
        announcements: announcements.map(serialize),
        subscriptions: childPromoSubscriptions.map(serialize)
      });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/admin/parent-portal', requireAdmin, async (req, res, next) => {
    try {
      const [accounts, childRecords, subscriptions] = await Promise.all([
        parents.find({}, { projection: { passwordHash: 0 } }).sort({ createdAt: -1 }).toArray(),
        children.find().sort({ name: 1 }).toArray(),
        promoSubscriptions.find().sort({ createdAt: -1 }).toArray()
      ]);
      res.json({
        accounts: accounts.map(serialize),
        children: childRecords.map(serialize),
        subscriptions: subscriptions.map(serialize)
      });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin/parent-portal/parents/:id/approve', requireAdmin, async (req, res, next) => {
    try {
      const childName = normalizeText(req.body?.childName, 'Child name', 100, { required: true });
      const parent = await parents.findOne({ id: req.params.id, status: 'pending' });
      if (!parent) return res.status(404).json({ error: 'This pending parent account no longer exists.' });
      const child = {
        id: crypto.randomUUID(),
        name: childName,
        parentId: parent.id,
        createdAt: new Date().toISOString()
      };
      await children.insertOne(child);
      const result = await parents.updateOne(
        { id: parent.id, status: 'pending' },
        { $set: { status: 'active', childIds: [child.id], approvedAt: new Date().toISOString() } }
      );
      if (!result.matchedCount) {
        await children.deleteOne({ id: child.id });
        return res.status(409).json({ error: 'This account was already approved.' });
      }
      res.status(201).json({ child: serialize(child) });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin/parent-portal/parents/:id/children', requireAdmin, async (req, res, next) => {
    try {
      const childName = normalizeText(req.body?.childName, 'Child name', 100, { required: true });
      const parent = await parents.findOne({ id: req.params.id, status: 'active' });
      if (!parent) return res.status(404).json({ error: 'This active parent account no longer exists.' });
      const child = {
        id: crypto.randomUUID(),
        name: childName,
        parentId: parent.id,
        createdAt: new Date().toISOString()
      };
      await children.insertOne(child);
      const result = await parents.updateOne(
        { id: parent.id, status: 'active' },
        { $addToSet: { childIds: child.id } }
      );
      if (!result.matchedCount) {
        await children.deleteOne({ id: child.id });
        return res.status(404).json({ error: 'This active parent account no longer exists.' });
      }
      res.status(201).json({ child: serialize(child) });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin/parent-portal/subscriptions', requireAdmin, async (req, res, next) => {
    try {
      const childId = normalizeText(req.body?.childId, 'Child', 100, { required: true });
      const child = await children.findOne({ id: childId });
      const parent = child ? await parents.findOne({ id: child.parentId, status: 'active' }) : null;
      if (!child || !parent) {
        throw Object.assign(new Error('Choose a child linked to a verified parent account.'), { status: 400 });
      }
      const subscription = {
        id: crypto.randomUUID(),
        childId: child.id,
        promoName: normalizeText(req.body?.promoName, 'Promo package', 100, { required: true }),
        sessions: normalizeText(req.body?.sessions, 'Sessions or inclusions', 100, { required: true }),
        totalAmountCents: parseAmountCents(req.body?.totalAmount, 'Package total'),
        paidAmountCents: 0,
        payments: [],
        createdAt: new Date().toISOString()
      };
      await promoSubscriptions.insertOne(subscription);
      res.status(201).json(serialize(subscription));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin/parent-portal/subscriptions/:id/payments', requireAdmin, async (req, res, next) => {
    try {
      const amountCents = parseAmountCents(req.body?.amount, 'Payment amount');
      if (!paymentMethods.has(req.body?.paymentMethod)) {
        throw Object.assign(new Error('Choose a valid payment method.'), { status: 400 });
      }
      const subscription = await promoSubscriptions.findOne({ id: req.params.id });
      if (!subscription) {
        return res.status(404).json({ error: 'This promo subscription no longer exists.' });
      }
      if (amountCents > subscription.totalAmountCents - subscription.paidAmountCents) {
        throw Object.assign(new Error('Payment amount cannot exceed the remaining balance.'), { status: 400 });
      }
      const payment = {
        id: crypto.randomUUID(),
        amountCents,
        paymentMethod: req.body.paymentMethod,
        recordedAt: new Date().toISOString()
      };
      const result = await promoSubscriptions.updateOne(
        {
          id: subscription.id,
          paidAmountCents: subscription.paidAmountCents,
          totalAmountCents: { $gte: subscription.paidAmountCents + amountCents }
        },
        {
          $inc: { paidAmountCents: amountCents },
          $push: { payments: payment }
        }
      );
      if (!result.matchedCount) {
        return res.status(409).json({ error: 'The balance changed. Refresh the page and try again.' });
      }
      res.status(201).json({ payment });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin/parent-portal/updates', requireAdmin, async (req, res, next) => {
    try {
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        throw Object.assign(new Error('Family update details are required.'), { status: 400 });
      }
      const { type } = req.body;
      if (!['attendance', 'progress', 'announcement'].includes(type)) {
        throw Object.assign(new Error('Choose attendance, progress, or announcement.'), { status: 400 });
      }
      const date = normalizeText(req.body.date, 'Date', 10, { required: true });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw Object.assign(new Error('Please provide a valid date.'), { status: 400 });
      }
      const [year, month, day] = date.split('-').map(Number);
      const dateValue = new Date(Date.UTC(year, month - 1, day));
      if (dateValue.getUTCFullYear() !== year || dateValue.getUTCMonth() !== month - 1 || dateValue.getUTCDate() !== day) {
        throw Object.assign(new Error('Please provide a valid date.'), { status: 400 });
      }
      const title = normalizeText(req.body.title, type === 'attendance' ? 'Attendance status' : 'Title', 120, { required: true });
      if (type === 'attendance' && !['Present', 'Absent', 'Late', 'Excused'].includes(title)) {
        throw Object.assign(new Error('Choose a valid attendance status.'), { status: 400 });
      }
      const details = normalizeText(req.body.details || '', 'Details', 1000);
      const childId = type === 'announcement'
        ? null
        : normalizeText(req.body.childId, 'Child', 100, { required: true });
      if (childId && !await children.findOne({ id: childId })) {
        throw Object.assign(new Error('Choose a child linked to a parent account.'), { status: 400 });
      }
      const update = {
        id: crypto.randomUUID(),
        type,
        childId,
        date,
        title,
        details,
        createdAt: new Date().toISOString()
      };
      await parentUpdates.insertOne(update);
      res.status(201).json(serialize(update));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin/parent-portal/appointments', requireAdmin, async (req, res, next) => {
    try {
      const childId = normalizeText(req.body?.childId, 'Child', 100, { required: true });
      const child = await children.findOne({ id: childId });
      if (!child) throw Object.assign(new Error('Choose a child linked to a parent account.'), { status: 400 });
      const appointment = validateAppointment({
        ...req.body,
        name: child.name
      });
      appointment.childId = child.id;
      await appointments.insertOne(appointment);
      res.status(201).json(serialize(appointment));
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ error: 'That appointment time is already booked.' });
      }
      next(error);
    }
  });

  // Inquiry and appointment management.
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

  // Programs, testimonials, and promo notifications.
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

  app.post('/api/admin/promo-notifications/read', requireAdmin, async (req, res, next) => {
    try {
      await promoNotifications.updateMany({ isRead: false }, { $set: { isRead: true } });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

}
