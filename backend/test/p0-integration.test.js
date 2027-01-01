import test from 'node:test';
import assert from 'node:assert/strict';
import Redis from 'ioredis';
import { createPropertyLock } from '../utils/bookingLock.js';

const integrationEnabled = process.env.P0_INTEGRATION === '1';
const redisUrl = process.env.REDIS_URL;
const skipReason = !integrationEnabled
  ? 'Set P0_INTEGRATION=1 to run external integration tests.'
  : !redisUrl
    ? 'REDIS_URL is not configured for the integration environment.'
    : false;

test('real Redis permits one same-property critical section at a time', { skip: skipReason }, async () => {
  const redis = new Redis(redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 3000,
  });
  const propertyId = `p0-integration-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let firstEntered = false;
  let releaseFirst;
  const firstCanFinish = new Promise((resolve) => { releaseFirst = resolve; });

  try {
    await redis.connect();
    const lock = createPropertyLock(redis, { retryDelayMs: 10 });

    const first = lock(propertyId, async () => {
      firstEntered = true;
      await firstCanFinish;
      return 'first-won';
    }, 5000);

    while (!firstEntered) await new Promise((resolve) => setImmediate(resolve));

    const second = lock(propertyId, async () => 'second-must-not-win', 5000);
    await assert.rejects(
      () => second,
      (error) => error.code === 'BOOKING_LOCK_BUSY' && error.statusCode === 409,
    );

    releaseFirst();
    assert.equal(await first, 'first-won');
  } finally {
    await redis.del(`lock:property:${propertyId}`);
    await redis.quit();
  }
});
