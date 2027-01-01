import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claimWebhookEvent,
  markWebhookProcessed,
  markWebhookFailed,
  WEBHOOK_RETRY_DELAY_MS,
} from '../utils/webhookEventState.js';

const fakeModel = (records = new Map()) => ({
  records,
  async create(entry) {
    if (records.has(entry.eventId)) {
      const error = new Error('duplicate');
      error.code = 11000;
      throw error;
    }
    records.set(entry.eventId, { ...entry });
  },
  async findOne(filter) {
    return records.get(filter.eventId) || null;
  },
  async updateOne(filter, update) {
    const record = records.get(filter.eventId);
    if (!filter.$or) {
      if (!record || record.status !== filter.status) return { modifiedCount: 0 };
      Object.assign(record, update.$set);
      return { modifiedCount: 1 };
    }
    const eligible = record && (
      (record.status === 'processing' && record.leaseUntil <= filter.$or[0].leaseUntil.$lte) ||
      (record.status === 'failed' && record.retryAt <= filter.$or[1].retryAt.$lte)
    );
    if (!eligible) return { modifiedCount: 0 };
    Object.assign(record, update.$set);
    record.attempts += update.$inc.attempts;
    return { modifiedCount: 1 };
  },
});

test('webhook event claim is idempotent while a lease is active', async () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
  const model = fakeModel();
  assert.deepEqual(await claimWebhookEvent(model, { eventId: 'evt_1', eventType: 'test', now }), {
    claimed: true, duplicate: false, recovered: false,
  });
  const duplicate = await claimWebhookEvent(model, { eventId: 'evt_1', eventType: 'test', now });
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.reason, 'in_flight');
});

test('stale processing events can be reclaimed exactly once', async () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
  const model = fakeModel(new Map([['evt_2', {
    eventId: 'evt_2', status: 'processing', attempts: 1,
    leaseUntil: new Date(now.getTime() - 1),
  }]]));
  const recovered = await claimWebhookEvent(model, { eventId: 'evt_2', eventType: 'test', now });
  assert.equal(recovered.claimed, true);
  assert.equal(recovered.recovered, true);
  assert.equal(model.records.get('evt_2').attempts, 2);
  const peer = await claimWebhookEvent(model, { eventId: 'evt_2', eventType: 'test', now });
  assert.equal(peer.duplicate, true);
});

test('failed webhook events record bounded retry metadata and can recover after backoff', async () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
  const model = fakeModel();
  await claimWebhookEvent(model, { eventId: 'evt_3', eventType: 'test', now });
  await markWebhookFailed(model, 'evt_3', 'PROVIDER_TIMEOUT', now);
  assert.equal(model.records.get('evt_3').status, 'failed');
  assert.equal(model.records.get('evt_3').lastErrorCode, 'PROVIDER_TIMEOUT');
  assert.equal(model.records.get('evt_3').retryAt.getTime(), now.getTime() + WEBHOOK_RETRY_DELAY_MS);
  const beforeBackoff = await claimWebhookEvent(model, { eventId: 'evt_3', eventType: 'test', now });
  assert.equal(beforeBackoff.duplicate, true);
  const recovered = await claimWebhookEvent(model, {
    eventId: 'evt_3', eventType: 'test', now: new Date(now.getTime() + WEBHOOK_RETRY_DELAY_MS + 1),
  });
  assert.equal(recovered.claimed, true);
});

test('processed webhook events remain terminal', async () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
  const model = fakeModel();
  await claimWebhookEvent(model, { eventId: 'evt_4', eventType: 'test', now });
  await markWebhookProcessed(model, 'evt_4', now);
  const duplicate = await claimWebhookEvent(model, { eventId: 'evt_4', eventType: 'test', now });
  assert.deepEqual(duplicate, { claimed: false, duplicate: true, reason: 'processed' });
});
