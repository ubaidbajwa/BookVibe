# BookVibe — Payment Flow Documentation

## Overview

BookVibe implements a full **Escrow + Commission** payment model using **Stripe** as the payment gateway. Guest payments are collected by the platform, a 10% commission is retained, and the net amount is disbursed to the host on request. Two payment paths are supported: Stripe (card) and cash on arrival.

---

## Why Stripe, Not Razorpay

An earlier project review flagged "Razorpay is installed but unused." This was incorrect: **Razorpay is not installed in this codebase.** The payment dependency in `backend/package.json` is `stripe ^20.3.1`, and the frontend uses `@stripe/react-stripe-js` + `@stripe/stripe-js`. No Razorpay package or code exists anywhere in the project.

Stripe was chosen because:
- It supports PKR (Pakistani Rupee) as a currency in Checkout Sessions.
- Its signed webhook system (`stripe-signature` header + raw body verification) provides a tamper-proof event delivery mechanism — critical for correctly updating booking and payment state without relying solely on frontend redirect callbacks.
- It provides built-in hosted checkout pages, reducing PCI scope.

---

## Flow Diagram

```
Guest selects dates & food
        │
        ▼
POST /api/v1/booking/create-booking
        │
        ├─► paymentMethod = "arrival"
        │       │
        │       ▼
        │   Booking saved (paymentStatus: unpaid)
        │   Host notified via Socket.io
        │   Guest pays cash at property
        │   Host calls PATCH /host/:id/confirm-cash
        │       └─► paymentStatus → paid, guest notified
        │
        └─► paymentMethod = "stripe"
                │
                ▼
            Stripe Checkout Session created
            (PKR, bookingId in metadata)
                │
                ▼
            Guest redirected to Stripe hosted page
                │
           ┌────┴────┐
           │         │
         Paid      Cancelled / Expired
           │         │
           ▼         ▼
    Stripe Webhook  Stripe Webhook
    (checkout.session.completed  (checkout.session.expired /
     or payment_intent.succeeded) payment_intent.payment_failed)
           │         │
           ▼         ▼
    paymentStatus → paid    paymentStatus → failed
    Host + Guest notified   Guest notified
```

---

## Components

### 1. Booking Creation — `backend/controllers/Booking.controller.js`

```
POST /api/v1/booking/create-booking   (auth: isAuthenticated, isAuthorized('guest'))
```

- Checks for date conflicts against existing non-cancelled bookings.
- Captures a `guestCnicSnapshot` at booking time (CNIC number, name, face image URLs) — visible only to host and admin, not the guest.
- **Arrival path**: saves booking with `paymentStatus: 'unpaid'`, notifies host.
- **Stripe path**: saves booking with `paymentStatus: 'unpaid'`, creates a Stripe Checkout Session (`mode: 'payment'`, `currency: 'pkr'`, metadata includes `bookingId`/`userId`/`propertyId`), returns the session object. Frontend redirects to `session.url`.

### 2. Stripe Webhook — `backend/controllers/Stripewebhook.js`

```
POST /api/v1/webhook/stripe   (raw body — mounted BEFORE express.json())
```

Handles five event types:

| Stripe Event | Action |
|---|---|
| `checkout.session.completed` (payment_status = paid) | Mark booking `paid`, notify host + guest |
| `payment_intent.succeeded` | Mark booking `paid` (fallback/double-confirm) |
| `payment_intent.payment_failed` | Mark booking `failed`, notify guest |
| `checkout.session.expired` | Mark booking `failed` + `cancel`, notify guest |
| `charge.refunded` | Mark `refundStatus: approved`, notify guest |

Booking is resolved from three sources in priority order: `metadata.bookingId` → `stripeSessionId` → `stripePaymentIntentId`.

**Critical**: The Stripe webhook route uses `express.raw({ type: 'application/json' })` and is registered in `index.js` _before_ `app.use(express.json())`. This ordering must be preserved — if `express.json()` runs first, the raw body is consumed and Stripe signature verification (`stripe.webhooks.constructEvent`) will throw.

