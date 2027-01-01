# BookVibe Security Plan

## Security objective

Protect accounts, payment state, property ownership, KYC/CNIC data and platform money from unauthorized access, spoofed requests, accidental disclosure and inconsistent state.

The review baseline is OWASP Top 10 2025, with special attention to broken access control, security misconfiguration, software supply-chain failures, cryptographic failures, authentication failures, logging failures and exceptional conditions.

## Current controls

- JWT access and refresh token flow with hashed refresh token storage.
- HttpOnly cookie support, Helmet, CORS allowlist and rate limits.
- Role middleware for guest, host and admin routes.
- Admin gate in addition to admin role.
- Server-side price calculation and property ownership checks in important flows.
- Stripe signature verification and processed webhook event idempotency.
- Redis-backed booking lock that fails closed when Redis is missing/unavailable; Stripe calls run outside the reservation critical section.
- `ADMIN_PIN` validation that refuses startup and admin verification when the configured PIN is missing or weak.
- New KYC uploads use authenticated Cloudinary storage; regular profiles and broad complaint responses exclude KYC documents.
- The free pilot defaults to OCR plus manual review. Biometric routes fail closed unless the backend explicitly runs with `KYC_MODE=biometric`; the frontend mode is only a UI hint and is never trusted for authorization.
- Verification-service internal shared key.
- Environment examples and ignored real environment files.

## Launch-critical controls

### Identity and sessions

- Add stronger admin MFA instead of relying only on a PIN gate.
- Add per-device sessions, session revocation and logout-all-devices.
- Verify refresh-token rotation and replay rejection with tests.
- Use generic login errors and consistent password-reset expiry/one-time use.

### Authorization

- Test every resource endpoint with another guest, host and admin.
- Check ownership server-side for properties, bookings, complaints, reviews, payouts, files and notifications.
- Treat the frontend admin path as navigation only; backend authorization is the real control.

### Input and uploads

- Add schema validation for every body, query and route parameter.
- Validate upload size, MIME type and magic bytes.
- Re-encode images, use random names and private storage for KYC files. New KYC uploads are private; legacy assets still need migration/re-upload.
- Use signed, short-lived URLs for private documents; the admin KYC queue currently issues five-minute review URLs.
- Redact sensitive fields from logs and error responses.

### Payments and business integrity

- Use idempotency keys for booking creation, payment creation, refunds and payout actions.
- Make payment/refund/payout transitions explicit and terminal states immutable.
- Reconcile Stripe events against the internal ledger.
- Never trust `paid=true`, client totals, client roles or client commission values.

### Privacy and operations

- Define KYC retention, deletion and manual-review access rules.
- Separate public property media from private identity documents.
- Add audit logs with actor, action, target, timestamp, request ID and result.
- Prepare incident response, secret rotation and backup-access procedures.

## Security verification checklist

- [ ] No real secrets in source or Git history.
- [x] Dependency audit enabled in CI; current backend and frontend audits report zero vulnerabilities after the approved upgrades.
- [ ] Secret scanning and push protection enabled on GitHub.
- [ ] Authentication, IDOR and role tests exist.
- [ ] Upload abuse tests exist.
- [ ] Fake payment and duplicate webhook tests exist.
- [ ] Security headers and CSP reviewed in staging.
- [ ] Logs redact credentials and KYC values.
- [ ] Backup restore and account deletion procedures tested.

# Stripe payment and webhook controls

- Verify the raw Stripe signature before any mutation.
- Do not trust client payment status, amount or session identifiers.
- Match stored checkout session/payment intent identity, booking metadata, server-calculated PKR amount and currency before marking paid.
- Reject late success events for failed or refunded bookings; duplicate success is a no-op.
- Validate refund payment intent, expected amount, PKR currency and full-refund flag before approval.
- Use provider idempotency keys for checkout/refund retries and keep raw provider payloads out of audit metadata.
- Treat live Stripe delivery, crash recovery leases and staging reconciliation as launch-gated evidence.
- The remaining GitHub dependency alert was identified as `python-dotenv<1.2.2` symlink-following file overwrite (CVE-2026-28684 / GHSA-mf9w-mj56-hr94); the requirement is now pinned to patched `1.2.2`. GitHub alert closure still requires the pushed dependency update and Dependabot rescan.

