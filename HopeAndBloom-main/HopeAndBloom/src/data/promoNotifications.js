import { apiRequest, notifyDataUpdated } from './api.js';

export const PROMO_NOTIFICATIONS_UPDATED_EVENT = 'hope-and-bloom:promo-notifications-updated';

export function getPromoNotifications() {
  return apiRequest('/api/admin/promo-notifications');
}

export async function markPromoNotificationsRead() {
  await apiRequest('/api/admin/promo-notifications/read', { method: 'POST' });
  notifyDataUpdated(PROMO_NOTIFICATIONS_UPDATED_EVENT);
}