### 3. Platform Commission — `backend/controllers/HostPayment_controller.js`

```
PLATFORM_FEE_PERCENT = 10   // 10% BookVibe commission
```

Commission is computed at payout time, not at payment time:

```
totalEarned    = sum of totalPrice across all paid bookings for host's properties
platformFees   = round(totalEarned × 10 / 100)
netEarnings    = totalEarned − platformFees
availableForPayout = netEarnings − (completed payouts) − (pending payouts)
```

### 4. Host Payout Request — `backend/controllers/HostPayment_controller.js`

```
POST /api/v1/host-payments/request-payout   (auth: host)
```

Prerequisites:
1. Host must have saved payment details (bank transfer, Easypaisa, or JazzCash).
2. Admin must have verified those details (`isVerified: true` on `HostPaymentInfo`).
3. `availableForPayout` must be ≥ PKR 500.

Creates a `Payout` document with `status: 'pending'` and notifies admin via Socket.io.

### 5. Admin Payout Processing — `backend/controllers/HostPayment_controller.js`

```
PATCH /api/v1/host-payments/admin/payouts/:id   (auth: admin)
```

Admin manually transfers money to host's bank/wallet and marks the payout as:
- `processing` — transfer initiated
- `completed` — confirmed, with a `transactionRef`
- `failed` — with a `transactionNote`

Host is notified via Socket.io at each status change.

---

## Models

### `BookingModel` — payment-relevant fields

| Field | Type | Values |
|---|---|---|
| `paymentMethod` | String | `arrival`, `stripe` |
| `paymentStatus` | String | `unpaid`, `paid`, `failed` |
| `stripeSessionId` | String | Checkout Session ID |
| `stripePaymentIntentId` | String | Payment Intent ID |
| `refundStatus` | String | `none`, `requested`, `approved`, `rejected` |
| `refundAmount` | Number | PKR amount |
| `refundPercent` | Number | % per cancellation policy |
| `guestCnicSnapshot` | Object | CNIC data captured at booking (host/admin only) |
| `damageDeposit` | Number | Security deposit amount (PKR) |
| `damageDepositStatus` | String | `none`, `held`, `refunded`, `claimed` |

### `PayoutModel` — host payout ledger

| Field | Type | Description |
|---|---|---|
| `hostId` | ObjectId | ref: UserAndHost |
| `bookings` | [ObjectId] | Which booking payments are included |
| `amount` | Number | Gross total (before commission) |
| `platformFee` | Number | 10% BookVibe commission |
| `netAmount` | Number | Amount disbursed to host |
| `status` | String | `pending`, `processing`, `completed`, `failed` |
| `paymentMethod` | String | `bank_transfer`, `easypaisa`, `jazzcash` |
| `transactionRef` | String | Filled by admin after transfer |
| `processedBy` | ObjectId | Admin who actioned it |

---

## Cancellation & Refund Policy

Refund eligibility is computed by `utils/refundHelper.js` based on `property.cancellationPolicy`:

| Policy | Condition | Refund |
|---|---|---|
| `flexible` | Cancel ≥ 24 h before check-in | 100% |
| `flexible` | Cancel < 24 h before check-in | 0% |
| `moderate` | Cancel ≥ 5 days before check-in | 100% |
| `moderate` | Cancel < 5 days before check-in | 0% |
| `strict` | Cancel ≥ 7 days before check-in | 50% |
| `strict` | Cancel < 7 days before check-in | 0% |

Cash bookings (`paymentMethod: 'arrival'`, `paymentStatus: 'unpaid'`) are cancelled with `refundStatus: 'none'` — no money was collected.

---

## Environment Variables Required

```
STRIPE_SECRET_KEY       — Stripe secret key (sk_live_... or sk_test_...)
STRIPE_WEBHOOK_SECRET   — Webhook signing secret (whsec_...)
CLIENT_URL              — Frontend URL (used for checkout success/cancel redirect)
```

For local development, use `stripe listen --forward-to localhost:3000/api/v1/webhook/stripe` to forward webhook events.
