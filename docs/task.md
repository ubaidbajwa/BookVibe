# BookVibe Implementation Roadmap

## Phase 1: Documentation and repository governance

- [x] Create `AGENTS.md` for Codex work.
- [x] Create project, technical, security, testing, DevOps, task, status and decision documents.
- [ ] Add documentation links to the root README.
- [ ] Decide whether `CLAUDE.md` should be archived after confirming no external workflow still reads it.
- [x] Reconcile CI, branch, merge and deployment documentation with observed evidence (`DOC-OPS-001`).

## Phase 2: Production audit

- [x] Create the static endpoint authorization matrix; runtime authorization tests remain pending.
- [x] Document booking, payment, refund and payout state transitions and open atomicity gaps.
- [x] Record KYC data exposure, storage and retention risks.
- [x] Record upload validation and provider-permission risks.
- [ ] Review MongoDB indexes with real query plans in a safe environment.
- [ ] Accept Slice 0 after the coordinator reviews evidence and the product resolves the KYC pilot conflict.
- [x] Enforce the approved OCR + manual-review KYC pilot boundary (`SEC-KYC-PILOT-001`).

## Phase 3: Reliability and business integrity

- [x] Fail closed when `ADMIN_PIN` is missing or weak.
- [x] Fail closed when the booking reservation lock is unavailable; keep provider calls outside the lock.
- [x] Store new KYC documents privately and exclude them from regular/admin-broad responses.
- [x] Validate KYC MIME type, magic bytes and 10 MB size before provider upload.
- [x] Add HTTP multipart abuse test for a disguised identity file.
- [x] Select the correct Cloudinary type for KYC deletion and cover it with tests.
- [ ] Migrate or re-upload legacy public KYC assets and verify deletion against Cloudinary in staging.
- [ ] Add request schemas and consistent error contracts.
- [x] Add booking creation and availability request validation with explicit invalid-request error codes.
- [x] Add guarded Stripe payment/refund state transitions; payout transition coverage remains separately tracked.
- [x] Make guest refund request `none -> requested` an atomic conditional update.
- [x] Make host/admin refund approval and rejection transitions conditional and single winner.
- [ ] Build reconciliation workflow for uncertain Stripe refund outcomes.
- [x] Add guarded admin reconciliation endpoint for refunds with stored Stripe IDs.
- [x] Integrate admin refund reconciliation action and provider status display in the admin UI.
- [x] Persist and validate Stripe refund ID, amount, currency and provider status before approval.
- [ ] Add idempotency keys and financial ledger/reconciliation.
- [x] Add booking idempotency keys bound to the authenticated user and preserve saved Stripe checkout sessions on retries.
- [x] Add append-only financial ledger entries for cash commission debt and payout creation.
- [x] Wrap cash payment confirmation, host debt update and commission ledger entry in one MongoDB transaction.
- [x] Wrap payout creation, linked booking claim, debt settlement and payout ledger entry in one MongoDB transaction.
- [ ] Add retryable background jobs and failure visibility.
- [x] Add retry with exponential backoff and persisted failure records to booking lifecycle cron jobs.
- [x] Add the append-only audit-event foundation with redacted metadata and idempotent event keys.
- [x] Emit audit events for KYC decisions, cash-payment confirmation, refund decisions and payout lifecycle actions.
- [x] Add audit events for Stripe webhook outcomes and admin user/property actions.
- [x] Add an authorized, paginated audit-event query API with safe filters.
- [ ] Add authorization-denied/account security events, retention policy and failure-path/integration verification.

## Phase 4: Tests and CI

- [x] Replace the backend placeholder `npm test` command with the Node test runner and meaningful tests.
- [ ] Add a Python test runner and verification-service tests.
- [ ] Add frontend component/browser test tooling after critical API contracts are stable.
- [x] Add unit tests for admin PIN policy, booking lock behavior and KYC private-media helper.
- [x] Add synthetic parallel-lock test for concurrent same-property attempts.
- [x] Add an opt-in real-Redis parallel-lock integration harness.
- [x] Add a guarded MongoDB/Redis `BookingService.createBooking()` concurrency harness with cleanup.
- [ ] Run MongoDB/Redis integration tests for concurrent booking requests in an isolated test environment.
- [ ] Add full Stripe webhook/refund/payout tests with fakes (shared transition and fake-provider reconciliation tests are present; HTTP webhook, crash-recovery and payout coverage remain).
- [ ] Add frontend component and browser tests.
- [x] Add GitHub CI for backend, frontend and Python verification checks; GitHub security settings remain separately verified.
- [ ] Add Docker build and image scanning to CI after local Docker builds are verified.

## Next execution order

1. `P1-STRIPE-003` — add full fake webhook HTTP tests and payment/refund ledger entries; `P1-STRIPE-002` lease recovery is implemented locally.
2. `P0-TEST-005` — run the guarded MongoDB/Redis harness only against a dedicated isolated environment.
3. `DEVOPS-DOCKER-001` — verify local images, add Docker CI scanning and capture smoke evidence when Docker is available.

## Phase 5: Security and launch hardening

- [ ] Add stronger admin MFA and session management.
- [ ] Harden uploads and private KYC storage.
- [ ] Add CSP/security-header review and privacy controls.
- [ ] Add backups, restore drill, monitoring and rollback.
- [ ] Create staging deployment using the free pilot stack.

## Phase 6: Product growth after foundation

- [ ] Host trust dashboard and manual-review tooling.
- [ ] In-app chat with moderation and dispute evidence.
- [ ] Local payment evaluation.
- [ ] Explainable recommendations and host pricing suggestions.
- [ ] Urdu/RTL localization and mobile app evaluation.

