import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import BookingModel from '../models/BookingModel.js';
import PropertyModel from '../models/PropertyModel.js';
import UserAndHostModel from '../models/UserAndHostModel.js';
import bookingService from '../services/booking.service.js';

const requiredEnv = [
  'P0_INTEGRATION',
  'P0_TEST_ALLOW_DB_MUTATION',
  'MONGO_URL',
  'REDIS_URL',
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
  const fixtureTag = `p0-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let host;
  let guest;
  let property;
  const createdIds = [];

  try {
    host = await UserAndHostModel.create({
      username: `${fixtureTag}-host`,
      email: `${fixtureTag}-host@example.test`,
      password: 'SyntheticTestPassword123!',
      dob: '1990-01-01',
      phone: `+92300${String(Date.now()).slice(-7)}`,
      role: 'host',
    });
    guest = await UserAndHostModel.create({
      username: `${fixtureTag}-guest`,
      email: `${fixtureTag}-guest@example.test`,
      password: 'SyntheticTestPassword123!',
      dob: '1991-01-01',
      phone: `+92301${String(Date.now()).slice(-7)}`,
      role: 'guest',
    });
    property = await PropertyModel.create({
      name: `${fixtureTag} Synthetic Property`,
      type: 'Room',
      city: 'Lahore',
      country: 'Pakistan',
      address: 'Synthetic test address',
      price: 1000,
      pricing: { nightly: 1000 },
      description: 'Synthetic integration-test property; not a real listing.',
      hostBy: host._id,
      available: true,
      onlyVerifiedGuests: false,
    });

    const checkIn = new Date(Date.now() + 400 * 24 * 60 * 60 * 1000);
    const checkOut = new Date(checkIn.getTime() + 24 * 60 * 60 * 1000);
    const payload = {
      propertyId: property._id.toString(),
      userId: guest._id.toString(),
      checkIn: checkIn.toISOString(),
      checkOut: checkOut.toISOString(),
      paymentMethod: 'arrival',
      selectedAddOns: [],
    };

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
      propertyId: property._id,
      checkIn,
      checkOut,
    });
    assert.equal(persisted, 1);
  } finally {
    if (createdIds.length) {
      await BookingModel.deleteMany({ _id: { $in: createdIds } });
    }
    if (property?._id) await PropertyModel.deleteOne({ _id: property._id });
    if (host?._id) await UserAndHostModel.deleteOne({ _id: host._id });
    if (guest?._id) await UserAndHostModel.deleteOne({ _id: guest._id });
  }
});

test.after(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.disconnect();
  }
});
