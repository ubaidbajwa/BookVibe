import mongoose from 'mongoose';

const jobFailureSchema = new mongoose.Schema({
  jobName: { type: String, required: true, index: true },
  attempts: { type: Number, required: true },
  errorMessage: { type: String, required: true },
  failedAt: { type: Date, default: Date.now, index: true },
  resolvedAt: Date,
}, { timestamps: true });

export default mongoose.models.JobFailure || mongoose.model('JobFailure', jobFailureSchema);
