import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBookingWindow, parseCreateBooking } from '../utils/bookingRequest.js';

const id = '507f1f77bcf86cd799439011';
const valid = {
  propertyId: id,
  checkIn: '2030-05-01',
  checkOut: '2030-05-02',
  paymentMethod: 'arrival',
};

test('booking parser keeps supported fields and ignores client total', () => {
  const result = parseCreateBooking({ ...valid, totalPrice: 1, stayType: 'monthly' });
  assert.equal(result.propertyId, id);
  assert.equal(result.paymentMethod, 'arrival');
  assert.equal(Object.hasOwn(result, 'totalPrice'), false);
  assert.equal(Object.hasOwn(result, 'stayType'), false);
});

test('booking parser rejects invalid IDs, dates and add-on quantities', () => {
  for (const input of [
    { ...valid, propertyId: 'bad' },
    { ...valid, checkOut: '2030-04-30' },
    { ...valid, checkIn: 'not-a-date' },
    { ...valid, selectedAddOns: [{ serviceName: 'Laundry', quantity: -1 }] },
    { ...valid, paymentMethod: 'paid' },
    { ...valid, breakfastId: 'bad' },
  ]) {
    assert.throws(() => parseCreateBooking(input), (error) => error.statusCode === 400 && error.code === 'INVALID_BOOKING_REQUEST');
  }
});

test('availability parser validates window without requiring payment method', () => {
  assert.equal(parseBookingWindow(valid).propertyId, id);
  assert.throws(() => parseBookingWindow({ ...valid, subUnitId: 'bad' }), (error) => error.statusCode === 400);
});
