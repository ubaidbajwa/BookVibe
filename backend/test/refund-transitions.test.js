import test from 'node:test';
import assert from 'node:assert/strict';
import { claimRefundRequest, transitionRefund } from '../utils/refundTransitions.js';
import { recordStripeRefund } from '../utils/refundTracking.js';
import { createRefundReconciliation } from '../controllers/refundReconciliation.js';

const runReconciliation = async ({ status = 'succeeded', bookingOverrides = {}, refundOverrides = {}, lookupError = false, matchedCount = 1 } = {}) => {
  const booking = { _id: '507f1f77bcf86cd799439011', paymentMethod: 'stripe', refundStatus: 'processing',
    stripeRefundId: 're_test', stripePaymentIntentId: 'pi_test', refundAmount: 100, ...bookingOverrides };
  let saved;
  let calls = 0;
  const model = { async findById() { return booking; }, async updateOne(filter, update) {
    assert.equal(filter.stripeRefundId, 're_test');
    assert.equal(filter.refundStatus, 'processing');
    saved = update.$set;
    return { matchedCount };
  } };
  const provider = { refunds: { async retrieve(id) {
    calls++;
    assert.equal(id, 're_test');
    if (lookupError) throw new Error('synthetic provider failure');
    return { id, payment_intent: 'pi_test', amount: 10000, currency: 'pkr', status, ...refundOverrides };
  } } };
  const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await createRefundReconciliation({ model, provider })({ params: { id: booking._id }, user: { _id: 'admin-test' } }, res);
  return { res, saved, calls };
};

test('admin reconciliation approves only matching succeeded provider refunds', async () => {
  const { res, saved } = await runReconciliation();
  assert.equal(res.statusCode, 200);
  assert.equal(saved.refundStatus, 'approved');
  assert.equal(saved.refundReconciledBy, 'admin-test');
  for (const status of ['pending', 'failed', 'canceled']) {
    const result = await runReconciliation({ status });
    assert.equal(result.saved.refundStatus, 'processing');
    assert.equal(result.saved.refundResolvedAt, undefined);
  }
});

test('reconciliation rejects missing ID and terminal records without provider lookup', async () => {
  for (const bookingOverrides of [{ stripeRefundId: null }, { refundStatus: 'approved' }, { paymentMethod: 'arrival' }]) {
    const result = await runReconciliation({ bookingOverrides });
    assert.equal(result.res.statusCode, 409);
    assert.equal(result.calls, 0);
    assert.equal(result.saved, undefined);
  }
});

test('reconciliation refuses mismatched provider identity, amount or currency', async () => {
  for (const refundOverrides of [{ id: 're_other' }, { payment_intent: 'pi_other' }, { amount: 1 }, { currency: 'usd' }]) {
    const result = await runReconciliation({ refundOverrides });
    assert.equal(result.res.statusCode, 409);
    assert.equal(result.saved, undefined);
  }
});

test('reconciliation handles provider failure and concurrent state changes', async () => {
  const failed = await runReconciliation({ lookupError: true });
  assert.equal(failed.res.statusCode, 502);
  assert.equal(failed.saved, undefined);
  assert.equal((await runReconciliation({ matchedCount: 0 })).res.statusCode, 409);
});

test('refund tracking persists provider reference and approves only succeeded refunds', async () => {
  const booking = { _id: 'booking-1', stripePaymentIntentId: 'pi_test', refundAmount: 100 };
  let saved;
  const model = { async updateOne(filter, update) {
    assert.equal(filter.refundStatus, 'processing');
    saved = update.$set;
    return { matchedCount: 1 };
  } };
  const refund = { id: 're_test', payment_intent: 'pi_test', amount: 10000, currency: 'pkr', status: 'pending' };
  assert.equal(await recordStripeRefund(model, booking, refund), false);
  assert.equal(saved.stripeRefundId, 're_test');
  assert.equal(await recordStripeRefund(model, booking, { ...refund, status: 'succeeded' }), true);
  assert.equal(await recordStripeRefund(model, booking, { ...refund, status: 'failed' }), false);
  await assert.rejects(() => recordStripeRefund(model, booking, { ...refund, currency: 'usd' }), /does not match/);
  await assert.rejects(() => recordStripeRefund(model, booking, { ...refund, amount: 1 }), /does not match/);
  await assert.rejects(() => recordStripeRefund(model, booking, { ...refund, payment_intent: 'pi_other' }), /does not match/);
});

test('parallel refund claims allow a single none to requested transition', async () => {
  const record = { refundStatus: 'none', paymentStatus: 'paid', userId: 'guest-1' };
  const model = {
    async updateOne(filter, update) {
      assert.equal(filter.refundStatus, 'none');
      assert.equal(filter.paymentStatus, 'paid');
      if (record.refundStatus !== filter.refundStatus || record.userId !== filter.userId) return { modifiedCount: 0 };
      Object.assign(record, update.$set);
      return { modifiedCount: 1 };
    },
  };
  const results = await Promise.all([
    claimRefundRequest(model, 'booking-1', 'guest-1', 'first'),
    claimRefundRequest(model, 'booking-1', 'guest-1', 'second'),
  ]);
  assert.deepEqual(results.sort(), [false, true]);
  assert.equal(record.refundStatus, 'requested');
});

test('refund claim cannot change another user or unpaid booking', async () => {
  const model = { async updateOne(filter) {
    assert.equal(filter.userId, 'guest-1');
    assert.equal(filter.paymentStatus, 'paid');
    return { modifiedCount: 0 };
  } };
  assert.equal(await claimRefundRequest(model, 'booking-1', 'guest-1', 'reason'), false);
});

test('approval and rejection cannot both claim the same refund', async () => {
  const record = { refundStatus: 'requested' };
  const model = { async updateOne(filter, update) {
    if (record.refundStatus !== filter.refundStatus) return { modifiedCount: 0 };
    Object.assign(record, update.$set);
    return { modifiedCount: 1 };
  } };
  const outcomes = await Promise.all([
    transitionRefund(model, 'booking-1', 'requested', 'processing'),
    transitionRefund(model, 'booking-1', 'requested', 'rejected'),
  ]);
  assert.deepEqual(outcomes.sort(), [false, true]);
  assert.ok(['processing', 'rejected'].includes(record.refundStatus));
});

test('approved refund is terminal and cannot be processed again', async () => {
  const model = { async updateOne(filter) {
    assert.equal(filter.refundStatus, 'requested');
    return { modifiedCount: 0 };
  } };
  assert.equal(await transitionRefund(model, 'booking-1', 'requested', 'processing'), false);
});
