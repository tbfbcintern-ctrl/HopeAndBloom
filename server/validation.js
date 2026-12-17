import crypto from 'node:crypto';

export function normalizeText(value, field, maxLength, { required = false } = {}) {
  if (typeof value !== 'string') {
    throw Object.assign(new Error(`${field} must be text.`), { status: 400 });
  }
  const text = value.trim();
  if ((required && !text) || text.length > maxLength) {
    throw Object.assign(new Error(`${field} must be ${required ? 'provided and ' : ''}no more than ${maxLength} characters.`), { status: 400 });
  }
  return text;
}

function getStringList(value, field, maxLength = 500) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string' && item.length <= maxLength)) {
    throw Object.assign(new Error(`${field} must be a list of text values.`), { status: 400 });
  }
  return value;
}

export function validateProgram(value) {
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

export function validateInquiry(body, source) {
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

export function validateAppointment(body) {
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

export function validateTestimonial(body, { pending = false } = {}) {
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

export function parseAmountCents(value, field) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw Object.assign(new Error(`${field} must be a valid amount.`), { status: 400 });
  }
  const text = String(value).trim();
  if (!/^(?:0|[1-9]\d{0,5})(?:\.\d{1,2})?$/.test(text)) {
    throw Object.assign(new Error(`${field} must be between PHP 0.01 and PHP 999,999.99.`), { status: 400 });
  }
  const amountCents = Math.round(Number(text) * 100);
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    throw Object.assign(new Error(`${field} must be greater than zero.`), { status: 400 });
  }
  return amountCents;
}
