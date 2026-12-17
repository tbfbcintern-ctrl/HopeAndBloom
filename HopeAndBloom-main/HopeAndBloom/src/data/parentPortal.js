import { apiRequest } from './api.js';

export function getParentSession() {
  return apiRequest('/api/parent/auth/session');
}

export function signUpParent(details) {
  return apiRequest('/api/parent/auth/signup', { method: 'POST', body: details });
}

export function loginParent(details) {
  return apiRequest('/api/parent/auth/login', { method: 'POST', body: details });
}

export function logoutParent() {
  return apiRequest('/api/parent/auth/logout', { method: 'POST' });
}

export function getParentPortal() {
  return apiRequest('/api/parent/portal');
}

export function getAdminParentPortal() {
  return apiRequest('/api/admin/parent-portal');
}

export function approveParentAccount(id, childName) {
  return apiRequest(`/api/admin/parent-portal/parents/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    body: { childName }
  });
}

export function addParentChild(id, childName) {
  return apiRequest(`/api/admin/parent-portal/parents/${encodeURIComponent(id)}/children`, {
    method: 'POST',
    body: { childName }
  });
}

export function addParentUpdate(update) {
  return apiRequest('/api/admin/parent-portal/updates', { method: 'POST', body: update });
}

export function addParentAppointment(appointment) {
  return apiRequest('/api/admin/parent-portal/appointments', {
    method: 'POST',
    body: appointment
  });
}

export function addParentPromoSubscription(subscription) {
  return apiRequest('/api/admin/parent-portal/subscriptions', {
    method: 'POST',
    body: subscription
  });
}

export function addParentPromoPayment(id, payment) {
  return apiRequest(`/api/admin/parent-portal/subscriptions/${encodeURIComponent(id)}/payments`, {
    method: 'POST',
    body: payment
  });
}
