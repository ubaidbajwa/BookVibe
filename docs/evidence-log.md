# BookVibe Evidence Log

This file records proof for Slice 0 and later implementation tasks. It is not a substitute for tests or runtime verification.

## Status vocabulary

- `not started`
- `in progress`
- `blocked`
- `implemented locally`
- `verified`
- `accepted`
- `deferred`

Only the lead coordinator may move a record from `verified` to `accepted`.

## Evidence record template

Copy this section for every bounded task.

```md
### Task ID: <id>

- Task title:
- Owner role:
- Activated agents:
- Scope:
- Acceptance criteria:
- Dependencies:
- Files inspected:
- Files changed:
- Commands run:
- External/UI checks:
- Synthetic test data:
- Result: `not started` / `in progress` / `blocked` / `implemented locally` / `verified` / `accepted` / `deferred`
- Test count and outcome:
- Warnings:
- Security impact:
- Performance impact:
- Evidence links or artifact paths:
- What was not verified:
- Remaining risks:
- Follow-up task IDs:
- Coordinator decision: `accepted` / `rejected` / `needs rework`
- Date and commit:
```

## Slice 0 records

### Task ID: S0-ARCH

- Task title: Architecture and implementation-surface audit
- Owner role: Architecture audit
- Result: `verified` as a read-only static audit; coordinator acceptance pending consolidation
- Evidence: architecture audit reports from the active architecture subagent; `docs/technical.md`; `docs/project.md`
- Key finding: React SPA, Express API, FastAPI verification service, MongoDB/Redis and external providers are present; automated tests and CI are not complete.
- What was not verified: live API behavior, provider calls, authenticated IDOR behavior, concurrency behavior and deployment health.

### Task ID: S0-SEC

- Task title: Security and privacy audit
- Owner role: Security/privacy audit
- Result: `verified` as a read-only static audit; coordinator acceptance pending remediation planning
- Evidence: security audit report and referenced source locations
- Key findings: KYC URLs may be public, access token is stored in `localStorage`, upload validation is incomplete, KYC processing endpoints are expensive/public, sensitive response projections are broad and rate limiting is process-local.
- What was not verified: live Cloudinary delivery mode, browser exploitability, current CVE state and deployed headers.

### Task ID: S0-BACKEND

- Task title: Endpoint authorization and financial state audit
- Owner role: Backend/business-integrity audit
- Result: `verified` as a read-only static audit; coordinator acceptance pending test execution and product decisions
- Evidence: `docs/authorization-matrix.md`, `docs/state-transitions.md`, `docs/test-matrix.md` and backend audit report
- Key findings: Redis-down booking path can race; missing `ADMIN_PIN` falls back to `000000`; refund/payout transitions are not atomic; request schemas and error contracts are incomplete.
- What was not verified: live endpoint behavior, concurrent database behavior, provider responses and deployment configuration.

### Task ID: S0-KYC

- Task title: Pilot KYC behavior decision
- Owner role: Coordinator with backend and security input
- Result: `blocked` pending product decision
- Conflict: approved pilot says CNIC OCR plus manual admin review; current implementation still contains face-match and liveness paths.

### Task ID: P0-SEC-BIZ-001

- Task title: Admin PIN, booking concurrency and KYC privacy remediation
- Owner role: Lead coordinator with backend/security review
- Activated agents: Backend, security and QA review roles
- Scope: Fail closed without a secure `ADMIN_PIN`; serialize the booking availability decision with Redis; stop returning public KYC image URLs; use short-lived signed URLs only for the dedicated admin KYC queue.
- Files changed: `backend/index.js`, `backend/.env.example`, `backend/controllers/Admin.controller.js`, `backend/controllers/Admin.kyc.controller.js`, `backend/controllers/Booking.controller.js`, `backend/controllers/User.controller.js`, `backend/controllers/Verification.controller.js`, `backend/models/UserAndHostModel.js`, `backend/services/booking.service.js`, `backend/utils/bookingLock.js`, `backend/utils/privateMedia.js`.
- Commands run: `node --check` on all changed backend JavaScript files; `git diff --check`; `rg` static leak/config audit.
- Result: `implemented locally`
- Test count and outcome: 10 JavaScript syntax checks passed; diff whitespace check passed. Backend automated test command remains a placeholder and was not used as evidence.
- Security impact: New KYC uploads use Cloudinary authenticated storage; user profile and complaint responses exclude KYC document fields; admin review receives URLs expiring in 5 minutes; missing/unavailable Redis now returns 503 instead of allowing an unsafe booking race; missing/weak admin PIN prevents startup and admin verification.
- Performance impact: Booking lock now covers only the reservation decision and database insert; Stripe is called after lock release. Redis adds a bounded 500 ms retry on lock contention.
- What was not verified: Live Cloudinary delivery permissions, real concurrent booking behavior against MongoDB/Redis, historical KYC assets already uploaded with public delivery URLs, and deployment environment values.
- Remaining risks: Existing public KYC assets need a migration or forced re-upload; no automated concurrency/security regression suite exists yet; authenticated Cloudinary deletion needs a provider-level cleanup check.
- Follow-up task IDs: `P0-SEC-BIZ-002` (legacy KYC migration and upload validation), `P0-TEST-001` (booking/KYC/admin regression tests).
- Coordinator decision: `needs rework` until runtime tests and legacy-asset remediation are completed.

