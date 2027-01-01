import mongoose from 'mongoose';

const auditEventSchema = new mongoose.Schema({
  eventKey: { type: String, required: true, unique: true, immutable: true, maxlength: 256 },
  action: { type: String, required: true, immutable: true, maxlength: 128 },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserAndHost', immutable: true },
  actorRole: { type: String, immutable: true },
  targetType: { type: String, required: true, immutable: true },
  targetId: { type: mongoose.Schema.Types.ObjectId, immutable: true },
  requestId: { type: String, immutable: true, maxlength: 128 },
  result: { type: String, enum: ['success', 'failure'], required: true, immutable: true },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {}, immutable: true },
}, { timestamps: true });

auditEventSchema.index({ action: 1, createdAt: -1 });
auditEventSchema.index({ actorId: 1, createdAt: -1 });
auditEventSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

for (const method of ['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete']) {
  auditEventSchema.pre(method, function rejectMutation(next) {
    next(new Error('Audit events are append-only.'));
  });
}

export default mongoose.models.AuditEvent || mongoose.model('AuditEvent', auditEventSchema);
