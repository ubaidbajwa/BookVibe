const PAYMENT_STATES = Object.freeze(['pending', 'paid', 'failed', 'refunded']);

const transitionError = (message, code = 'PAYMENT_STATE_CONFLICT') => {
  const error = new Error(message);
  error.code = code;
  return error;
};

const applyPaymentSucceeded = (booking, paymentIntentId = null) => {
  const current = booking?.paymentStatus || 'pending';
  if (!PAYMENT_STATES.includes(current)) {
    throw transitionError('Unknown payment state.');
  }

  if (booking?.stripePaymentIntentId && paymentIntentId &&
      booking.stripePaymentIntentId !== paymentIntentId) {
    throw transitionError('Payment intent does not match the booking.');
  }

  if (current === 'paid') return { applied: false, reason: 'already_paid' };
  if (current !== 'pending') {
    throw transitionError(`Cannot mark a ${current} booking as paid.`);
  }

  return {
    applied: true,
    update: {
      paymentStatus: 'paid',
      bookingStatus: 'confirmed',
      ...(paymentIntentId && !booking.stripePaymentIntentId
        ? { stripePaymentIntentId: paymentIntentId } : {}),
    },
  };
};

const validatePaymentSuccess = (booking, providerObject, { sessionId = null } = {}) => {
  const intent = typeof providerObject?.payment_intent === 'object'
    ? providerObject.payment_intent?.id : providerObject?.payment_intent;
  const providerAmount = Number(
    providerObject?.amount_total ?? providerObject?.amount_received ?? providerObject?.amount
  );
  const expectedAmount = Math.round(Number(booking?.totalPrice) * 100);
  const currency = String(providerObject?.currency || '').toLowerCase();
  const metadataBookingId = providerObject?.metadata?.bookingId || providerObject?.metadata?.booking_id;

  if (booking?.paymentMethod !== 'stripe') {
    throw transitionError('Payment provider does not match the booking.');
  }
  if (sessionId && booking?.stripeSessionId !== sessionId) {
    throw transitionError('Checkout session does not match the booking.');
  }
  if (metadataBookingId && String(metadataBookingId) !== String(booking?._id)) {
    throw transitionError('Payment metadata does not match the booking.');
  }
  if (!Number.isSafeInteger(expectedAmount) || expectedAmount <= 0 ||
      providerAmount !== expectedAmount || currency !== 'pkr') {
    throw transitionError('Payment provider amount or currency does not match the booking.');
  }
  if (booking?.stripePaymentIntentId && intent && booking.stripePaymentIntentId !== intent) {
    throw transitionError('Payment intent does not match the booking.');
  }
  return true;
};

const applyPaymentFailed = (booking, reason = 'Payment failed') => {
  const current = booking?.paymentStatus || 'pending';
  if (!PAYMENT_STATES.includes(current)) {
    throw transitionError('Unknown payment state.');
  }
  if (current === 'failed') return { applied: false, reason: 'already_failed' };
  if (current === 'paid' || current === 'refunded') {
    return { applied: false, reason: 'stale_failure' };
  }
  if (current !== 'pending') {
    throw transitionError(`Cannot mark a ${current} booking as failed.`);
  }

  return {
    applied: true,
    update: {
      paymentStatus: 'failed',
      ...(reason === 'checkout.session.expired' ? { bookingStatus: 'cancel' } : {}),
    },
  };
};

const validateRefundWebhook = (booking, charge) => {
  const intent = typeof charge?.payment_intent === 'object'
    ? charge.payment_intent?.id : charge?.payment_intent;
  const expectedAmount = Math.round(Number(booking?.refundAmount) * 100);
  const refundedAmount = Number(charge?.amount_refunded);
  const currency = String(charge?.currency || '').toLowerCase();

  if (!booking?.stripePaymentIntentId || intent !== booking.stripePaymentIntentId) {
    throw transitionError('Refund payment intent does not match the booking.');
  }
  if (!Number.isSafeInteger(expectedAmount) || expectedAmount <= 0 ||
      refundedAmount !== expectedAmount || currency !== 'pkr' || charge?.refunded !== true) {
    throw transitionError('Refund provider amount or currency does not match the booking.');
  }
  return true;
};

const applyRefundSucceeded = (booking) => {
  const current = booking?.refundStatus || 'none';
  if (current === 'approved') return { applied: false, reason: 'already_approved' };
  if (!['requested', 'processing'].includes(current)) {
    throw transitionError(`Cannot confirm a ${current} refund.`);
  }
  return {
    applied: true,
    update: { refundStatus: 'approved', paymentStatus: 'refunded' },
  };
};

export {
  PAYMENT_STATES,
  applyPaymentSucceeded,
  validatePaymentSuccess,
  applyPaymentFailed,
  validateRefundWebhook,
  applyRefundSucceeded,
};
