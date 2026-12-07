import { apiRequest, notifyDataUpdated } from './api.js';

export const PROMO_NOTIFICATIONS_UPDATED_EVENT = 'hope-and-bloom:promo-notifications-updated';

export function getDemoPromoNotifications() {
  return apiRequest('/api/admin/promo-notifications');
}

export async function recordDemoPromoNotification(promo, paymentMethod, parentGuardianName) {
  if (
    !promo
    || typeof promo.name !== 'string'
    || typeof promo.sessions !== 'string'
    || typeof promo.price !== 'string'
    || typeof parentGuardianName !== 'string'
    || !parentGuardianName.trim()
    || parentGuardianName.trim().length > 100
  ) {
    throw new Error('Enter a parent/guardian name of 1 to 100 characters and select a valid payment method.');
  }

  const notification = await apiRequest('/api/promo-notifications', {
    method: 'POST',
    body: { promo, paymentMethod, parentGuardianName: parentGuardianName.trim() }
  });
  notifyDataUpdated(PROMO_NOTIFICATIONS_UPDATED_EVENT);
  return notification;
}

export async function markDemoPromoNotificationsRead() {
  await apiRequest('/api/admin/promo-notifications/read', { method: 'POST' });
  notifyDataUpdated(PROMO_NOTIFICATIONS_UPDATED_EVENT);
}
