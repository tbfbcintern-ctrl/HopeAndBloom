import { apiRequest } from './api.js';

export function getAdminSession() {
  return apiRequest('/api/auth/session');
}

export function loginAdmin(password) {
  return apiRequest('/api/auth/login', { method: 'POST', body: { password } });
}

export function logoutAdmin() {
  return apiRequest('/api/auth/logout', { method: 'POST' });
}
