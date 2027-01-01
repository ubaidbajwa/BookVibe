const SAFE_METADATA_KEYS = new Set([
  'status', 'paymentMethod', 'amount', 'currency', 'refundStatus', 'payoutStatus',
  'reasonCode', 'provider', 'transactionRef', 'attempt',
]);

const safeMetadata = (metadata = {}) => Object.fromEntries(
  Object.entries(metadata)
    .filter(([key, value]) => SAFE_METADATA_KEYS.has(key) && value !== undefined && value !== null)
    .map(([key, value]) => [key, typeof value === 'string' ? value.slice(0, 256) : value])
);

const recordAuditEvent = async (model, event) => {
  if (!event?.eventKey || !event.action || !event.targetType || !['success', 'failure'].includes(event.result)) {
    throw new Error('Invalid audit event.');
  }
  const entry = {
    ...event,
    metadata: safeMetadata(event.metadata),
  };
  try {
    return await model.create(entry);
  } catch (error) {
    if (error?.code === 11000) return model.findOne({ eventKey: event.eventKey });
    throw error;
  }
};

const requestAuditContext = (req) => ({
  actorId: req?.user?._id,
  actorRole: req?.user?.role,
  requestId: REQUEST_ID_PATTERN.test(req?.id || '')
    ? req.id
    : (REQUEST_ID_PATTERN.test(req?.get?.('x-request-id') || '') ? req.get('x-request-id') : randomUUID()),
});

export { recordAuditEvent, requestAuditContext, safeMetadata, REQUEST_ID_PATTERN };
import { randomUUID } from 'node:crypto';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
