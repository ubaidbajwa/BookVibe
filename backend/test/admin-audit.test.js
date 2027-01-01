import test from 'node:test';
import assert from 'node:assert/strict';
import { auditAdminAction } from '../controllers/Admin.controller.js';

test('admin audit integration records safe action context without sensitive metadata', async () => {
  let recorded;
  const model = {
    create: async (entry) => {
      recorded = entry;
      return entry;
    },
  };

  await auditAdminAction({
    user: { _id: 'admin-1', role: 'admin' },
    id: 'request-1',
  }, {
    action: 'admin.blacklist.created',
    targetType: 'blacklist_entry',
    targetId: 'entry-1',
    metadata: {
      status: 'created',
      cnicNumber: '35202-1234567-1',
      email: 'private@example.com',
      reason: 'sensitive internal note',
    },
  }, model);

  assert.equal(recorded.eventKey, 'admin:admin.blacklist.created:blacklist_entry:entry-1:request-1');
  assert.equal(recorded.actorId, 'admin-1');
  assert.equal(recorded.result, 'success');
  assert.deepEqual(recorded.metadata, { status: 'created' });
});

test('admin audit persistence failure does not escape the integration helper', async () => {
  const model = {
    create: async () => { throw new Error('synthetic audit outage'); },
  };

  await assert.doesNotReject(() => auditAdminAction({ user: { role: 'admin' } }, {
    action: 'admin.user.blocked',
    targetType: 'user',
    targetId: 'user-1',
    metadata: { status: 'blocked' },
  }, model));
});
