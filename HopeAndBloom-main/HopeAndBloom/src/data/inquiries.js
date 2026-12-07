import { apiRequest, notifyDataUpdated } from './api.js';

export const INQUIRIES_UPDATED_EVENT = 'hope-and-bloom:inquiries-updated';

export function getDemoInquiries() {
  return apiRequest('/api/admin/inquiries');
}

export async function saveDemoInquiry({
  name,
  email = '',
  contactNumber = '',
  childName = '',
  age = '',
  relationship = '',
  address = '',
  message = '',
  consent = false,
  source = 'website'
}) {
  const inquiry = {
    name: name.trim(),
    email: email.trim(),
    contactNumber: contactNumber.trim(),
    childName: childName.trim(),
    age: age.trim(),
    relationship: relationship.trim(),
    address: address.trim(),
    message: message.trim()
  };
  if (!inquiry.name || !inquiry.contactNumber || !inquiry.age) {
    throw new Error('Please provide a name, contact number, and child age.');
  }

  const savedInquiry = await apiRequest(
    source === 'walk-in' ? '/api/admin/inquiries' : '/api/inquiries',
    { method: 'POST', body: { ...inquiry, consent: source === 'walk-in' || consent } }
  );
  notifyDataUpdated(INQUIRIES_UPDATED_EVENT);
  return savedInquiry;
}

export async function deleteDemoInquiry(id) {
  await apiRequest(`/api/admin/inquiries/${encodeURIComponent(id)}`, { method: 'DELETE' });
  notifyDataUpdated(INQUIRIES_UPDATED_EVENT);
}

export async function updateDemoInquiry(id, updates) {
  await apiRequest(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: updates
  });
  notifyDataUpdated(INQUIRIES_UPDATED_EVENT);
}
