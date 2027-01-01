import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIdempotencyKey } from '../utils/idempotency.js';

test('idempotency key accepts a stable client key', () => {
  assert.equal(normalizeIdempotencyKey('123e4567-e89b-12d3-a456-426614174000'), '123e4567-e89b-12d3-a456-426614174000');
});

test('idempotency key rejects missing, short and unsafe values', () => {
  for (const value of [undefined, '', 'short', 'bad key with spaces', 'a'.repeat(129)]) {
    assert.throws(() => normalizeIdempotencyKey(value), (error) => error.statusCode === 400 && error.code === 'INVALID_IDEMPOTENCY_KEY');
  }
});
