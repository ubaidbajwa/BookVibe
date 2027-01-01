# BookVibe Project Status

## Current state

Documentation phase is complete for the approved free-pilot direction and has been reconciled with the merged hardening work. P0 security/business-integrity remediation and its unit-test slice are implemented; isolated integration verification remains pending.

## Approved operating direction

- Frontend: Netlify Free.
- Backend: Render Free Docker Web Service.
- KYC pilot: CNIC OCR plus manual admin review.
- Database: MongoDB Atlas free development tier.
- Redis: existing managed Redis free allowance.
- Images: Cloudinary free allowance.
- Containers: Docker Hub.
- Payments: Stripe test mode only.

## Repository evidence

- Local working branch: `hardening/audit-payment-kyc` at `a2c2e9e`; GitHub `main` contains the merged PR at `ae7553d`.
- Frontend lint passed with 10 React hook dependency warnings.
- Frontend production build passed with a large liveness bundle warning.
- Backend JavaScript syntax checks passed.
- Python verification-service compilation passed.
- Backend Node tests pass the implemented local slices; 2 guarded MongoDB/Redis integration tests remain skipped because no isolated variables are configured.
- Frontend component/browser tests and Python verification-service tests are still not implemented. GitHub CI runs backend tests, frontend lint/build and Python dependency/compile checks, and the latest hosted run passed all 3 jobs.

## Files added in this documentation task

- `AGENTS.md`
- `docs/project.md`
- `docs/technical.md`
- `docs/security.md`
- `docs/testing.md`
- `docs/devops.md`
- `docs/task.md`
- `docs/status.md`
- `docs/decisions.md`

## Known risks

- Free Render services sleep and have ephemeral filesystems.
- Backend automated tests and a GitHub CI pipeline now exist; frontend/Python unit-test coverage and Docker scanning remain incomplete.
- GitHub repository is intentionally public, as approved for this project.
- A classic branch protection rule now applies to `main`; pull requests, conversation resolution and no-admin-bypass are enabled.
- The existing `Main Branch Rules` ruleset remains disabled; the classic branch protection rule is the active protection mechanism.
- `.github/workflows/ci.yml` defines backend, frontend and Python verification jobs; the latest hosted execution passed after the CI environment fix.
- Secret scanning and push protection are enabled; dependency graph, Dependabot alerts and Dependabot security updates are enabled.
- Admin MFA and session management remain open. KYC upload MIME/signature/size validation is verified locally; live multipart, provider, legacy-asset and deployment verification remain open. New KYC uploads use authenticated Cloudinary storage.
- Critical admin, KYC, payment, refund, payout and Stripe webhook actions now have centralized audit coverage; account-security and audit failure-path durability remain open.
- Backend and frontend dependency audits report zero high-severity vulnerabilities after the approved upgrades; hosted CI also passed.
- Docker build, image scanning, registry publication and staging smoke evidence remain pending because the local Docker daemon is unavailable.
- The liveness frontend bundle is large.
- Production payments, KYC and legal/privacy controls are not approved.

## Repository security audit

- [x] Real `.env` files are ignored.
- [x] All four `.env.example` files remain trackable.
- [x] Frontend source images are no longer hidden by a broad image ignore rule.
- [x] Local image dumps, dependencies, build output, logs, credentials and infrastructure state are ignored.
- [x] Keep the GitHub repository public, as approved.
- [x] Add active classic protection for the `main` branch.
- [x] Add required CI checks and pull-request workflow.
- [x] Confirm secret scanning, push protection and Dependabot in GitHub settings.

## Next handoff

## Slice 0: production audit baseline

Status: `in progress` — local remediation, hosted CI and the KYC pilot boundary are verified; isolated runtime/provider verification remains open.

