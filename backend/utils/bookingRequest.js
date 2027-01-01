import mongoose from 'mongoose';

const badRequest = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  error.code = 'INVALID_BOOKING_REQUEST';
  return error;
};

const parseBookingWindow = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Invalid booking request.');
  if (!mongoose.isValidObjectId(body.propertyId)) throw badRequest('Valid propertyId is required.');
  if (body.subUnitId != null && body.subUnitId !== '' && !mongoose.isValidObjectId(body.subUnitId)) {
    throw badRequest('Invalid subUnitId.');
  }
  if (typeof body.checkIn !== 'string' || typeof body.checkOut !== 'string') {
    throw badRequest('checkIn and checkOut must be date strings.');
  }
  const start = new Date(body.checkIn);
  const end = new Date(body.checkOut);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
    throw badRequest('checkOut must be after checkIn using valid dates.');
  }
  return {
    propertyId: body.propertyId,
    subUnitId: body.subUnitId || undefined,
    checkIn: body.checkIn,
    checkOut: body.checkOut,
  };
};

const parseCreateBooking = (body) => {
  const window = parseBookingWindow(body);
  if (!['arrival', 'stripe'].includes(body.paymentMethod)) throw badRequest('Invalid paymentMethod.');
  if (body.selectedAddOns != null && !Array.isArray(body.selectedAddOns)) throw badRequest('selectedAddOns must be an array.');
  if (body.selectedAddOns?.length > 30) throw badRequest('Too many selected add-ons.');
  for (const item of body.selectedAddOns || []) {
    if (!item || typeof item.serviceName !== 'string' || item.serviceName.length > 100 || !item.serviceName.trim()) {
      throw badRequest('Invalid selected add-on.');
    }
    const quantity = Number(item.quantity ?? 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) throw badRequest('Invalid add-on quantity.');
  }
  if (body.homemadeFoodSelected != null && typeof body.homemadeFoodSelected !== 'boolean') {
    throw badRequest('homemadeFoodSelected must be a boolean.');
  }
  for (const key of ['breakfastId', 'lunchId', 'dinnerId']) {
    if (body[key] != null && body[key] !== '' && !mongoose.isValidObjectId(body[key])) throw badRequest(`Invalid ${key}.`);
  }
  return {
    ...window,
    paymentMethod: body.paymentMethod,
    selectedAddOns: body.selectedAddOns || [],
    homemadeFoodSelected: body.homemadeFoodSelected === true,
    breakfastId: body.breakfastId || undefined,
    lunchId: body.lunchId || undefined,
    dinnerId: body.dinnerId || undefined,
  };
};

export { parseBookingWindow, parseCreateBooking };
