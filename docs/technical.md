# BookVibe Technical Architecture

## System context

```text
Guest / Host / Admin browser
          |
          | HTTPS, REST, Socket.IO
          v
React + Vite frontend
          |
          v
Express 5 backend  <---->  MongoDB Atlas
      |   |   |
      |   |   +----------> Stripe webhooks and Checkout
      |   +--------------> Cloudinary / email / Web Push / Redis
      v
FastAPI verification service
      |
      +---------------> Google Vision OCR / AWS Rekognition
```

## Service boundaries

### Frontend

The frontend is a React 19/Vite SPA. Redux Toolkit owns auth, accommodation and booking state. A shared Axios instance sends authenticated requests with credentials and retries a request after a successful session refresh. React Router groups public, guest, host and admin routes. Socket.IO receives real-time events.

### Backend

The Express 5 backend is the business source of truth. It owns authentication, role checks, property and booking rules, Stripe checkout/webhooks, refunds, payouts, complaints, notifications and admin operations. Controllers handle HTTP concerns; services contain reusable business operations.

Critical middleware ordering:

1. Helmet and CORS.
2. Stripe webhook raw body route.
3. Global and sensitive rate limits.
4. JSON parser, cookies and file upload handling.
5. API routers.

The Stripe webhook must stay before `express.json()`.

### Verification service

FastAPI handles CNIC OCR, face matching and liveness provider calls. It is an internal service called by the backend with a shared internal key. It must not be directly exposed to browsers. `KYC_MODE=ocr_manual` is the safe free-pilot boundary: biometric routes and provider calls are disabled unless `KYC_MODE=biometric` is explicitly approved.

## Data ownership

- `UserAndHost`: identity, roles, verification status, trust signals and account settings.
- `Property`: host-owned listing, pricing, availability, services, images and verification status.
- `Booking`: dates, selected unit, server-calculated price, payment state, cancellation/refund state and soft deletion.
- `Payout`: host payout request, commission, processing state and transaction reference.
- Notification, complaint, review, food order, service order and push subscription models support product workflows.

## Important invariants

- Client price and payment flags are never authoritative.
- Every protected resource checks both role and ownership.
- A booking overlap must be rejected for the relevant property or sub-unit.
- Stripe webhook signatures are verified against the raw body.
- Duplicate webhooks, refunds and payout actions are idempotent.
- Host payout is never available before payment and ledger rules allow it.
- KYC data is not returned to users who do not have a legitimate need to see it.

## Target hardening

- Add request schemas and API contract documentation.
- Formalize booking/payment/refund/payout state transitions.
- Add a financial ledger instead of relying only on calculated totals.
- Add audit events for admin, KYC, payment, refund and payout actions.
- Add background jobs for emails, push delivery and retryable provider calls.
- Add versioned database migration procedures and query-plan review.

# Payment reliability boundary

Stripe checkout requests use a provider idempotency key in the form `checkout_<booking idempotency key or booking id>`. Refund requests use `refund_<booking id>`. The internal booking idempotency key prevents duplicate booking records; the provider key prevents a retry from creating a second Checkout Session.

Before a successful payment transition, the backend verifies the stored checkout session/payment intent identity, booking metadata when present, server-calculated PKR amount in minor units and currency. The shared transition helper only permits `pending -> paid`; failed or refunded bookings cannot be resurrected by a late webhook. Refund confirmation separately validates payment intent, expected amount, currency and full-refund flag.

Webhook event IDs are claimed before business handling with a unique index and a five-minute lease. Active duplicates are acknowledged without repeating the business effect; stale `processing` records can be reclaimed after a crash. Handler failures become `failed` with a bounded error code and one-minute retry backoff instead of deleting evidence; `processed` records are terminal. Full HTTP delivery proof and operational retry monitoring remain launch work.

Stripe payment ledger entries use an idempotent key based on booking and payment intent; refund entries use the webhook event key. Both store only operational provider identifiers, amount and currency-safe metadata. The ledger is append-only and duplicate keys return the existing entry. External Stripe settlement and MongoDB transaction-level verification remain staging concerns.

