# BookVibe Slice 0 Test Matrix

Status: `verified` as a planned test inventory; no complete automated suite exists yet.

All tests use synthetic users, synthetic images and Stripe test/fake events.

## Priority test groups

### Authorization and IDOR — P0

- Guest A cannot read or mutate Guest B booking.
- Host A cannot mutate Host B property, booking, food item, service or payout.
- Guest cannot call host/admin endpoints; host cannot call admin endpoints.
- Admin JWT without gate cannot call gated data endpoints.
- Normal access token cannot be used as an admin gate token.
- Blocked/deleted users cannot use old sessions.
- Client role, price, payment status, refund amount and payout amount are ignored or rejected.

### Booking concurrency — P0

- Twenty parallel requests for the same property/date produce at most one booking.
- Redis available, unavailable, timeout and lock-expiry cases are tested.
- Whole-property and sub-unit conflict policy is explicit.
- Failed payment or checkout creation releases/expires the pending hold.

### Payment, webhook and refund — P0/P1

- Server amount is authoritative.
- Invalid Stripe signature makes no database mutation.
- Duplicate/concurrent webhook delivery has one business effect.
- Wrong booking metadata, amount, currency or payment intent is rejected.
- Refund approval uses an atomic compare-and-set.
- Partial/full refund amount, ID and currency are reconciled.

### Payout — P0/P1

- One booking cannot be included in two payouts.
- Concurrent payout requests produce one active payout.
- Debt settlement and payout creation recover from partial failure.
- Invalid payout transitions are rejected and sensitive details are masked.

### KYC and uploads — P0/P1

- Missing, invalid, oversized, fake-MIME and corrupt files are rejected.
- Provider failures cannot create false approval.
- Internal verification key is mandatory outside local development.
- Temporary files are cleaned after failure.
- KYC documents are absent from ordinary profile/dashboard responses.
- Admin KYC access requires role and gate.

### Authentication and sessions — P1

- Unknown email and wrong password have the same safe external response.
- Refresh rotation, replay rejection, logout and blocked/deleted account behavior are tested.
- Cookie/CSRF behavior is tested for cross-site state-changing requests.

## Synthetic fixture set

`guestA`, `guestB`, `hostA`, `hostB`, `adminA`, `propertyA`, `propertyB`, `bookingA`, `bookingB`, `paymentEventA`, `kycClean`, `kycInvalid`, `uploadOversized` and `uploadFakeMime`.

## Acceptance rule

Lint, build or a successful HTTP status alone cannot prove authorization, payment, booking, KYC or deployment correctness. Every critical test must assert database state, actor ownership, repeat-request behavior and security side effects where relevant.