### Task ID: P0-TEST-001

- Task title: P0 security and business-integrity regression tests
- Owner role: Test engineer with backend/security review
- Scope: Admin PIN policy, booking lock fail-closed behavior/contention/release, and private KYC media metadata/signed URL behavior.
- Files changed: `backend/utils/adminPin.js`, `backend/utils/bookingLock.js`, `backend/index.js`, `backend/controllers/Admin.controller.js`, `backend/package.json`, `backend/test/p0-security.test.js`.
- Commands run: `npm test` from `backend`; `node --check` for changed backend JavaScript files; `git diff --check`.
- Result: `verified` for unit-level behavior
- Test count and outcome: 6 tests passed, 0 failed, including a parallel same-property contention test.
- Synthetic test data: fake Redis client and synthetic `kyc/test-image` public ID; no real credentials or user records used.
- Security impact: The admin PIN rule is centralized and test-covered; lock failure and contention status codes are test-covered; KYC storage helper is guarded against reintroducing raw `url` fields.
- What was not verified: Real Redis/MongoDB concurrent booking requests, Express HTTP response integration, live Cloudinary permissions, historical KYC assets, and deployment environment configuration.
- Remaining risks: The backend still needs integration tests with isolated MongoDB/Redis fixtures and legacy KYC migration verification.
- Follow-up task IDs: `P0-TEST-003` (MongoDB/Redis booking integration), `P0-SEC-BIZ-002` (legacy KYC migration/upload hardening).
- Coordinator decision: `accepted` for the implemented unit-test slice; integration coverage remains open.

### Task ID: P0-TEST-003

- Task title: External Redis booking-lock integration test
- Owner role: Test engineer with backend review
- Scope: Opt-in real Redis test for two parallel same-property lock attempts.
- Files changed: `backend/test/p0-integration.test.js`, `backend/package.json`.
- Commands run: `npm test` from `backend`.
- Result: `implemented locally`
- Test count and outcome: 6 unit tests passed; 1 real-Redis integration test was safely skipped because `P0_INTEGRATION=1` and `REDIS_URL` were not configured.
- Safety: The integration test uses a random lock key and deletes it in `finally`; it does not create MongoDB bookings or modify application records.
- What was not verified: Real Redis execution in this environment, MongoDB booking creation, concurrent HTTP requests, and provider calls.
- Remaining risks: A staging/test MongoDB fixture and configured Redis are still required for end-to-end booking concurrency proof.
- Follow-up task IDs: `P0-TEST-004` (staging MongoDB/Redis booking fixture and HTTP concurrency test).
- Coordinator decision: `accepted` as an opt-in integration harness; runtime execution remains pending environment setup.

### Task ID: P0-TEST-004

- Task title: Isolated MongoDB/Redis booking concurrency harness
- Owner role: Test engineer with backend/business-integrity review
- Scope: Opt-in actual `BookingService.createBooking()` test with two parallel arrival-booking requests, isolated fixture IDs, and cleanup of only the booking documents created by the test.
- Files changed: `backend/test/p0-booking-mongo.integration.test.js`, `backend/package.json`.
- Commands run: `npm test` from `backend`; `node --check` for the integration test; `git diff --check`.
- Result: `implemented locally`
- Test count and outcome: 6 unit tests passed; real Redis and MongoDB booking test was safely skipped because isolated integration variables were not configured.
- Safety controls: Requires `P0_INTEGRATION=1`, `P0_TEST_ALLOW_DB_MUTATION=1`, `MONGO_URL` and `REDIS_URL`. Creates synthetic host/guest/property fixtures with unique tags, uses a date 400 days in the future, and removes only created bookings and fixtures in `finally`.
- What was not verified: Actual MongoDB/Redis execution, HTTP-level concurrency, live provider calls and deployment configuration.
- Remaining risks: The harness must run against a dedicated test database/property/user before booking concurrency can be accepted.
- Follow-up task IDs: `P0-TEST-005` (execute in isolated staging and capture evidence).
- Coordinator decision: `accepted` as a guarded integration harness; runtime execution remains pending.

