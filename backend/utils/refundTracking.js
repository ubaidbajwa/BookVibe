const recordStripeRefund = async (model, booking, refund) => {
  const intent = typeof refund?.payment_intent === 'object' ? refund.payment_intent?.id : refund?.payment_intent;
  const expectedAmount = Math.round(Number(booking.refundAmount) * 100);
  if (!refund?.id || intent !== booking.stripePaymentIntentId || refund.amount !== expectedAmount || refund.currency !== 'pkr') {
    throw new Error('Stripe refund response does not match the booking.');
  }
  const result = await model.updateOne(
    { _id: booking._id, refundStatus: 'processing' },
    { $set: {
      stripeRefundId: refund.id,
      stripeRefundStatus: refund.status,
      stripeRefundAmount: refund.amount,
      stripeRefundCurrency: refund.currency,
      stripeRefundCheckedAt: new Date(),
    } },
  );
  if (result.matchedCount !== 1) throw new Error('Refund state changed before tracking was saved.');
  return refund.status === 'succeeded';
};

export { recordStripeRefund };
