/**
 * @fileoverview Redis-based distributed lock for property booking synchronization
 * @module utils/bookingLock
 */

import redis from '../config/redis.js';

/* -------------------------------------------------------------------------- */
/*                                Redis Lock                                  */
/* -------------------------------------------------------------------------- */

/**
 * Single-node Redis lock for booking serialisation.
 * Booking creation fails closed when Redis is unavailable. The current MongoDB
 * overlap query is not an atomic exclusion constraint, so silently skipping
 * the lock could allow two concurrent bookings to win the race.
 *
 * @param {string} propertyId - The ID of the property to lock
 * @param {Function} fn - Async function to run while holding the lock
 * @param {number} ttl - Lock timeout in ms (default 60 s)
 * @returns {Promise<any>} The result of the provided function
 * @throws {Error} If the lock cannot be acquired after retries
 */
const createPropertyLock = (redisClient, { retryDelayMs = 500 } = {}) => async (propertyId, fn, ttl = 60000) => {
  if (!redisClient) {
    const error = new Error('Booking service is temporarily unavailable because the reservation lock is not configured.');
    error.code = 'BOOKING_LOCK_UNAVAILABLE';
    error.statusCode = 503;
    throw error;
  }

  const lockKey = `lock:property:${propertyId}`;
  const lockValue = Date.now().toString();

  let lockAcquired = false;

  try {
    // Acquire lock: NX (only if not exists) + PX (expiry)
    const acquired = await redisClient.set(lockKey, lockValue, 'PX', ttl, 'NX');

    if (!acquired) {
      // Single retry after 500 ms
      await new Promise(r => setTimeout(r, retryDelayMs));
      const retryAcquired = await redisClient.set(lockKey, lockValue, 'PX', ttl, 'NX');
      if (!retryAcquired) {
        const error = new Error('This property is currently being processed by another request. Please try again in a few seconds.');
        error.code = 'BOOKING_LOCK_BUSY';
        error.statusCode = 409;
        throw error;
      }
    }

    lockAcquired = true;
  } catch (redisErr) {
    // Redis is down / unreachable. Fail closed because the DB overlap query is
    // a read-before-write check and cannot prevent a concurrent race by itself.
    if (redisErr.message.includes('being processed')) throw redisErr;
    const error = new Error('Booking service is temporarily unavailable. Please try again shortly.');
    error.code = 'BOOKING_LOCK_UNAVAILABLE';
    error.statusCode = 503;
    error.cause = redisErr;
    throw error;
  }

  try {
    return await fn();
  } finally {
    if (lockAcquired) {
      try {
        // Release lock atomically — only if we still own it
        const luaScript = `
          if redis.call("get", KEYS[1]) == ARGV[1] then
            return redis.call("del", KEYS[1])
          else
            return 0
          end
        `;
        await redisClient.eval(luaScript, 1, lockKey, lockValue);
      } catch (releaseErr) {
        console.warn('[BookingLock] Failed to release lock (will auto-expire):', releaseErr.message);
      }
    }
  }
};

const withPropertyLock = createPropertyLock(redis);

export { createPropertyLock, withPropertyLock };
