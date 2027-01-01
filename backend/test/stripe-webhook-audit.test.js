import test from 'node:test';
import assert from 'node:assert/strict';

// The controller imports the repository auth module, which requires a runtime
// secret at startup. This is a synthetic test-only value, never a credential.
process.env.ACCESS_TOKEN_SECRET_KEY = 'synthetic-test-secret';
process.env.REFRESH_TOKEN_SECRET_KEY = 'synthetic-test-refresh-secret';
process.env.STRIPE_SECRET_KEY = 'sk_test_synthetic_only';
const { recordWebhookAudit } = await import('../controllers/StripeWebhook.controller.js');

const captureModel = () => {
  const calls = [];
  return {
    calls,
    create: async (entry) => {
      calls.push(entry);
      return entry;
    },
  };
};

test('Stripe webhook success audit records only safe operational metadata', async () => {
  const model = captureModel();

  await recordWebhookAudit(model, {
    eventId: 'evt_success_123',
    eventType: 'payment_intent.succeeded',
    result: 'success',
    status: 'processed',
    targetId: '507f1f77bcf86cd799439011',
    requestId: 'req-1',
  });

  assert.equal(model.calls.length, 1);
  assert.deepEqual(model.calls[0].metadata, {
    status: 'processed',
    provider: 'stripe',
    transactionRef: 'evt_success_123',
  });
  assert.equal(model.calls[0].targetType, 'booking');
  assert.equal(model.calls[0].result, 'success');
  assert.equal(model.calls[0].requestId, 'req-1');
  assert.equal(model.calls[0].metadata.secret, undefined);
  assert.equal(model.calls[0].metadata.paymentIntent, undefined);
});

test('Stripe webhook duplicate audit uses a stable idempotent outcome key', async () => {
  const model = captureModel();

  await recordWebhookAudit(model, {
    eventId: 'evt_duplicate_123',
    eventType: 'checkout.session.completed',
    result: 'success',
    status: 'duplicate',
  });
  await recordWebhookAudit(model, {
    eventId: 'evt_duplicate_123',
    eventType: 'checkout.session.completed',
    result: 'success',
    status: 'duplicate',
  });

  assert.equal(model.calls[0].eventKey, 'stripe:webhook:evt_duplicate_123:duplicate');
  assert.equal(model.calls[1].eventKey, model.calls[0].eventKey);
  assert.equal(model.calls[0].metadata.status, 'duplicate');
  assert.equal(model.calls[0].targetType, 'stripe_webhook');
});

test('Stripe webhook failure audit records a bounded reason code without error details', async () => {
  const model = captureModel();

  await recordWebhookAudit(model, {
    eventId: 'evt_failure_123',
    eventType: 'charge.refunded',
    result: 'failure',
    status: 'failed',
    reasonCode: 'PAYMENT_STATE_CONFLICT',
  });

  assert.equal(model.calls[0].result, 'failure');
  assert.equal(model.calls[0].metadata.reasonCode, 'PAYMENT_STATE_CONFLICT');
  assert.equal(model.calls[0].metadata.error, undefined);
  assert.equal(model.calls[0].metadata.stack, undefined);
  assert.equal(model.calls[0].metadata.rawBody, undefined);
});