### Task ID: P0-TEST-005

- Task title: Execute isolated MongoDB/Redis booking integration test
- Result: `blocked`
- Readiness check: `P0_INTEGRATION`, `P0_TEST_ALLOW_DB_MUTATION`, `MONGO_URL` and `REDIS_URL` are required; fixture IDs are no longer required because the harness creates synthetic fixtures itself.
- Safety decision: No external connection or database mutation was attempted; no credential values were read or exposed.
- Required next action: Configure an isolated test MongoDB/Redis environment and dedicated fixture IDs, then run `npm test` from `backend`.
- Latest verification: `node --test test/p0-integration.test.js test/p0-booking-mongo.integration.test.js` reported 2 tests, 0 passed, 0 failed and 2 skipped; both skips were caused by the guarded environment checks. No external connection was attempted.
- Self-seeding verification: `node --check test/p0-booking-mongo.integration.test.js` passed; full backend `npm test` reported 62 tests, 60 passed, 0 failed and 2 guarded integration tests skipped. The real MongoDB/Redis path remains unexecuted until isolated URLs are configured.

### Task ID: P0-SEC-BIZ-002

- Task title: KYC upload validation hardening
- Owner role: Security and backend engineering
- Scope: Validate KYC image MIME type, file signature and 10 MB size limit before Cloudinary upload; apply to registration, temporary verification and resubmission flows.
- Files changed: `backend/utils/validateImageUpload.js`, `backend/controllers/User.controller.js`, `backend/controllers/Verification.controller.js`, `backend/test/p0-upload-validation.test.js`, `backend/package.json`.
- Commands run: `npm test` from `backend`; `node --check` on changed files; `git diff --check`.
- Result: `verified` for unit-level behavior
- Test count and outcome: 9 tests passed, 0 failed; 2 external integration tests skipped because the environment is not configured.
- Synthetic test data: Synthetic JPEG signature, renamed text file, unsupported PDF MIME and oversized metadata; no real identity documents used.
- Security impact: Renamed text files and unsupported/oversized uploads are rejected before provider upload. Validation errors return `400` from registration instead of becoming generic server errors.
- What was not verified: Provider-side transformation/re-encoding, live multipart limits, historical assets and end-to-end upload behavior in deployed infrastructure.
- Remaining risks: Legacy public KYC assets still need migration/re-upload; image re-encoding and deeper content scanning remain future hardening tasks.
- Follow-up task IDs: `P0-SEC-BIZ-003` (legacy KYC migration and authenticated deletion), `P0-TEST-006` (HTTP upload abuse tests).
- Coordinator decision: `accepted` for the local validation slice.

### Task ID: P0-SEC-BIZ-003

- Task title: KYC image deletion by Cloudinary storage type
- Result: `verified` locally, provider verification pending
- Scope: Use `authenticated` deletion for new identity images and `upload` deletion for legacy metadata; invalidate delivery caches; stop account deletion if KYC cleanup is unconfirmed; delete previous resubmission images after the new record is saved.
- Files changed: `backend/utils/privateMedia.js`, `backend/controllers/User.controller.js`, `backend/controllers/Admin.controller.js`, `backend/controllers/Verification.controller.js`, `backend/test/p0-security.test.js`.
- Evidence: `npm test` passed 11 tests, with 2 external integration tests skipped; changed JavaScript syntax and `git diff --check` passed.
- Remaining risks: Existing public assets still require a controlled migration or re-upload and live Cloudinary deletion verification. Failed best-effort cleanup on resubmission is logged for follow-up.

### Task ID: P0-TEST-006

