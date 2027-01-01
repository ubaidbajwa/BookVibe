import Stripe from 'stripe';
import BookingModel from '../models/BookingModel.js';
import ProcessedWebhookEvent from '../models/ProcessedWebhookEvent.js';
import notificationService from '../services/notification.service.js';
import AuditEvent from '../models/AuditEventModel.js';
import FinancialLedger from '../models/FinancialLedgerModel.js';
import { recordAuditEvent } from '../utils/auditEvent.js';
import { recordFinancialLedgerEntry } from '../utils/financialLedger.js';
import {
  applyPaymentSucceeded,
  applyPaymentFailed,
  validatePaymentSuccess,
  validateRefundWebhook,
  applyRefundSucceeded,
} from '../utils/paymentTransitions.js';
import {
  claimWebhookEvent,
  markWebhookProcessed,
  markWebhookFailed,
} from '../utils/webhookEventState.js';

const recordWebhookAudit = async (model, {
  eventId,
  eventType,
  result,
  status,
  targetId = undefined,
  requestId = undefined,
  reasonCode = undefined,
}) => recordAuditEvent(model, {
  eventKey: `stripe:webhook:${eventId}:${status}`,
  action: `stripe.webhook.${eventType}`,
  targetType: targetId ? 'booking' : 'stripe_webhook',
  targetId,
  requestId,
  result,
  metadata: {
    status,
    provider: 'stripe',
    transactionRef: eventId,
    reasonCode,
  },
});

const auditWebhookOutcome = async (params, auditModel = AuditEvent) => {
  try {
    await recordWebhookAudit(auditModel, params);
  } catch (error) {
    // Audit failure must not turn a successfully acknowledged Stripe delivery
    // into a retry storm. The business handler remains the source of truth.
    console.error('[Webhook] Audit event failed:', error.message);
  }
};

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

/**
 * Extracts the booking ID from the Stripe object metadata.
 * 
 * @param {Object} obj - The Stripe object containing metadata.
 * @returns {string|null} The extracted booking ID or null if not found.
 */
const pickBookingIdFromMetadata = (obj = {}) => {
  return obj?.metadata?.bookingId || obj?.metadata?.booking_id || null;
};

/**
 * Populates a booking with property and user details.
 * 
 * @param {Object} query - The Mongoose query object.
 * @returns {Promise<Object|null>} The populated booking document.
 */
const populateBooking = (query, bookingModel = BookingModel) => {
  return bookingModel.findOne(query)
    .populate('propertyId', 'name hostBy')
    .populate('userId', 'username');
};

/**
 * Resolves a booking based on session ID, payment intent ID, or metadata booking ID.
 * 
 * @param {Object} params - The resolution parameters.
 * @param {string|null} params.sessionId - The Stripe session ID.
 * @param {string|null} params.paymentIntentId - The Stripe payment intent ID.
 * @param {string|null} params.metadataBookingId - The booking ID from metadata.
 * @returns {Promise<Object|null>} The resolved booking document.
 */
const resolveBooking = async ({
  sessionId = null,
  paymentIntentId = null,
  metadataBookingId = null,
  bookingModel = BookingModel,
}) => {
  if (metadataBookingId) {
    const byMetadata = await populateBooking({
      _id: metadataBookingId
    }, bookingModel);
    if (byMetadata) {
      return byMetadata;
    }
  }

  if (sessionId) {
    const bySession = await populateBooking({
      stripeSessionId: sessionId
    }, bookingModel);
    if (bySession) {
      return bySession;
    }
  }

  if (paymentIntentId) {
    const byIntent = await populateBooking({
      stripePaymentIntentId: paymentIntentId
    }, bookingModel);
    if (byIntent) {
      return byIntent;
    }
  }

  return null;
};

/**
 * Marks a booking as paid and sends notifications.
 * 
 * @param {Object} booking - The booking document.
 * @param {string|null} paymentIntentId - The Stripe payment intent ID.
 * @param {string} source - The source of the payment update.
 * @returns {Promise<Object>} The updated booking document.
 */
const markBookingPaid = async (booking, paymentIntentId = null, source = 'webhook', notifier = notificationService) => {
  if (!booking) {
    return booking;
  }

  const transition = applyPaymentSucceeded(booking, paymentIntentId);
  if (!transition.applied) {
    return booking;
  }

  Object.assign(booking, transition.update);
  booking.expiresAt = undefined; // cancel TTL so MongoDB won't auto-delete this doc

  await booking.save();

  await notifier.notifyHost(booking.propertyId.hostBy, 'booking:payment', {
    type: 'payment',
    severity: 'success',
    title: 'Payment Received',
    message: `Payment received for ${booking.propertyId.name}`,
    link: `/host/bookings/${booking._id}`,
    bookingId: booking._id,
    propertyId: booking.propertyId._id,
    data: {
      source
    },
  });

  await notifier.notifyUser(booking.userId, 'booking:payment', {
    type: 'payment',
    severity: 'success',
    title: 'Booking Confirmed',
    message: `Your payment for ${booking.propertyId.name} was received successfully.`,
    link: '/my-bookings',
    bookingId: booking._id,
    propertyId: booking.propertyId._id,
    data: {
      source
    },
  });

  console.log(`[Webhook] ✅ Booking ${booking._id} marked as PAID via ${source}`);
  return booking;
};

