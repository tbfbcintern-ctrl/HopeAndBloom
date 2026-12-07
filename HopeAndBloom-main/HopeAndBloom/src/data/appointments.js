import { apiRequest, notifyDataUpdated } from './api.js';

export const APPOINTMENTS_UPDATED_EVENT = 'hope-and-bloom:appointments-updated';

export function getDemoAppointments() {
  return apiRequest('/api/admin/appointments');
}

export async function saveDemoAppointment({ name, date, time, type, notes }) {
  const appointment = {
    name: name.trim(),
    date: date.trim(),
    time: time.trim(),
    type: type.trim(),
    notes: notes.trim()
  };
  if (!appointment.name || !appointment.type || !/^\d{4}-\d{2}-\d{2}$/.test(appointment.date)) {
    throw new Error('Please provide a client name, appointment date, and appointment type.');
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(appointment.time)) {
    throw new Error('Please provide a valid appointment time.');
  }

  const savedAppointment = await apiRequest('/api/admin/appointments', {
    method: 'POST',
    body: appointment
  });
  notifyDataUpdated(APPOINTMENTS_UPDATED_EVENT);
  return savedAppointment;
}

export async function deleteDemoAppointment(id) {
  await apiRequest(`/api/admin/appointments/${encodeURIComponent(id)}`, { method: 'DELETE' });
  notifyDataUpdated(APPOINTMENTS_UPDATED_EVENT);
}
