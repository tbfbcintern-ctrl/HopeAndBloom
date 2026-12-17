import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { registerPaymentRoutes } from './paymentRoutes.js';

class MemoryCollection {
  documents = [];

  async insertOne(document) {
    this.documents.push({ ...document });
  }

  async updateOne(filter, update) {
    const document = this.documents.find((item) => Object.entries(filter).every(([key, value]) => (
      item[key] === value
    )));
    if (!document) return { modifiedCount: 0 };
    Object.assign(document, update.$set);
    return { modifiedCount: 1 };
  }

  async findOne(filter) {
    return this.documents.find((item) => Object.entries(filter).every(([key, value]) => (
      item[key] === value
    ))) || null;
  }
}

function createRouteHarness() {
  const routes = new Map();
  const app = {
    post(path, ...handlers) {
      routes.set(`POST ${path}`, handlers[handlers.length - 1]);
    }
  };
  const promoPayments = new MemoryCollection();
  const promoNotifications = new MemoryCollection();
  registerPaymentRoutes(app, {
    promoPayments,
    promoNotifications,
    publicSubmissionRateLimit: (req, res, next) => next(),
    requireAdmin: (req, res, next) => next(),
    crypto
  });
  return { routes, promoPayments, promoNotifications };
}

function createResponse() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return this;
    },
    end() {
      return this;
    }
  };
}

async function callRoute(handler, req) {
  const res = createResponse();
  await handler(req, res, (error) => {
    throw error;
  });
  return res;
}

test('one-time payment-link requests use trusted package prices and manual confirmation', async () => {
  const configNames = [
    'PAYMONGO_SECRET_KEY',
    'PAYMONGO_WEBHOOK_SECRET',
    'PUBLIC_BASE_URL',
    'PAYMONGO_PAYMENT_METHOD_TYPES'
  ];
  const previousConfig = Object.fromEntries(configNames.map((name) => [name, process.env[name]]));
  for (const name of configNames) delete process.env[name];

  try {
    const { routes, promoPayments, promoNotifications } = createRouteHarness();
    const requestHandler = routes.get('POST /api/payments/promo-link-requests');
    await assert.rejects(() => callRoute(requestHandler, {
      body: {
        promoId: 'promo-a',
        parentGuardianName: 'Test Parent',
        contactInfo: 'not a valid contact'
      }
    }), (error) => error.status === 400);
    assert.equal(promoPayments.documents.length, 0);

    const requestResponse = await callRoute(requestHandler, {
      body: {
        promoId: 'promo-a',
        amountCents: 1,
        price: '₱0.01',
        parentGuardianName: 'Test Parent',
        contactInfo: 'parent@example.com'
      }
    });
    const referenceNumber = requestResponse.payload.referenceNumber;
    assert.equal(requestResponse.statusCode, 201);
    assert.equal(requestResponse.payload.status, 'link_requested');
    assert.equal(promoPayments.documents[0].amountCents, 1200000);
    assert.equal(promoPayments.documents[0].status, 'link_requested');
    assert.equal(promoNotifications.documents[0].paymentStatus, 'link_requested');
    assert.equal(promoNotifications.documents[0].contactInfo, 'parent@example.com');

    const confirmHandler = routes.get('POST /api/admin/promo-payments/:referenceNumber/confirm');
    const confirmationResponse = await callRoute(confirmHandler, {
      params: { referenceNumber }
    });
    assert.equal(confirmationResponse.statusCode, 204);
    assert.equal(promoPayments.documents[0].status, 'paid');
    assert.equal(promoPayments.documents[0].confirmationMethod, 'manual_dashboard');
    assert.equal(promoNotifications.documents[0].paymentStatus, 'paid');

    const duplicateConfirmation = await callRoute(confirmHandler, {
      params: { referenceNumber }
    });
    assert.equal(duplicateConfirmation.statusCode, 204);
    assert.equal(promoPayments.documents[0].status, 'paid');
  } finally {
    for (const [name, value] of Object.entries(previousConfig)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
