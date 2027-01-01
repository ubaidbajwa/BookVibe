const claimRefundRequest = async (model, bookingId, userId, reason, now = new Date()) => {
  const result = await model.updateOne(
    { _id: bookingId, userId, refundStatus: 'none', paymentStatus: 'paid' },
    { $set: { refundStatus: 'requested', refundReason: reason, refundRequestedAt: now } },
  );
  return result.modifiedCount === 1;
};

const transitionRefund = async (model, bookingId, from, to, fields = {}) => {
  const result = await model.updateOne(
    { _id: bookingId, refundStatus: from },
    { $set: { refundStatus: to, ...fields } },
  );
  return result.modifiedCount === 1;
};

export { claimRefundRequest, transitionRefund };
