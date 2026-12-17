import { apiRequest } from './api.js';

export function requestPromoPaymentLink(promoId, parentGuardianName, contactInfo) {
  return apiRequest('/api/payments/promo-link-requests', {
    method: 'POST',
    body: { promoId, parentGuardianName, contactInfo }
  });
}

export function confirmPromoPayment(referenceNumber) {
  return apiRequest(`/api/admin/promo-payments/${encodeURIComponent(referenceNumber)}/confirm`, {
    method: 'POST'
  });
}
