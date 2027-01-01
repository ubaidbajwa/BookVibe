import test from 'node:test';
import assert from 'node:assert/strict';
import { getAuditEvents } from '../controllers/Admin.audit.controller.js';

test('audit query rejects unsafe filters before database access', async () => {
  const response = { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; } };
  await getAuditEvents({ query: { action: 'DROP TABLE' } }, response);
  assert.equal(response.statusCode, 400);
  assert.equal(response.body.success, false);
});
