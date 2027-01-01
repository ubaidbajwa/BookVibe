/**
 * @file ProcessedWebhookEvent.js
 * @description Mongoose model for tracking processed Stripe webhook events to ensure idempotency.
 */

import mongoose from 'mongoose';

// ─── SCHEMAS ─────────────────────────────────────────────────────────────────

/**
 * @typedef {Object} ProcessedWebhookEvent
 * @property {string} eventId - Unique Stripe event ID.
 * @property {string} eventType - Type of Stripe event.
 * @property {string} status - processing, processed or failed.
 */
const processedWebhookEventSchema = new mongoose.Schema({
  eventId: {
    type: String,
    required: true,
    unique: true
  },
  eventType: {
    type: String
  },
  status: {
    type: String,
    enum: ['processing', 'processed', 'failed'],
    default: 'processing',
    required: true,
  },
  attempts: {
    type: Number,
    default: 1,
    min: 1,
  },
  receivedAt: {
    type: Date,
    default: Date.now,
  },
  leaseUntil: Date,
  retryAt: Date,
  lastErrorCode: String,
  processedAt: {
    type: Date,
  },
}, {
  timestamps: false
});

// ─── INDEXES ─────────────────────────────────────────────────────────────────

// TTL: auto-delete processed history after 30 days. Failed/processing records
// have no processedAt and remain available for recovery/operations review.
processedWebhookEventSchema.index({
  processedAt: 1
}, {
  expireAfterSeconds: 60 * 60 * 24 * 30
});

// ─── MODELS ──────────────────────────────────────────────────────────────────

/**
 * ProcessedWebhookEvent model.
 */
const ProcessedWebhookEvent = mongoose.model('ProcessedWebhookEvent', processedWebhookEventSchema);

export default ProcessedWebhookEvent;
