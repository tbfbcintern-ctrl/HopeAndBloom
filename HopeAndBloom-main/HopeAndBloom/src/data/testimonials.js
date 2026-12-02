import { readStoredJson, writeStoredJson } from './storage.js';

const STORAGE_KEY = 'hope-and-bloom:demo-testimonials:v1';
export const TESTIMONIALS_UPDATED_EVENT = 'hope-and-bloom:testimonials-updated';

function isTestimonial(value) {
  return value !== null
    && typeof value === 'object'
    && typeof value.id === 'string'
    && typeof value.quote === 'string'
    && typeof value.author === 'string'
    && typeof value.active === 'boolean';
}

export function getTestimonials() {
  const testimonials = readStoredJson(
    STORAGE_KEY,
    'Saved demo testimonials are unreadable. Clear this site’s local storage and try again.'
  );
  if (testimonials === null) {
    return [];
  }

  if (!Array.isArray(testimonials) || !testimonials.every(isTestimonial)) {
    throw new Error('Saved demo testimonials have an invalid format. Clear this site’s local storage and try again.');
  }

  return testimonials;
}

export function saveTestimonials(testimonials) {
  if (!Array.isArray(testimonials) || !testimonials.every(isTestimonial)) {
    throw new Error('Testimonials must include a quote, display name, and visibility status.');
  }

  getTestimonials();

  const ids = testimonials.map((testimonial) => testimonial.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error('Each testimonial must have a unique ID.');
  }

  const hasInvalidContent = testimonials.some((testimonial) => (
    !testimonial.id.trim()
    || !testimonial.quote.trim()
    || testimonial.quote.length > 1000
    || !testimonial.author.trim()
    || testimonial.author.length > 100
  ));
  if (hasInvalidContent) {
    throw new Error('Add a quote and display name within the allowed length.');
  }

  writeStoredJson(STORAGE_KEY, testimonials, TESTIMONIALS_UPDATED_EVENT);
}