- Task title: KYC upload HTTP abuse regression
- Result: `verified` locally
- Scope: Reject a disguised identity file through an actual multipart Express request; require MIME and signature agreement; compare claimed upload size with the actual temporary file size.
- Files changed: `backend/utils/validateImageUpload.js`, `backend/test/p0-upload-validation.test.js`.
- Evidence: `npm test` passed 13 tests, 0 failed, with 2 external integration tests skipped. The HTTP test returned `400` and confirmed no processing occurred.
- Limit: The HTTP harness exercises the shared validator and upload middleware; it does not invoke the full registration or verification controller or Cloudinary.

### Task ID: P1-REQ-001

- Task title: Booking request validation and error contract slice
- Result: `verified` locally
- Scope: Validate booking and availability IDs, date order, payment method, add-on quantity and meal IDs before database access; discard client supplied price and stay type.
- Files changed: `backend/utils/bookingRequest.js`, `backend/controllers/Booking.controller.js`, `backend/test/booking-request.test.js`, `backend/package.json`.
- Evidence: `npm test` passed 16 tests, 0 failed, with 2 external integration tests skipped. Syntax and diff checks passed.
- Limit: Consistent error contracts remain incomplete across other API endpoints; live booking integration remains pending.

### Task ID: P1-REFUND-001

- Task title: Atomic guest refund request transition
- Result: `verified` locally
- Scope: Replace read-then-save `none -> requested` with a conditional update requiring the booking, owner, paid status and `none` refund status. A losing concurrent request returns `409`.
- Files changed: `backend/utils/refundTransitions.js`, `backend/controllers/Booking.controller.js`, `backend/test/refund-transitions.test.js`, `backend/package.json`.
- Evidence: `npm test` passed 18 tests, 0 failed, with 2 external integration tests skipped; syntax and diff checks passed.
- Limit: Unit concurrency uses a synthetic model. MongoDB execution and host/admin refund approval atomicity remain pending.

### Task ID: P1-REFUND-002

- Task title: Atomic host/admin refund review transitions
- Result: `verified` locally
- Scope: Claim `requested -> processing` or `requested -> rejected` with conditional updates in both review paths; finalize only `processing -> approved`. Stripe errors leave state in `processing` for investigation.
- Files changed: `backend/utils/refundTransitions.js`, `backend/controllers/Booking.controller.js`, `backend/test/refund-transitions.test.js`.
- Evidence: `npm test` passed 20 tests, 0 failed, with 2 external integration tests skipped; syntax and diff checks passed.
- Limit: Concurrency tests use a synthetic model; real MongoDB/Stripe behavior and reconciliation are still pending.

### Task ID: P1-REFUND-003

- Task title: Refund tracking prerequisite
- Result: `verified` locally
- Scope: Host/admin provider responses persist refund ID, status, minor-unit amount, currency and check timestamp. Payment intent, amount and PKR currency must match; only succeeded responses finalize approval. Other statuses remain processing.
- Files: `backend/utils/refundTracking.js`, `backend/models/BookingModel.js`, `backend/controllers/Booking.controller.js`, `backend/test/refund-transitions.test.js`.
- Evidence: Targeted refund suite passed 5 tests; controller/model syntax and diff checks passed.
- Limit: No Stripe calls or real database checks performed. Historical missing-ID records, provider timeout before receiving an ID, and admin reconciliation endpoint remain open.

### Task ID: P1-REFUND-004

- Task title: Admin stored-ID refund reconciliation endpoint
- Result: `verified` locally
- Route: POST `/booking/admin/refund/:id/reconcile`, guarded by authentication, admin role and admin gate.
- Behavior: Retrieve existing Stripe refund; verify ID, payment intent, amount and PKR currency; conditionally update the same processing record; record reviewing admin and timestamp. Only succeeded outcomes approve. Missing IDs and concurrent changes return 409; lookup failure returns 502. Never creates a refund.
- Evidence: `node --test test/refund-transitions.test.js`: 9 passed, 0 failed. Controller/router/model syntax and diff checks passed.
- Limits: Tests invoke the handler with synthetic model/provider implementations. Live MongoDB/Stripe and HTTP authorization integration were not exercised. Missing-ID recovery and admin UI are still pending.

### Task ID: P1-REFUND-005

- Task title: Admin refund reconciliation UI integration
- Result: `verified` locally
- Files changed: `frontend/src/pages/admin/AdminRefunds.jsx`.
- Behavior: Processing refunds show provider status and stored refund ID. The action calls `POST /booking/admin/refund/:id/reconcile`, shows loading state, refreshes the list after success, and surfaces API errors. Missing refund IDs disable the action with an explanatory tooltip.
- Evidence: `npm run lint` completed with 0 errors and 10 pre-existing hook warnings; `npm run build` completed successfully with the existing large chunk warning.
- Limit: No browser session or live admin API was available; backend route authorization and Stripe provider behavior remain covered by backend tests/documentation.

