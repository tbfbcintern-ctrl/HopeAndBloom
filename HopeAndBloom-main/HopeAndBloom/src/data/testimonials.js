import { apiRequest, notifyDataUpdated } from './api.js';

export const TESTIMONIALS_UPDATED_EVENT = 'hope-and-bloom:testimonials-updated';

export function getTestimonials() {
  return apiRequest('/api/testimonials');
}

export function getAdminTestimonials() {
  return apiRequest('/api/admin/testimonials');
}

export async function createTestimonial({ quote, author }) {
  const testimonial = await apiRequest('/api/admin/testimonials', {
    method: 'POST',
    body: { quote: quote.trim(), author: author.trim() }
  });
  notifyDataUpdated(TESTIMONIALS_UPDATED_EVENT);
  return testimonial;
}

export async function updateTestimonial(id, updates) {
  await apiRequest(`/api/admin/testimonials/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: updates
  });
  notifyDataUpdated(TESTIMONIALS_UPDATED_EVENT);
}

export async function deleteTestimonial(id) {
  await apiRequest(`/api/admin/testimonials/${encodeURIComponent(id)}`, { method: 'DELETE' });
  notifyDataUpdated(TESTIMONIALS_UPDATED_EVENT);
}

export async function submitTestimonial({ quote, author, consent }) {
  if (!consent) {
    throw new Error('Permission to publish this testimonial is required.');
  }
  const testimonial = await apiRequest('/api/testimonials', {
    method: 'POST',
    body: { quote: quote.trim(), author: author.trim(), consent }
  });
  notifyDataUpdated(TESTIMONIALS_UPDATED_EVENT);
  return testimonial;
}