/**
 * Marks a booking as failed and sends notifications.
 * 
 * @param {Object} booking - The booking document.
 * @param {string} reason - The reason for failure.
 * @returns {Promise<Object>} The updated booking document.
 */
const markBookingFailed = async (booking, reason = 'Payment failed', notifier = notificationService) => {
  // Only act on bookings still awaiting payment. The schema's paymentStatus enum
  // is ['pending','paid','failed','refunded'] — 'pending' is the unpaid state, so
  // the old 'unpaid' guard never matched and abandoned/failed Stripe checkouts were
  // never released, leaving them 'pending' and silently blocking those dates.
  if (!booking) {
    return booking;
  }

  const transition = applyPaymentFailed(booking, reason);
  if (!transition.applied) {
    return booking;
  }

  Object.assign(booking, transition.update);

  await booking.save();

  await notifier.notifyUser(booking.userId, 'booking:payment', {
    type: 'payment',
    severity: 'danger',
    title: 'Payment Failed',
    message: reason === 'checkout.session.expired' ?
      `Payment session expired for ${booking.propertyId.name}.` :
      `Payment failed for ${booking.propertyId.name}. Please try again.`,
    link: '/my-bookings',
    bookingId: booking._id,
    propertyId: booking.propertyId._id,
    data: {
      reason
    },
  });

  console.log(`[Webhook] ❌ Booking ${booking._id} marked as FAILED (${reason})`);
  return booking;
};

