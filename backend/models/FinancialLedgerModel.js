import mongoose from 'mongoose';

const financialLedgerSchema = new mongoose.Schema({
  eventKey: { type: String, required: true, unique: true, immutable: true },
  entryType: { type: String, enum: ['cash_commission_debt', 'payout_created', 'refund', 'stripe_payment', 'stripe_refund'], required: true, immutable: true },
  direction: { type: String, enum: ['debit', 'credit'], required: true, immutable: true },
  amount: { type: Number, required: true, min: 0, immutable: true },
  currency: { type: String, default: 'PKR', immutable: true },
  hostId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserAndHost', immutable: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'BookingModel', immutable: true },
  payoutId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payout', immutable: true },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {}, immutable: true },
}, { timestamps: true });

financialLedgerSchema.index({ hostId: 1, createdAt: -1 });
financialLedgerSchema.index({ bookingId: 1, createdAt: -1 });

export default mongoose.models.FinancialLedger || mongoose.model('FinancialLedger', financialLedgerSchema);
