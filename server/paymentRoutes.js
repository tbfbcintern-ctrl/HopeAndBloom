import { PROMO_PACKAGES } from '../HopeAndBloom-main/HopeAndBloom/src/data/promoPackages.js';
import { normalizeText } from './validation.js';

function validateContactInfo(value) {
  const contactInfo = normalizeText(value, 'Email or mobile number', 254, { required: true });
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactInfo);
  const digits = contactInfo.replace(/\D/g, '');
  const isPhone = /^[+\d().\s-]+$/.test(contactInfo) && digits.length >= 7 && digits.length <= 15;
  if (!isEmail && !isPhone) {
    throw Object.assign(new Error('Enter a valid email address or mobile number.'), { status: 400 });
  }
  return contactInfo;
}

function makeReferenceNumber(crypto) {
  return `HB-${crypto.randomUUID().replace(/-/g, '').toUpperCase()}`;
}

export function registerPaymentRoutes(app, {
  promoPayments,
  promoNotifications,
  publicSubmissionRateLimit,
  requireAdmin,
  crypto
}) {
  app.post('/api/payments/promo-link-requests', publicSubmissionRateLimit, async (req, res, next) => {
    try {
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        throw Object.assign(new Error('Payment link request details are required.'), { status: 400 });
      }
      const promo = PROMO_PACKAGES.find((item) => item.id === req.body.promoId);
      if (!promo) {
        throw Object.assign(new Error('Select a valid therapy package.'), { status: 400 });
      }
      const parentGuardianName = normalizeText(
        req.body.parentGuardianName,
        'Parent/guardian name',
        100,
        { required: true }
      );
      const contactInfo = validateContactInfo(req.body.contactInfo);
      const id = crypto.randomUUID();
      const referenceNumber = makeReferenceNumber(crypto);
      const createdAt = new Date().toISOString();
      const paymentRequest = {
        id,
        referenceNumber,
        promoId: promo.id,
        promoName: promo.name,
        amountCents: promo.amountCents,
        currency: 'PHP',
        parentGuardianName,
        contactInfo,
        status: 'link_requested',
        createdAt
      };
      await promoPayments.insertOne(paymentRequest);
      await promoNotifications.insertOne({
        id,
        paymentReference: referenceNumber,
        promoId: promo.id,
        promoName: promo.name,
        sessions: promo.sessions,
        price: promo.price,
        amountCents: promo.amountCents,
        parentGuardianName,
        contactInfo,
        paymentMethod: 'paymongo_payment_link',
        paymentStatus: 'link_requested',
        createdAt,
        isRead: false
      });

      res.status(201).json({ referenceNumber, status: 'link_requested' });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin/promo-payments/:referenceNumber/confirm', requireAdmin, async (req, res, next) => {
    try {
      const referenceNumber = req.params.referenceNumber;
      if (!/^HB-[A-F\d]{32}$/.test(referenceNumber)) {
        return res.status(404).json({ error: 'Payment request not found.' });
      }
      const payment = await promoPayments.findOne({ referenceNumber });
      if (!payment) return res.status(404).json({ error: 'Payment request not found.' });

      if (payment.status !== 'paid') {
        const confirmableStatuses = ['link_requested', 'pending', 'review_required'];
        if (!confirmableStatuses.includes(payment.status)) {
          return res.status(409).json({ error: 'This payment request cannot be confirmed.' });
        }
        const paidAt = new Date().toISOString();
        const result = await promoPayments.updateOne(
          { id: payment.id, status: payment.status },
          { $set: { status: 'paid', confirmationMethod: 'manual_dashboard', paidAt, updatedAt: paidAt } }
        );
        if (!result.modifiedCount) {
          const currentPayment = await promoPayments.findOne({ id: payment.id });
          if (currentPayment?.status !== 'paid') {
            return res.status(409).json({ error: 'The payment request changed. Refresh and try again.' });
          }
        }
      }

      const confirmedPayment = await promoPayments.findOne({ referenceNumber });
      await promoNotifications.updateOne(
        { paymentReference: referenceNumber },
        {
          $set: {
            paymentStatus: 'paid',
            confirmationMethod: confirmedPayment.confirmationMethod || 'manual_dashboard',
            paidAt: confirmedPayment.paidAt
          }
        }
      );
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });
}