/**
 * Handles Stripe webhook events.
 * 
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const stripeWebhook = async (req, res, dependencies = {}) => {
  const {
    stripeClient = stripe,
    bookingModel = BookingModel,
    processedWebhookModel = ProcessedWebhookEvent,
    auditModel = AuditEvent,
    ledgerModel = FinancialLedger,
    notifier = notificationService,
  } = dependencies;
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!sig || !webhookSecret) {
    console.error('[Webhook] Missing stripe-signature or webhook secret');
    return res.status(400).json({
      message: 'Webhook signature missing',
      success: false
    });
  }

  let event;

  try {
    event = stripeClient.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    console.error('[Webhook] Signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Claim the event before executing business logic. The unique event ID plus
  // lease makes concurrent delivery safe while allowing recovery after a
  // process dies after insertion but before business handling completes.
  try {
    const claim = await claimWebhookEvent(processedWebhookModel, {
      eventId: event.id,
      eventType: event.type,
    });
    if (!claim.claimed) {
      console.log(`[Webhook] Duplicate or deferred event: ${event.id} (${claim.reason || 'retryable'})`);
      await auditWebhookOutcome({
        eventId: event.id,
        eventType: event.type,
        result: 'success',
        status: 'duplicate',
        requestId: req.id || req.get?.('x-request-id'),
      }, auditModel);
      return res.status(claim.retryable ? 503 : 200).json({
        received: !claim.retryable,
        ...(claim.retryable ? { error: 'Webhook event claim raced; retry' } : { duplicate: true }),
      });
    }
  } catch (claimError) {
    console.error('[Webhook] Failed to claim event:', claimError.message);
    return res.status(500).json({ received: false, error: 'Failed to record event' });
  }

  // Execute business logic. Failures retain a bounded retry record instead of
  // deleting the event, so a process crash can be recovered by a later delivery.
  let targetBookingId;
  try {
    switch (event.type) {
      case 'checkout.session.completed':
        {
          const session = event.data.object;
          if (session.payment_status !== 'paid') {
            break;
          }

          const booking = await resolveBooking({
            sessionId: session.id,
            paymentIntentId: session.payment_intent || null,
            metadataBookingId: pickBookingIdFromMetadata(session),
            bookingModel,
          });

          if (!booking) {
            console.error(`[Webhook] No booking found for checkout.session.completed | session=${session.id}`);
            break;
          }

          targetBookingId = booking._id;
          validatePaymentSuccess(booking, session, { sessionId: session.id });
          await markBookingPaid(booking, session.payment_intent || null, 'checkout.session.completed', notifier);
          await recordFinancialLedgerEntry(ledgerModel, {
            eventKey: `stripe-payment:${booking._id}:${session.payment_intent || 'unknown'}`,
            entryType: 'stripe_payment',
            direction: 'credit',
            amount: booking.totalPrice,
            bookingId: booking._id,
            metadata: { provider: 'stripe', providerEventId: event.id, paymentIntentId: session.payment_intent || null },
          });
          break;
        }

      case 'checkout.session.expired':
        {
          const session = event.data.object;
          const booking = await resolveBooking({
            sessionId: session.id,
            paymentIntentId: session.payment_intent || null,
            metadataBookingId: pickBookingIdFromMetadata(session),
            bookingModel,
          });
          if (!booking) {
            break;
          }
          targetBookingId = booking._id;
          await markBookingFailed(booking, 'checkout.session.expired', notifier);
          break;
        }

      case 'payment_intent.succeeded':
        {
          const intent = event.data.object;
          const booking = await resolveBooking({
            paymentIntentId: intent.id,
            metadataBookingId: pickBookingIdFromMetadata(intent),
            bookingModel,
          });
          if (!booking) {
            console.error(`[Webhook] No booking found for payment_intent.succeeded | intent=${intent.id}`);
            break;
          }
          targetBookingId = booking._id;
          validatePaymentSuccess(booking, intent);
          await markBookingPaid(booking, intent.id, 'payment_intent.succeeded', notifier);
          await recordFinancialLedgerEntry(ledgerModel, {
            eventKey: `stripe-payment:${booking._id}:${intent.id}`,
            entryType: 'stripe_payment',
            direction: 'credit',
            amount: booking.totalPrice,
            bookingId: booking._id,
            metadata: { provider: 'stripe', providerEventId: event.id, paymentIntentId: intent.id },
          });
          break;
        }

      case 'payment_intent.payment_failed':
        {
          const intent = event.data.object;
          const booking = await resolveBooking({
            paymentIntentId: intent.id,
            metadataBookingId: pickBookingIdFromMetadata(intent),
            bookingModel,
          });
          if (!booking) {
            break;
          }
          targetBookingId = booking._id;
          await markBookingFailed(booking, 'payment_intent.payment_failed');
          break;
        }

      case 'charge.refunded':
        {
          const charge = event.data.object;
          const booking = await resolveBooking({
            paymentIntentId: charge.payment_intent || null,
            metadataBookingId: pickBookingIdFromMetadata(charge),
            bookingModel,
          });
          if (!booking) {
            break;
          }

          targetBookingId = booking._id;
          validateRefundWebhook(booking, charge);
          const refundTransition = applyRefundSucceeded(booking);
          if (refundTransition.applied) {
            Object.assign(booking, refundTransition.update, { refundResolvedAt: new Date() });
            booking.stripeRefundAmount = charge.amount_refunded;
            booking.stripeRefundCurrency = String(charge.currency).toLowerCase();
            booking.stripeRefundStatus = 'succeeded';
            booking.stripeRefundCheckedAt = new Date();
            await booking.save();
          }
          await recordFinancialLedgerEntry(ledgerModel, {
            eventKey: `stripe-refund:${event.id}`,
            entryType: 'stripe_refund',
            direction: 'debit',
            amount: booking.refundAmount,
            bookingId: booking._id,
            metadata: { provider: 'stripe', providerEventId: event.id, refundStatus: 'succeeded' },
          });

          if (refundTransition.applied) await notifier.notifyUser(booking.userId, 'refund:updated', {
            type: 'refund',
            severity: 'success',
            title: 'Refund Confirmed',
            message: `Your refund for ${booking.propertyId.name} has been processed.`,
            link: '/my-bookings',
            bookingId: booking._id,
            propertyId: booking.propertyId._id,
          });

          console.log(`[Webhook] 💰 Booking ${booking._id} refund confirmed`);
          break;
        }

      default:
        break;
    }

    await markWebhookProcessed(processedWebhookModel, event.id);
    await auditWebhookOutcome({
      eventId: event.id,
      eventType: event.type,
      result: 'success',
      status: 'processed',
      targetId: targetBookingId,
      requestId: req.id || req.get?.('x-request-id'),
    }, auditModel);

    return res.status(200).json({ received: true });
  } catch (error) {
    await markWebhookFailed(processedWebhookModel, event.id, error?.code || 'handler_error');
    await auditWebhookOutcome({
      eventId: event.id,
      eventType: event.type,
      result: 'failure',
      status: 'failed',
      targetId: targetBookingId,
      requestId: req.id || req.get?.('x-request-id'),
      reasonCode: error?.code || 'handler_error',
    }, auditModel);
    console.error('[Webhook] Handler error:', error);
    return res.status(500).json({ received: false, error: 'Handler error — will retry' });
  }
};

export {
  stripeWebhook,
  markBookingPaid,
  recordWebhookAudit,
  createStripeWebhookHandler,
};

const createStripeWebhookHandler = (dependencies = {}) => (req, res) => (
  stripeWebhook(req, res, dependencies)
);
