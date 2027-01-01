import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPaymentSucceeded,
  applyPaymentFailed,
  validatePaymentSuccess,
  validateRefundWebhook,
  applyRefundSucceeded,
} from '../utils/paymentTransitions.js';

const booking = (overrides = {}) => ({
  _id: 'booking_test_123',
  paymentMethod: 'stripe',
  paymentStatus: 'pending',
  refundStatus: 'none',
  stripePaymentIntentId: 'pi_test_123',
  totalPrice: 1000,
  refundAmount: 1000,
  ...overrides,
});

test('payment success only transitions pending bookings and is idempotent when repeated', () => {
  assert.deepEqual(applyPaymentSucceeded(booking(), 'pi_test_123'), {
    applied: true,
    update: { paymentStatus: 'paid', bookingStatus: 'confirmed' },
  });
  assert.deepEqual(applyPaymentSucceeded(booking({ paymentStatus: 'paid' }), 'pi_test_123'), {
    applied: false,
    reason: 'already_paid',
  });
  assert.throws(() => applyPaymentSucceeded(booking({ paymentStatus: 'failed' }), 'pi_test_123'), {
    code: 'PAYMENT_STATE_CONFLICT',
  });
});

test('payment success rejects a mismatched provider intent', () => {
  assert.throws(() => applyPaymentSucceeded(booking(), 'pi_other'), {
    code: 'PAYMENT_STATE_CONFLICT',
  });
});

test('payment success requires matching session identity, PKR currency and amount', () => {
  assert.equal(validatePaymentSuccess(booking({ stripeSessionId: 'cs_test_123' }), {
    payment_intent: 'pi_test_123', amount_total: 100000, currency: 'pkr',
    metadata: { bookingId: 'booking_test_123' },
  }, { sessionId: 'cs_test_123' }), true);
  assert.throws(() => validatePaymentSuccess(booking({ stripeSessionId: 'cs_test_123' }), {
    payment_intent: 'pi_test_123', amount_total: 100000, currency: 'usd',
  }, { sessionId: 'cs_other' }), { code: 'PAYMENT_STATE_CONFLICT' });
});

test('failure does not overwrite a successful or refunded payment', () => {
  assert.deepEqual(applyPaymentFailed(booking({ paymentStatus: 'paid' })), {
    applied: false,
    reason: 'stale_failure',
  });
  assert.deepEqual(applyPaymentFailed(booking({ paymentStatus: 'pending' }), 'checkout.session.expired'), {
    applied: true,
    update: { paymentStatus: 'failed', bookingStatus: 'cancel' },
  });
});

test('refund webhook requires matching intent, full amount, currency and refunded flag', () => {
  assert.equal(validateRefundWebhook(booking(), {
    payment_intent: 'pi_test_123', amount_refunded: 100000,
    currency: 'pkr', refunded: true,
  }), true);
  assert.throws(() => validateRefundWebhook(booking(), {
    payment_intent: 'pi_test_123', amount_refunded: 1,
    currency: 'pkr', refunded: true,
  }), { code: 'PAYMENT_STATE_CONFLICT' });
});

test('refund success is only accepted from requested or processing', () => {
  assert.deepEqual(applyRefundSucceeded(booking({ refundStatus: 'processing' })), {
    applied: true,
    update: { refundStatus: 'approved', paymentStatus: 'refunded' },
  });
  assert.deepEqual(applyRefundSucceeded(booking({ refundStatus: 'approved' })), {
    applied: false,
    reason: 'already_approved',
  });
  assert.throws(() => applyRefundSucceeded(booking()), { code: 'PAYMENT_STATE_CONFLICT' });
});
