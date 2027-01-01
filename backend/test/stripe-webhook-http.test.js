import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';

process.env.ACCESS_TOKEN_SECRET_KEY = 'synthetic-test-secret';
process.env.REFRESH_TOKEN_SECRET_KEY = 'synthetic-test-refresh-secret';
process.env.STRIPE_SECRET_KEY = 'sk_test_synthetic_only';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_synthetic_only';

const { createStripeWebhookHandler } = await import('../controllers/StripeWebhook.controller.js');

const collectionModel = () => {
  const records = new Map();
  return {
    records,
    async create(entry) {
      if (records.has(entry.eventKey || entry.eventId)) {
        const error = new Error('duplicate');
        error.code = 11000;
        throw error;
      }
      records.set(entry.eventKey || entry.eventId, { ...entry });
      return entry;
    },
    async findOne(filter) {
      return records.get(filter.eventKey || filter.eventId) || null;
    },
    async updateOne(filter, update) {
      const record = records.get(filter.eventId);
      if (!record) return { modifiedCount: 0 };
      if (filter.$or) {
        const eligible = filter.$or.some((condition) => {
          if (condition.status === 'processing') return record.status === 'processing' && record.leaseUntil <= condition.leaseUntil.$lte;
          if (condition.status === 'failed') return record.status === 'failed' && record.retryAt <= condition.retryAt.$lte;
          return false;
        });
        if (!eligible) return { modifiedCount: 0 };
      } else if (record.status !== filter.status) return { modifiedCount: 0 };
      Object.assign(record, update.$set || {});
      return { modifiedCount: 1 };
    },
  };
};

const makeBooking = () => {
  const booking = {
    _id: 'booking_http_1',
    paymentMethod: 'stripe',
    paymentStatus: 'pending',
    bookingStatus: 'pending',
    totalPrice: 1000,
    refundStatus: 'none',
    stripeSessionId: 'cs_test_http_1',
    stripePaymentIntentId: null,
    propertyId: { _id: 'property_1', name: 'Synthetic Stay', hostBy: 'host_1' },
    userId: 'guest_1',
    saveCalls: 0,
    async save() { this.saveCalls += 1; },
  };
  return booking;
};

const makeBookingModel = (booking) => ({
  findOne() {
    return {
      populate() { return this; },
      then(resolve, reject) { return Promise.resolve(booking).then(resolve, reject); },
    };
  },
});

const request = (server, body, signature = 'valid') => new Promise((resolve, reject) => {
  const address = server.address();
  const req = http.request({
    host: '127.0.0.1', port: address.port, path: '/stripe-webhook', method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': signature, connection: 'close', 'content-length': Buffer.byteLength(body) },
  }, (res) => {
    let responseBody = '';
    res.setEncoding('utf8');
    res.on('data', (chunk) => { responseBody += chunk; });
    res.on('end', () => {
      let parsed;
      try { parsed = JSON.parse(responseBody); } catch { parsed = responseBody; }
      resolve({ status: res.statusCode, body: parsed });
    });
  });
  req.on('error', reject);
  req.end(body);
});

const startHarness = ({ booking, ledger = collectionModel() } = {}) => {
  const actualBooking = booking || makeBooking();
  const processed = collectionModel();
  const audit = { calls: [], async create(entry) { this.calls.push(entry); return entry; } };
  const notifications = { calls: [], async notifyHost(...args) { this.calls.push(['host', ...args]); }, async notifyUser(...args) { this.calls.push(['user', ...args]); } };
  const event = {
    id: 'evt_http_1', type: 'checkout.session.completed',
    data: { object: {
      id: 'cs_test_http_1', payment_status: 'paid', payment_intent: 'pi_test_http_1',
      amount_total: 100000, currency: 'pkr', metadata: { bookingId: actualBooking._id },
    } },
  };
  const stripeClient = { webhooks: { constructEvent(raw, signature) {
    if (signature !== 'valid') throw new Error('Invalid signature');
    assert.equal(Buffer.isBuffer(raw), true);
    return event;
  } } };
  const app = express();
  app.post('/stripe-webhook', express.raw({ type: 'application/json' }), createStripeWebhookHandler({
    stripeClient, bookingModel: makeBookingModel(actualBooking), processedWebhookModel: processed,
    auditModel: audit, ledgerModel: ledger, notifier: notifications,
  }));
  const server = http.createServer(app);
  return { actualBooking, processed, audit, notifications, ledger, server, event };
};

test('HTTP webhook accepts a valid signed synthetic payment once and writes a ledger entry', async () => {
  const harness = startHarness();
  await new Promise((resolve) => harness.server.listen(0, '127.0.0.1', resolve));
  try {
    const first = await request(harness.server, '{}');
    const duplicate = await request(harness.server, '{}');
    assert.equal(first.status, 200);
    assert.deepEqual(first.body, { received: true });
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.body.duplicate, true);
    assert.equal(harness.actualBooking.paymentStatus, 'paid');
    assert.equal(harness.actualBooking.saveCalls, 1);
    assert.equal(harness.notifications.calls.length, 2);
    assert.equal(harness.ledger.records.size, 1);
  } finally {
    await new Promise((resolve) => harness.server.close(resolve));
  }
});

test('HTTP webhook rejects an invalid signature before any mutation', async () => {
  const harness = startHarness();
  await new Promise((resolve) => harness.server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await request(harness.server, '{}', 'invalid');
    assert.equal(response.status, 400);
    assert.equal(harness.actualBooking.paymentStatus, 'pending');
    assert.equal(harness.processed.records.size, 0);
    assert.equal(harness.ledger.records.size, 0);
  } finally {
    await new Promise((resolve) => harness.server.close(resolve));
  }
});

test('HTTP webhook retains a failed event and retries after the provider ledger failure is cleared', async () => {
  const ledger = collectionModel();
  const originalCreate = ledger.create.bind(ledger);
  let failOnce = true;
  ledger.create = async (entry) => {
    if (failOnce) { failOnce = false; throw new Error('synthetic ledger outage'); }
    return originalCreate(entry);
  };
  const harness = startHarness({ ledger });
  await new Promise((resolve) => harness.server.listen(0, '127.0.0.1', resolve));
  try {
    const failed = await request(harness.server, '{}');
    assert.equal(failed.status, 500);
    assert.equal(harness.processed.records.get('evt_http_1').status, 'failed');
    harness.processed.records.get('evt_http_1').retryAt = new Date(0);
    const retried = await request(harness.server, '{}');
    assert.equal(retried.status, 200);
    assert.equal(harness.processed.records.get('evt_http_1').status, 'processed');
    assert.equal(harness.ledger.records.size, 1);
  } finally {
    await new Promise((resolve) => harness.server.close(resolve));
  }
});
