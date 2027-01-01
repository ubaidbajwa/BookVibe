import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import BookingModel from '../models/BookingModel.js';
import PropertyModel from '../models/PropertyModel.js';
import bookingService from '../services/booking.service.js';

const requiredEnv = [
  'P0_INTEGRATION',
  'P0_TEST_ALLOW_DB_MUTATION',
  'MONGO_URL',
  'REDIS_URL',
  'P0_TEST_PROPERTY_ID',
  'P0_TEST_USER_ID',
];
const missing = requiredEnv.filter((name) => {
  if (name === 'P0_INTEGRATION' || name === 'P0_TEST_ALLOW_DB_MUTATION') {
    return process.env[name] !== '1';
  }
  return !process.env[name];
});
const skipReason = missing.length
  ? `Set isolated integration variables before running this mutating test: ${missing.join(', ')}`
  : false;

test('real MongoDB and Redis allow only one overlapping booking', { skip: skipReason }, async () => {
  await mongoose.connect(process.env.MONGO_URL);
  const propertyId = new mongoose.Types.ObjectId(process.env.P0_TEST_PROPERTY_ID);
  const userId = new mongoose.Types.ObjectId(process.env.P0_TEST_USER_ID);
  const property = await PropertyModel.findById(propertyId).select('hostBy available onlyVerifiedGuests');
  assert.ok(property, 'P0_TEST_PROPERTY_ID must reference a test property');
  assert.equal(property.available, true, 'test property must be available');
  assert.equal(property.onlyVerifiedGuests, false, 'test property must not require KYC for this test');

  const checkIn = new Date(Date.now() + 400 * 24 * 60 * 60 * 1000);
  const checkOut = new Date(checkIn.getTime() + 24 * 60 * 60 * 1000);
  const payload = {
    propertyId: propertyId.toString(),
    userId: userId.toString(),
    checkIn: checkIn.toISOString(),
    checkOut: checkOut.toISOString(),
    paymentMethod: 'arrival',
    selectedAddOns: [],
  };
  const createdIds = [];

  try {
    const results = await Promise.allSettled([
      bookingService.createBooking(payload),
      bookingService.createBooking(payload),
    ]);
    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');

    for (const result of fulfilled) createdIds.push(result.value.booking._id);

    assert.equal(fulfilled.length, 1, `expected one booking, got ${fulfilled.length}`);
    assert.equal(rejected.length, 1, `expected one rejected booking, got ${rejected.length}`);
    assert.equal(rejected[0].reason.code, 'BOOKING_LOCK_BUSY');
    assert.equal(rejected[0].reason.statusCode, 409);

    const persisted = await BookingModel.countDocuments({
      _id: { $in: createdIds },
      propertyId,
      checkIn,
      checkOut,
    });
    assert.equal(persisted, 1);
  } finally {
    if (createdIds.length) {
      await BookingModel.deleteMany({ _id: { $in: createdIds } });
    }
  }
});

test.after(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.disconnect();
  }
});