- Architecture and security read-only audits are complete.
- Backend/business-integrity audit is active.
- Endpoint authorization matrix: not yet accepted.
- Booking/payment/refund/payout state-transition map: not yet accepted.
- KYC pilot behavior decision: approved as OCR plus manual admin review and enforced by `KYC_MODE=ocr_manual`; biometric mode remains an explicitly gated capability.
- Threat model and test matrix: findings available, consolidated evidence record pending.
- Static Slice 0 artifacts created: `docs/authorization-matrix.md`, `docs/state-transitions.md`, `docs/threat-model.md`, `docs/test-matrix.md` and `docs/evidence-log.md`.
- Previous P0 findings for Redis-down booking locking and weak `ADMIN_PIN` fallback were remediated locally and covered by tests; runtime verification remains pending.
- P0 remediation completed locally for `ADMIN_PIN`, booking lock fail-closed behavior, lock scope, and KYC private storage/response filtering. See `docs/evidence-log.md` task `P0-SEC-BIZ-001`.
- No production launch or live payment is authorized; runtime regression tests and legacy KYC asset handling remain open.
- `P0-TEST-001` and the synthetic parallel-lock slice are passing: 6/6 tests. Guarded real-Redis and MongoDB booking tests are present but skipped here because isolated integration variables are not configured.
- `P0-TEST-005` harness is now self-seeding: it creates synthetic host, guest and property fixtures and cleans them up, so manual fixture IDs are no longer needed. The guarded test was rechecked locally and remains blocked until dedicated isolated MongoDB/Redis URLs are supplied.
- `P0-SEC-BIZ-002` upload hardening is verified locally: KYC MIME, signature and size validation tests pass before provider upload.
- KYC deletion now selects the stored Cloudinary delivery type; legacy public asset migration and live deletion verification remain open.
- KYC upload multipart abuse test passes locally; MIME/signature mismatch and claimed/actual file size mismatch are rejected.
- Booking creation and availability now validate request IDs, dates and selected options before database calls; the booking test suite covers this slice.
- Guest, host and admin refund transitions now use conditional updates; uncertain Stripe outcomes remain in `processing` for manual reconciliation.
- New host/admin Stripe refund responses persist provider tracking fields. Admin reconciliation endpoint now verifies stored-ID refunds and conditionally approves matching successes; historical missing-ID recovery and live verification remain pending.
- Admin refund screen now calls reconciliation for processing refunds, shows provider status/refund ID, disables reconciliation when no ID exists, and handles loading/errors.
- Booking creation now requires an `Idempotency-Key`, stores it with the user, and reuses an existing booking/session on safe retries.
- Cash commission debt and payout creation now write idempotent append-only ledger entries for later reconciliation.
- Cash payment confirmation now commits booking paid state, host debt and commission ledger entry in one MongoDB transaction.
- Payout creation now commits payout record, source booking claim, debt settlement and payout ledger entry in one MongoDB transaction.
- Booking lifecycle cron jobs now retry transient failures and persist final failures for operational review.
- `P1-AUDIT-001` now provides an immutable audit-event model/helper with allowlisted metadata and idempotent event keys; KYC decisions, cash confirmation, refund decisions and payout lifecycle events are covered locally. Audit writes are currently synchronous and runtime failure/retry behavior remains a launch gate.

- `SEC-KYC-PILOT-001` now defaults backend and frontend to OCR + manual review, blocks biometric verification routes/providers in pilot mode, and queues registration/resubmission for admin review. KYC mode tests pass locally.
- `P1-STRIPE-001` now guards payment success/failure transitions, rejects mismatched Stripe payment intents, validates refund webhook intent/amount/currency/refunded state, adds checkout provider idempotency and makes confirmed refunds terminal with `paymentStatus=refunded`. Synthetic transition tests and existing fake-provider reconciliation tests pass locally; full webhook HTTP, crash-recovery and ledger proof remain open.

- `P1-STRIPE-002` lease recovery is implemented locally: webhook events now retain processing/failed state, use a five-minute lease, bounded retry metadata and stale-event reclaim.
- `P1-STRIPE-003` is verified locally: HTTP-level synthetic webhook tests cover valid signature, invalid signature, duplicate delivery and retry after a ledger outage. Stripe payment/refund entries are append-only and idempotent by booking/provider identity or event key. The next slice is `P0-TEST-005`, which remains safely blocked until dedicated isolated MongoDB/Redis variables are provided.

No public launch or live payment should happen before the launch gates in `docs/devops.md` pass.