### Task ID: P1-BKG-001

- Task title: Booking idempotency key integration
- Result: `verified` locally
- Files changed: `backend/utils/idempotency.js`, `backend/models/BookingModel.js`, `backend/controllers/Booking.controller.js`, `backend/services/booking.service.js`, `frontend/src/pages/ConfirmBooking.jsx`, `backend/test/idempotency.test.js`.
- Behavior: Booking creation requires a 16–128 character `Idempotency-Key`; the key is stored with the authenticated user and indexed as a unique user/key pair. A retry returns the existing booking and saved Stripe checkout session when present.
- Evidence: Backend suite passed 27 tests, 0 failed, with 2 external integration tests skipped. Frontend lint passed with 0 errors and 10 existing warnings; frontend production build passed with the existing large chunk warning. Diff check passed.
- Limit: MongoDB unique-index migration and live Stripe retry behavior need isolated staging verification.

### Task ID: P1-FIN-001

- Task title: Append-only financial ledger foundation
- Result: `verified` locally
- Files changed: `backend/models/FinancialLedgerModel.js`, `backend/utils/financialLedger.js`, `backend/services/payment.service.js`, `backend/test/financial-ledger.test.js`.
- Behavior: Cash commission debt and payout creation write unique event-key ledger entries. Duplicate event keys return the original entry instead of creating a second record. Entries are immutable by schema and indexed by host/booking.
- Evidence: Backend suite passed 29 tests, 0 failed, with 2 external integration tests skipped; syntax and diff checks passed.
- Limit: Existing balance and payout mutations are not yet wrapped in a MongoDB transaction, and no ledger repair/reconciliation job exists. Staging consistency verification remains open.

### Task ID: P1-FIN-002

- Task title: Atomic cash payment and commission debt transaction
- Result: `implemented locally`
- Behavior: Cash confirmation now performs booking paid state, host debt increment, debt flag and append-only commission ledger insert inside one Mongoose transaction. Duplicate confirmation remains idempotent; debt limit errors preserve explicit status and fields.
- Files changed: `backend/services/payment.service.js`, `backend/controllers/Booking.controller.js`.
- Evidence: Backend suite passed 29 tests, 0 failed, with 2 external integration tests skipped; service/controller/model syntax and diff checks passed.
- Limit: No replica-set MongoDB environment was available, so transaction commit/rollback and concurrent cash confirmations remain pending staging verification. Payout creation still needs transaction wrapping.

### Task ID: P1-FIN-003

- Task title: Atomic payout and debt settlement transaction
- Result: `implemented locally`
- Behavior: Payout creation now rechecks claimed payout bookings inside a transaction, creates the payout, zeroes the exact host debt value and writes the payout ledger entry before commit.
- Files changed: `backend/services/payment.service.js`.
- Evidence: Backend suite passed 29 tests, 0 failed, with 2 external integration tests skipped; syntax and diff checks passed.
- Limit: MongoDB replica-set transaction execution and concurrent payout requests remain pending staging verification. External bank transfer processing is outside this transaction.

### Task ID: P1-OPS-001

- Task title: Retryable lifecycle jobs and failure visibility
- Result: `verified` locally
- Behavior: Check-in and checkout cron jobs retry three times with exponential backoff; final failures are written to `JobFailure` records and logged. The retry helper returns an explicit result and does not hide the original error.
- Files changed: `backend/utils/retryableJob.js`, `backend/models/JobFailureModel.js`, `backend/utils/cron.js`, `backend/test/retryable-job.test.js`.
- Evidence: Backend suite passed 31 tests, 0 failed, with 2 external integration tests skipped; cron/helper/model syntax and diff checks passed.
- Limit: Scheduler behavior and MongoDB failure persistence need staging observation. Email digest remains outside this retry wrapper because retrying after a send timeout can duplicate email.

### Task ID: P1-AUDIT-001

