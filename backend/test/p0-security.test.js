import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidAdminPin } from '../utils/adminPin.js';
import { createPropertyLock } from '../utils/bookingLock.js';
import { getPrivateMediaUrl, toStoredPrivateMedia, destroyKycMedia } from '../utils/privateMedia.js';

test('admin PIN policy rejects missing, weak and all-zero values', () => {
  assert.equal(isValidAdminPin(undefined), false);
  assert.equal(isValidAdminPin('12345'), false);
  assert.equal(isValidAdminPin('000000'), false);
  assert.equal(isValidAdminPin('1234567890123'), false);
  assert.equal(isValidAdminPin('928471'), true);
  assert.equal(isValidAdminPin('123456789012'), true);
});

test('booking lock fails closed when Redis is unavailable', async () => {
  const lock = createPropertyLock(null, { retryDelayMs: 0 });
  await assert.rejects(
    () => lock('property-1', async () => 'must not run'),
    (error) => error.code === 'BOOKING_LOCK_UNAVAILABLE' && error.statusCode === 503,
  );
});

test('booking lock serializes the critical section and releases ownership', async () => {
  const held = new Map();
  const calls = [];
  const fakeRedis = {
    async set(key, value, mode, ttl, condition) {
      calls.push({ key, value, mode, ttl, condition });
      if (held.has(key)) return null;
      held.set(key, value);
      return 'OK';
    },
    async eval(_script, _keyCount, key, value) {
      if (held.get(key) === value) held.delete(key);
      return 1;
    },
  };

  const lock = createPropertyLock(fakeRedis, { retryDelayMs: 0 });
  const result = await lock('property-1', async () => 'booking-created', 60000);

  assert.equal(result, 'booking-created');
  assert.equal(held.size, 0);
  assert.equal(calls[0].mode, 'PX');
  assert.equal(calls[0].ttl, 60000);
  assert.equal(calls[0].condition, 'NX');
});

test('booking lock reports contention without running the critical section', async () => {
  const fakeRedis = {
    async set() { return null; },
    async eval() { return 0; },
  };
  const lock = createPropertyLock(fakeRedis, { retryDelayMs: 0 });
  let ran = false;

  await assert.rejects(
    () => lock('property-1', async () => { ran = true; }),
    (error) => error.code === 'BOOKING_LOCK_BUSY' && error.statusCode === 409,
  );
  assert.equal(ran, false);
});

test('parallel booking attempts for one property allow only one critical section', async () => {
  const held = new Map();
  const fakeRedis = {
    async set(key, value) {
      if (held.has(key)) return null;
      held.set(key, value);
      return 'OK';
    },
    async eval(_script, _keyCount, key, value) {
      if (held.get(key) === value) held.delete(key);
      return 1;
    },
  };
  const lock = createPropertyLock(fakeRedis, { retryDelayMs: 0 });
  let entered = false;
  let releaseFirst;
  const firstCanFinish = new Promise((resolve) => { releaseFirst = resolve; });

  const first = lock('property-concurrent', async () => {
    entered = true;
    await firstCanFinish;
    return 'first-won';
  });

  while (!entered) await new Promise((resolve) => setImmediate(resolve));

  const second = lock('property-concurrent', async () => 'second-must-not-win');
  await assert.rejects(
    () => second,
    (error) => error.code === 'BOOKING_LOCK_BUSY' && error.statusCode === 409,
  );

  releaseFirst();
  assert.equal(await first, 'first-won');
  assert.equal(held.size, 0);
});

test('KYC storage metadata omits delivery URLs and creates signed URLs', () => {
  const stored = toStoredPrivateMedia({ public_id: 'kyc/test-image', format: 'jpg' });
  assert.deepEqual(stored, {
    public_id: 'kyc/test-image',
    format: 'jpg',
    storageType: 'authenticated',
  });
  assert.equal(Object.hasOwn(stored, 'url'), false);

  const signedUrl = getPrivateMediaUrl(stored);
  assert.equal(typeof signedUrl, 'string');
  assert.match(signedUrl, /kyc%2Ftest-image|kyc\/test-image/);
});

test('KYC deletion selects authenticated or legacy upload type', async () => {
  const calls = [];
  const client = { uploader: { async destroy(id, options) {
    calls.push({ id, options });
    return { result: 'ok' };
  } } };
  await destroyKycMedia({ public_id: 'new-image', storageType: 'authenticated' }, client);
  await destroyKycMedia({ public_id: 'old-image' }, client);
  assert.deepEqual(calls.map(({ options }) => options.type), ['authenticated', 'upload']);
  assert.ok(calls.every(({ options }) => options.invalidate === true));
});

test('KYC deletion does not treat an unconfirmed provider response as success', async () => {
  const client = { uploader: { async destroy() { return { result: 'error' }; } } };
  await assert.rejects(() => destroyKycMedia({ public_id: 'image' }, client), /not confirmed/);
});
