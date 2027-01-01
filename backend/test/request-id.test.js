import test from 'node:test';
import assert from 'node:assert/strict';
import { requestId } from '../middlewares/requestId.js';

const run = (header) => {
  const req = { get: () => header };
  const responseHeaders = {};
  const res = { set: (name, value) => { responseHeaders[name] = value; } };
  let nextCalled = false;
  requestId(req, res, () => { nextCalled = true; });
  return { req, responseHeaders, nextCalled };
};

test('request ID reuses a safe incoming correlation ID', () => {
  const result = run('request-123');
  assert.equal(result.req.id, 'request-123');
  assert.equal(result.responseHeaders['x-request-id'], 'request-123');
  assert.equal(result.nextCalled, true);
});

test('request ID replaces unsafe or missing values', () => {
  for (const header of [undefined, 'a'.repeat(129), 'bad value']) {
    const result = run(header);
    assert.match(result.req.id, /^[0-9a-f-]{36}$/);
    assert.equal(result.responseHeaders['x-request-id'], result.req.id);
  }
});
