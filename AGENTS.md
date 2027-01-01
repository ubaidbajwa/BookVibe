# BookVibe Engineering Rules

## Mission

BookVibe is a Pakistan-focused accommodation marketplace for guests and local hosts. Treat this repository as a product intended for a controlled market pilot and eventual commercial launch, not only as a final-year project.

Priorities, in order:

1. Correctness of booking, payment, refund and payout state.
2. Security and privacy of accounts, payments and CNIC/KYC data.
3. Evidence through tests, logs and reproducible verification.
4. Maintainable architecture and clear documentation.
5. User experience, accessibility and performance.

## Before changing code

- Read this file and the relevant documents under `docs/`.
- Inspect the existing implementation and preserve the current architecture unless the task explicitly approves a migration.
- Do not read, print, commit or expose real `.env` files, credentials, private keys, CNIC records or other sensitive data.
- Use synthetic data for tests.
- Do not install or upgrade dependencies, use paid services, change GitHub settings, or access external systems without explicit user approval.
- Do not delete files, discard Git changes, stage, commit or push unless the user explicitly asks.
- State assumptions when the requested behavior is unclear.

## Planning and documentation

- Write or update the relevant documentation before implementation when behavior, architecture or security changes.
- Keep `docs/project.md`, `docs/technical.md`, `docs/task.md`, `docs/status.md`, `docs/decisions.md`, `docs/security.md`, `docs/testing.md` and `docs/devops.md` current.
- Record important decisions and rejected alternatives in `docs/decisions.md`.
- Update `docs/status.md` after each completed task with changed files, commands and results.
- Do not mark work as done without command output or another clear proof.

## Implementation rules

- Work on one feature or bounded hardening task at a time.
- Add or update tests with every behavior change; never weaken, remove or bypass a test to make a check pass.
- Keep business rules on the server. Never trust client-supplied role, price, payment status, ownership or refund amount.
- Check authentication, authorization and resource ownership on every protected request.
- Preserve the Stripe webhook raw-body ordering in `backend/index.js`.
- Preserve idempotency for payment, webhook, refund, payout and notification operations.
- Use explicit status codes and the repository response shape `{ success, message, ...data }`.
- Use the existing ESM backend conventions and explicit `.js` extensions for relative imports.
- Prefer small, local changes over unrelated refactoring.

## Security baseline

- Keep secrets in runtime environment variables or a secret manager; never in source, Docker images or build arguments.
- Use secure, HttpOnly, SameSite cookies for browser sessions.
- Validate request bodies, query parameters, route IDs, file types and file sizes server-side.
- Redact tokens, passwords, KYC data and provider credentials from logs and errors.
- Treat KYC files as sensitive; use private storage and time-limited access when production storage is hardened.
- Use least-privilege provider credentials and a shared internal key for the verification service.
- Follow OWASP Top 10 and test IDOR, broken access control, fake payment flags, double booking, duplicate refunds, upload abuse and rate-limit bypass.

## Verification standard

For every task, report:

- Files changed.
- Behavior added or corrected.
- Commands run.
- Pass, fail or warning result for each command.
- Known limitations and next step.

Do not claim a test, deployment, GitHub action, browser flow or external integration was verified unless it was actually run and observed.

## Repository commands

```text
Frontend:  cd frontend; npm run lint; npm run build
Backend:   cd backend; npm start
KYC:       cd python-verification-service; python main.py
Compose:   docker compose build; docker compose up -d
```

There is currently no complete automated test suite. Adding tests is a launch-critical task and must not be hidden behind the existing backend placeholder test command.

## Deployment decision for the current phase

- Free pilot frontend: Netlify Free.
- Free pilot backend: Render Free Docker Web Service, with cold-start and ephemeral-filesystem limitations clearly documented.
- Free pilot KYC: CNIC OCR plus manual admin review; do not describe browser blink or movement checks as secure liveness.
- Database: MongoDB Atlas free development tier.
- Redis: existing managed Redis free allowance when available.
- Public property images: Cloudinary free allowance.
- Container registry: Docker Hub with immutable version and commit-SHA tags.
- Payments: Stripe test mode only until production payment, reconciliation and legal controls are approved.

This setup is for staging, demos and an invited pilot. It is not an always-on commercial production environment.

