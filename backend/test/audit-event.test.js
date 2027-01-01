import test from 'node:test';
import assert from 'node:assert/strict';
import { recordAuditEvent, safeMetadata } from '../utils/auditEvent.js';

test('audit metadata allowlists operational fields and excludes sensitive values', () => {
  assert.deepEqual(safeMetadata({
    status: 'approved',
    amount: 100,
    cnicNumber: '35202-1234567-1',
    secret: 'do-not-store',
  }), { status: 'approved', amount: 100 });
});

test('audit event is idempotent on duplicate event key', async () => {
  const created = { eventKey: 'refund:booking-1:approved' };
  const model = {
    create: async () => { const error = new Error('duplicate'); error.code = 11000; throw error; },
    findOne: async (query) => ({ ...created, query }),
  };
  const result = await recordAuditEvent(model, {
    eventKey: created.eventKey,
    action: 'refund.approved',
    targetType: 'booking',
    result: 'success',
  });
  assert.equal(result.query.eventKey, created.eventKey);
});

test('audit event rejects incomplete entries', async () => {
  await assert.rejects(() => recordAuditEvent({}, { action: 'x' }), /Invalid audit event/);
});