- Task title: Audit-event foundation and critical action coverage
- Owner role: Backend/business-integrity engineer with security and QA review
- Scope: Add an immutable, redacted and idempotent audit-event trail for selected KYC, cash-payment, refund and payout actions.
- Files changed: `backend/models/AuditEventModel.js`, `backend/utils/auditEvent.js`, `backend/controllers/Admin.kyc.controller.js`, `backend/controllers/Booking.controller.js`, `backend/controllers/HostPayment.controller.js`, `backend/test/audit-event.test.js`, `backend/package.json`.
- Behavior: Events store actor, role, action, target, request context, result and allowlisted metadata. Duplicate event keys return the existing event. Sensitive metadata such as raw CNIC values, tokens and provider payloads is excluded.
- Evidence: `npm test` passed 34 tests with 0 failures and 2 external MongoDB/Redis tests skipped; audit-specific tests passed 3/3. Node syntax checks and `git diff --check` are required before acceptance.
- Security impact: Adds searchable history for selected high-risk actions without copying protected identity/payment data into the event metadata.
- Limit: Coverage is partial. Stripe webhook outcomes, admin user/property actions, authorization denials, account security events, authorized query API, retention and runtime database failure policy remain open. Audit writes currently occur after the business mutation and need transaction/durable retry verification.
- Result: `partial — transition boundary verified locally`
- Coordinator decision: `needs follow-up`.

### Task ID: P1-SEC-002

- Task title: Payment response masking, payout compare-and-set and audit query access
- Result: `verified` locally
- Files changed: `backend/utils/paymentInfoView.js`, `backend/controllers/HostPayment.controller.js`, `backend/controllers/Admin.audit.controller.js`, `backend/routers/admin.routes.js`, `backend/models/AuditEventModel.js`, `backend/utils/auditEvent.js`, focused tests and CI workflow.
- Behavior: Payment account/wallet identifiers are masked in API DTOs; payout status updates use an expected-status compare-and-set; transaction references are format-validated and masked in notifications/audit metadata; audit events have a restricted paginated admin-gated query route and mutation middleware.
- Evidence: Backend suite passed 44 tests, 0 failed, with 2 real MongoDB/Redis tests skipped. Backend syntax checks and `git diff --check` passed.
- Limit: Live MongoDB atomicity, audit collection database permissions, provider behavior, CI hosted execution and Docker scanning remain pending.

### Task ID: P1-SEC-003

- Task title: Dependency security upgrades and CI test environment hardening
- Result: `verified locally`
- Files changed: `backend/package.json`, `backend/package-lock.json`, `frontend/package-lock.json`, `.github/workflows/ci.yml`.
- Behavior: Backend Mongoose and Nodemailer were upgraded to supported security-fixed major versions; compatible transitive fixes were applied. CI now supplies synthetic-only auth, Stripe and Cloudinary variables required for import-safe tests.
- Evidence: Backend tests passed 44/46 with 2 external integration tests skipped; frontend lint/build passed; Python compile passed; backend and frontend `npm audit --audit-level=high` each reported `0 vulnerabilities` using network-enabled verification.
- Limit: Hosted CI rerun after this update and real MongoDB/Redis/provider staging verification remain pending. Amplify nested peer warnings require follow-up after CI, but lint/build are green locally.

### Task ID: DOC-OPS-001

- Task title: CI, branch and deployment documentation reconciliation
- Result: `verified`
- Scope: Synchronize status, testing, DevOps, production-plan and roadmap documents with observed repository, hosted CI and GitHub merge evidence.
- Evidence: GitHub main merge commit `ae7553d`; local hardening branch commit `a2c2e9e`; hosted CI reported 3 successful jobs; local backend tests reported 44 passed, 0 failed and 2 guarded integration tests skipped; frontend lint/build and Python compile passed; Docker build/scanning remains unverified because the local Docker daemon was unavailable.
- Decision: Next implementation slice is `SEC-KYC-PILOT-001`; next DevOps slice is `DEVOPS-DOCKER-001` after Docker becomes available.
- Remaining risks: Isolated MongoDB/Redis/provider verification, Python/frontend tests, Docker scanning, KYC pilot enforcement and staging smoke evidence remain open.

### Task ID: SEC-KYC-PILOT-001

