const WEBHOOK_LEASE_MS = 5 * 60 * 1000;
const WEBHOOK_RETRY_DELAY_MS = 60 * 1000;

const isDuplicateKeyError = (error) => error?.code === 11000;

const claimWebhookEvent = async (model, {
  eventId,
  eventType,
  now = new Date(),
  leaseMs = WEBHOOK_LEASE_MS,
}) => {
  const leaseUntil = new Date(now.getTime() + leaseMs);
  try {
    await model.create({
      eventId,
      eventType,
      status: 'processing',
      attempts: 1,
      receivedAt: now,
      leaseUntil,
    });
    return { claimed: true, duplicate: false, recovered: false };
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
  }

  const existing = await model.findOne({ eventId });
  if (!existing) {
    // A concurrent delete or transient read race is safe to retry at the caller.
    return { claimed: false, duplicate: false, retryable: true };
  }
  if (existing.status === 'processed') {
    return { claimed: false, duplicate: true, reason: 'processed' };
  }
  if (existing.status === 'processing' && existing.leaseUntil > now) {
    return { claimed: false, duplicate: true, reason: 'in_flight' };
  }
  if (existing.status === 'failed' && existing.retryAt && existing.retryAt > now) {
    return { claimed: false, duplicate: true, reason: 'retry_backoff' };
  }

  const claimed = await model.updateOne({
    eventId,
    $or: [
      { status: 'processing', leaseUntil: { $lte: now } },
      { status: 'failed', retryAt: { $lte: now } },
    ],
  }, {
    $set: {
      status: 'processing',
      leaseUntil,
      retryAt: null,
      lastErrorCode: null,
    },
    $inc: { attempts: 1 },
  });

  if (claimed.modifiedCount === 1) {
    return { claimed: true, duplicate: false, recovered: true };
  }
  return { claimed: false, duplicate: true, reason: 'claimed_by_peer' };
};

const markWebhookProcessed = (model, eventId, now = new Date()) => model.updateOne(
  { eventId, status: 'processing' },
  { $set: { status: 'processed', processedAt: now, leaseUntil: null, retryAt: null } },
);

const markWebhookFailed = (model, eventId, errorCode = 'handler_error', now = new Date()) => model.updateOne(
  { eventId, status: 'processing' },
  {
    $set: {
      status: 'failed',
      lastErrorCode: String(errorCode).slice(0, 80),
      retryAt: new Date(now.getTime() + WEBHOOK_RETRY_DELAY_MS),
      leaseUntil: null,
    },
  },
);

export {
  WEBHOOK_LEASE_MS,
  WEBHOOK_RETRY_DELAY_MS,
  claimWebhookEvent,
  markWebhookProcessed,
  markWebhookFailed,
};
