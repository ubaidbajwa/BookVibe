# BookVibe Business State Transitions

Status: `verified` as a static code/design audit; atomicity and provider reconciliation are not yet proven.

## Booking

Expected lifecycle:

```text
requested/created -> pending payment -> confirmed/paid
requested/created -> cash/on-arrival
pending payment -> failed/cancelled/expired
confirmed/paid -> cancellation/refund flow
cash/on-arrival -> host cash confirmation -> eligible earnings
```

Required invariants:

- Server calculates price and payment state.
- A booking cannot overlap an existing booking for the same resource.
- Redis failure must not silently make overlap protection unsafe.
- A failed Stripe session must release or expire the pending hold.
- Cancellation must not create a second refund or reopen a terminal state.

Current progress: booking request validation, idempotency-key handling and Redis lock fail-closed behavior are implemented locally and covered by unit tests. The lock scope excludes provider calls.

Current gaps: real MongoDB/Redis concurrent execution, HTTP-level concurrency and database-level overlap guarantees remain unverified. Audit events for booking creation, rejection and cancellation are not yet implemented.

## Payment and Stripe webhook

Expected lifecycle:

```text
booking created -> checkout session -> signed webhook -> identity/amount/currency verified -> paid exactly once
```

Required invariants: raw-body signature verification, booking/payment identity match, amount/currency match, separate event and business idempotency, and retryable crash handling.

Current progress: Stripe webhook signature verification, insert-first duplicate-event protection, shared payment state guards, checkout-session idempotency keys and provider amount/currency/session checks are implemented locally.

Payment transition rules:

| Current | Event/command | Next | Allowed? |
|---|---|---|---|
| `pending` | verified successful Stripe payment | `paid` + booking `confirmed` | Yes |
| `pending` | failed/expired Stripe payment | `failed` / booking `cancel` | Yes |
| `paid` | duplicate successful payment | `paid` | No-op |
| `failed` | successful payment event | `failed` | Reject |
| `refunded` | successful payment event | `refunded` | Reject |

Amounts use integer minor units (`PKR * 100`). Checkout session ID, payment intent, metadata booking ID, amount and `pkr` currency must match before a paid transition.

Current gaps: webhook crash recovery and event lease/timeout handling remain open. Provider reconciliation exists for refunds, while live Stripe verification, full webhook HTTP tests and payment/refund ledger integration remain unproven. Webhook receipt, duplicate, success and failure audit events are locally covered; hosted/provider verification remains open.

## Refund

Admin reconciliation: `POST /booking/admin/refund/:id/reconcile` requires authentication, admin role and admin gate. It retrieves an existing refund by stored ID, verifies ID/payment intent/amount/PKR currency, then conditionally updates only the same processing record. Pending/failed outcomes stay processing. Missing IDs return 409 for manual investigation; this endpoint never creates a refund.

Tracking prerequisite: persist Stripe refund ID, provider status, amount in minor units and currency after the provider response. Only a matching `succeeded` response may finalize approval; pending/failed responses stay in `processing` for reconciliation. Historical records with no refund ID still require separate investigation.

Expected lifecycle:

```text
none -> requested -> processing -> approved
                         |
                         +-> rejected
requested/processing -> retryable failure
approved -> terminal
```

Current progress: guest `none -> requested`, host/admin `requested -> processing`, `requested -> rejected`, and `processing -> approved` now use conditional MongoDB updates. Losing concurrent requests receive `409`. A Stripe error leaves the record in `processing` for reconciliation because the provider outcome can be uncertain. Stored-ID reconciliation verifies provider ID, amount and currency. Current gaps: reconciliation is admin-triggered, live provider concurrency is unverified, and historical missing-ID records remain open. Refund audit events now cover review outcomes; request/provider/reconciliation events remain open.

## Payout

Expected lifecycle:

```text
pending -> processing -> completed
pending -> failed
processing -> failed
```

Current progress: payout creation, booking claim, debt settlement and payout ledger entry are wrapped in one application transaction locally. Append-only ledger entries are idempotent by event key. Payout request and admin status-transition audit events now cover requested/processing/completed/failed actions.

Current gaps: transaction execution is not verified against a MongoDB replica set, concurrent payout requests remain unverified, external bank transfer processing is outside the transaction, and complete transition enforcement is not yet proven.

## Audit events

Audit events are append-only, idempotent by event key, actor/target scoped and written with allowlisted metadata. Current local coverage includes KYC decisions, cash-payment confirmation, refund review outcomes and payout lifecycle actions. Raw CNIC values, identity media, tokens, passwords and provider payloads are excluded by the metadata sanitizer.

Current gaps: retention policy, authorization-denied/account-security events and isolated database failure/retry proof remain open. Synchronous audit writes also need a documented transactional or durable retry policy before launch.

## KYC

Approved product decision:

```text
CNIC OCR -> manual admin review -> approved / rejected / resubmission
```

Current implementation contains face-match and liveness paths, but they are explicitly gated behind `KYC_MODE=biometric`; the approved pilot remains OCR plus manual review.

