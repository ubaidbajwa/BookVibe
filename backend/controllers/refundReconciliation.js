export const createRefundReconciliation = ({ model, provider }) => async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid booking ID.' });
  }
  try {
    const booking = await model.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });
    if (booking.paymentMethod !== 'stripe' || booking.refundStatus !== 'processing' || !booking.stripeRefundId) {
      return res.status(409).json({ success: false, message: 'A processing Stripe refund with a stored refund ID is required. Manual investigation may be needed.' });
    }
    let refund;
    try {
      refund = await provider.refunds.retrieve(booking.stripeRefundId);
    } catch {
      return res.status(502).json({ success: false, message: 'Provider lookup failed. Refund remains unchanged.' });
    }
    const intent = typeof refund.payment_intent === 'object' ? refund.payment_intent?.id : refund.payment_intent;
    const amount = Math.round(Number(booking.refundAmount) * 100);
    if (refund.id !== booking.stripeRefundId || intent !== booking.stripePaymentIntentId ||
        !Number.isSafeInteger(amount) || amount <= 0 || refund.amount !== amount || refund.currency !== 'pkr') {
      return res.status(409).json({ success: false, message: 'Provider refund does not match this booking. Manual investigation required.' });
    }
    const now = new Date();
    const status = refund.status === 'succeeded' ? 'approved' : 'processing';
    const result = await model.updateOne({
      _id: booking._id, refundStatus: 'processing', paymentMethod: 'stripe',
      stripeRefundId: booking.stripeRefundId, stripePaymentIntentId: booking.stripePaymentIntentId,
      refundAmount: booking.refundAmount,
    }, { $set: {
      refundStatus: status, stripeRefundStatus: refund.status,
      stripeRefundAmount: refund.amount, stripeRefundCurrency: refund.currency,
      stripeRefundCheckedAt: now, refundReconciledBy: req.user._id,
      ...(status === 'approved' ? { refundResolvedAt: now } : {}),
    } });
    if (result.matchedCount !== 1) return res.status(409).json({ success: false, message: 'Refund changed during reconciliation. Refresh before retrying.' });
    return res.json({ success: true, refundStatus: status, providerStatus: refund.status,
      message: status === 'approved' ? 'Refund confirmed by provider.' : 'Provider outcome recorded; refund still requires confirmation or review.' });
  } catch {
    return res.status(500).json({ success: false, message: 'Reconciliation could not be saved.' });
  }
};