- Task title: Enforce OCR + manual-review KYC pilot boundary
- Result: `verified locally`
- Files changed: `backend/utils/kycMode.js`, verification routes/controllers, user registration flow, admin KYC DTO, frontend signup mode/configuration and KYC documentation.
- Behavior: `ocr_manual` is the safe default. Biometric public/authenticated routes return a non-success disabled response, registration and resubmission skip face/liveness provider calls and remain pending for manual review, and admin queue responses omit biometric scores in pilot mode. Frontend uses a normal selfie upload and does not render liveness/face-match controls in pilot mode.
- Evidence: backend syntax checks passed; backend suite reported 49 tests, 47 passed, 0 failed and 2 guarded integration tests skipped; KYC mode tests cover safe default, explicit biometric mode and invalid-mode fail-closed behavior; frontend lint passed with 0 errors and 10 existing warnings; frontend build passed.
- Limit: Live multipart/admin authorization/provider behavior and staging verification remain pending. `KYC_MODE=biometric` is not approved for the free pilot.

### Task ID: P1-STRIPE-001

- Task title: Guard Stripe payment/refund transitions and webhook recovery
- Result: `partial — transition boundary verified locally`
- Files changed: `backend/utils/paymentTransitions.js`, `backend/controllers/StripeWebhook.controller.js`, `backend/test/payment-transitions.test.js`, `backend/package.json`, task/status documentation.
- Behavior: Payment success only moves `pending -> paid` with matching intent validation; stale failure events cannot overwrite paid/refunded bookings; refund webhooks require matching payment intent, expected amount, PKR currency and `refunded=true`; confirmed refunds move to terminal `approved` plus `paymentStatus=refunded`.
- Evidence: Backend suite reported 54 tests, 52 passed, 0 failed and 2 guarded MongoDB/Redis integration tests skipped. New transition tests cover idempotent success, intent mismatch, stale failure, refund payload validation and terminal refund handling. Existing reconciliation tests cover fake-provider success, mismatch, provider failure and concurrent state changes. Node syntax check passed.
- Limit: Full Stripe HTTP handler fake tests, event lease/crash recovery, payment/refund ledger entries, real Stripe delivery/signature verification and isolated MongoDB/Redis runtime tests remain pending; payout-provider integration is not part of this slice.

### Task ID: P1-STRIPE-002

- Task title: Add Stripe webhook lease and crash recovery
- Result: `verified locally`
- Files changed: `backend/models/ProcessedWebhookEvent.js`, `backend/utils/webhookEventState.js`, `backend/controllers/StripeWebhook.controller.js`, `backend/test/webhook-event-state.test.js`, `backend/package.json` and roadmap documentation.
- Behavior: Webhook events now move through `processing`, `processed` and `failed` states. A five-minute processing lease allows stale-event reclaim after a process crash; failed events retain bounded error codes and retry after a one-minute backoff; processed events remain terminal. Concurrent active deliveries remain no-op duplicates.
- Evidence: Backend suite reported 59 tests, 57 passed, 0 failed and 2 guarded MongoDB/Redis integration tests skipped. Four synthetic event-state tests cover active duplicate, stale reclaim, failed retry backoff and terminal processed behavior. Node syntax checks and `git diff --check` passed.
- Limit: Full HTTP-level fake Stripe webhook tests, payment/refund ledger entries, live Stripe delivery and staging runtime verification remain open for `P1-STRIPE-003`.

### Task ID: P1-STRIPE-003

- Task title: Complete fake Stripe webhook tests and payment/refund ledger entries
- Result: `verified locally`
- Files changed: `backend/controllers/StripeWebhook.controller.js`, `backend/models/FinancialLedgerModel.js`, `backend/test/stripe-webhook-http.test.js`, `backend/package.json`, `python-verification-service/requirements.txt` and documentation.
- Behavior: The webhook is dependency-injectable for tests while production raw-body ordering remains unchanged. HTTP tests cover valid signed payment, invalid signature with no mutation, duplicate event no-op and retry after a synthetic ledger outage. Successful Stripe payments and confirmed refunds create append-only idempotent ledger entries.
- Evidence: `npm test` reported 62 tests, 60 passed, 0 failed and 2 guarded MongoDB/Redis integration tests skipped. Targeted HTTP webhook test reported 3/3 passed. Python source compilation passed; the local pip dry-run could not reach PyPI because network access is restricted.
- Dependency fix: GitHub Dependabot alert #1 identified `python-dotenv<1.2.2` (CVE-2026-28684 / GHSA-mf9w-mj56-hr94) and the requirement was updated from `1.0.1` to `1.2.2`. Alert closure/rescan after push remains pending.
- Limit: No live Stripe charge, Stripe CLI event, production credential or external database was used. Provider/staging verification and payout-provider settlement remain open.

