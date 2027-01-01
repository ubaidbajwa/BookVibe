# BookVibe Testing Strategy

## Rule

Every feature is complete only when its behavior is tested and the command result is recorded in `docs/status.md`. Tests use synthetic users, properties, bookings, images and payment events. No real Stripe charge, KYC document or user record is used in automated tests.

## Test layers

### Unit tests

Cover price calculation, date overlap, cancellation/refund calculation, trust scoring, token helpers, validation, notification preference logic and provider adapters.

### Integration tests

Use a test database and fake external providers. Cover authentication, refresh rotation, property ownership, booking creation, Redis lock behavior, webhook processing, refund transitions, payout calculations, complaint access and KYC failure paths.

### End-to-end tests

Use Playwright or an equivalent browser runner for:

1. Guest signup/login and property search.
2. Booking with test Stripe checkout result.
3. Cash-on-arrival booking and host confirmation.
4. Host property creation and availability.
5. Guest cancellation and refund request.
6. Admin KYC, complaint, refund and payout workflows.
7. Session expiry and protected-route behavior.

### Security tests

- Wrong user accesses another booking, complaint, file, notification or payout.
- Wrong role calls host/admin endpoint.
- Client changes price, role, payment status, quantity or refund amount.
- Duplicate booking/payment/webhook/refund request.
- Malicious upload and oversized upload.
- Brute-force login and OTP limits.
- Expired, rotated and revoked refresh tokens.

### Release tests

- Frontend lint and production build.
- Backend syntax and automated tests.
- Python compile and service tests.
- Docker build and image scan.
- Staging smoke test for health, login, search and test booking.
- Backup restore verification.
- Rollback verification.

## Current verification baseline

- Backend test suite: 46 tests discovered; 44 passed, 0 failed and 2 guarded MongoDB/Redis integration tests skipped because isolated integration variables were not configured.
- Frontend lint: passes with 10 pre-existing React hook dependency warnings.
- Frontend production build: passes; the large liveness bundle warning remains.
- Backend JavaScript syntax checks: pass.
- Python verification-service compilation: pass; Python unit/API test runner is still pending.
- Hosted GitHub CI: backend, frontend and Python verification jobs passed on the merged hardening PR.
- Docker build and image scanning: not yet verified because a local Docker daemon was unavailable.

## Evidence format

Every status entry must name the command, date, result, warnings and unresolved risk. A green build does not prove payment, KYC or authorization correctness unless the relevant test ran.

# Stripe reliability test matrix

- Shared payment transition tests cover pending-to-paid, duplicate success, failed/refunded resurrection prevention and payment-intent mismatch.
- Synthetic provider-object tests cover checkout session identity, booking metadata, amount and PKR currency validation.
- Refund tests cover matching intent/amount/currency/refunded flag, terminal approval and existing fake-provider reconciliation outcomes.
- Backend command: `npm test` — 62 tests discovered, 60 passed, 0 failed and 2 guarded MongoDB/Redis integration tests skipped because isolated variables are absent.
- HTTP fake webhook tests cover valid signature, invalid signature, duplicate delivery, ledger write and retry after a synthetic ledger outage.
- No live Stripe charge, Stripe CLI delivery or production credential was used; staging/provider verification remains pending.
