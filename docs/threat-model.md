# BookVibe Slice 0 Threat Model

Status: `verified` as a static threat register; exploit tests and deployed-provider checks are pending.

## Assets and trust boundaries

Assets include accounts, sessions, admin gate tokens, CNIC/selfie/OCR data, booking and payment records, host payment information, uploads, provider credentials, notifications and complaints.

Trust boundaries are Browser -> frontend hosting -> Express API -> MongoDB/Redis/providers, Express API -> internal FastAPI verification service, FastAPI -> OCR/face providers, and GitHub -> CI/security tooling.

## Prioritized risks

| ID | Risk | Severity | Required proof/fix |
|---|---|---:|---|
| SEC-01 | CNIC/selfie `secure_url` may be publicly retrievable | P0 | Private storage, signed short-lived access, no public DTO exposure |
| SEC-02 | Access token stored in `localStorage` | P0/P1 | Secure cookie strategy, CSRF decision, XSS/session tests |
| SEC-03 | Upload MIME/magic-byte/content validation incomplete | P0 | Allowlists, re-encoding, size/count limits and cleanup tests |
| SEC-04 | Public KYC routes can trigger expensive provider work | P0/P1 | Challenge-bound flow, quotas and abuse tests |
| SEC-05 | Missing `ADMIN_PIN` falls back to `000000` | P0 | Fail-fast startup and configuration test |
| SEC-06 | Redis failure can permit concurrent double booking | P0 | Fail-closed or atomic reservation strategy and parallel test |
| SEC-07 | Refund/payout transitions are not atomic | P0/P1 | Compare-and-set/transactions, idempotency and reconciliation tests |
| SEC-08 | Sensitive KYC fields returned in broad DTOs | P1 | Allowlisted DTOs, masking, pagination and audit logging |
| SEC-09 | Explicit CSRF strategy is missing for cookie writes | P1 | CSRF design and cross-site negative tests |
| SEC-10 | Frontend CSP and deployed security headers not proven | P1 | Deliberate headers and staging verification |
| SEC-11 | Process-local rate limits reset across instances | P1 | Redis-backed limits for sensitive paths |
| SEC-12 | Internal/provider error details may leak | P1 | Redacted logs and stable safe error codes |
| SEC-13 | No automated IDOR, concurrency, payment or upload tests | P0 | Test foundation and CI evidence |

The system must not be called commercially security-approved while SEC-01, SEC-03, SEC-05, SEC-06 and SEC-13 remain open or unverified. Stripe remains test mode until reconciliation and payout controls have evidence.

