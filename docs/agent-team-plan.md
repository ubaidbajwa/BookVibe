# BookVibe Agent Team Plan

BookVibe needs a small, evidence-driven agent team for its production audit and staged hardening. The goal is clear ownership, safe handoffs and verifiable progress without allowing several agents to edit the same area at the same time.

## In scope

- Define the minimum useful sub-agent roles for frontend, backend, security, testing, DevOps and documentation.
- Give every role a bounded responsibility and a clear handoff format.
- Track work through `docs/task.md`, `docs/status.md` and feature-level evidence.
- Require proof before a task can be marked complete.
- Keep one coordinating agent responsible for sequencing, conflict resolution and final verification.

## Proposed team

The recommended operating model is one coordinator plus six specialist roles. These are roles, not necessarily six agents running at the same time.

### 1. Lead architect and coordinator

Owns the master task queue, dependency order, acceptance criteria, final review and integration decisions. This role is the only authority that can mark a feature complete after reviewing evidence.

### 2. Frontend engineer

Owns React pages, routing, state, forms, accessibility, responsive behavior, loading/error states and frontend performance. It must not change backend contracts without recording the required API change first.

### 3. Backend and business-integrity engineer

Owns Express APIs, authorization middleware, booking concurrency, payment/refund/payout state transitions, idempotency, MongoDB access and Redis locking. This role is the highest priority because financial and booking correctness depend on it.

### 4. Security and privacy engineer

Owns threat modeling, authentication/session review, RBAC and ownership checks, upload hardening, KYC privacy, secret handling, security headers, dependency risks and abuse controls. It reviews frontend and backend changes but does not silently rewrite their behavior.

### 5. QA and test engineer

Owns the test strategy, synthetic fixtures, unit/integration/authorization/concurrency tests, frontend browser tests and regression evidence. It tests completed slices independently and reports defects with reproduction steps.

### 6. DevOps and reliability engineer

Owns Docker consistency, CI workflow, environment contracts, Netlify/Render deployment readiness, health checks, logs, backups, rollback steps and Docker/dependency scanning. It must keep the approved free-pilot hosting boundary intact.

### 7. Documentation and delivery auditor

Owns documentation consistency, task/status updates, decision records, evidence links and handoff summaries. It records claims only from command output, test reports, screenshots or verified platform state.

## Optional specialist

Add a separate KYC/AI engineer only when OCR, face matching, liveness, verification scoring or model/provider integration is being changed. Until then, KYC work stays jointly owned by backend and security to avoid creating a role that has no independent work.

## Parallelism rule

Do not run all roles as unrestricted writers. Use parallel work only where write scopes are disjoint:

1. Coordinator defines the slice and acceptance criteria.
2. Frontend, backend, security review and test preparation may work in parallel when their contracts are already stable.
3. Backend contract changes must be settled before frontend integration.
4. QA verifies the implemented slice after the worker reports evidence.
5. DevOps validates CI and deployment impact after the relevant checks exist.
6. Documentation auditor updates status only after evidence is reviewed.

## Anti-hallucination evidence contract

Every agent handoff must contain:

- Task ID and exact scope.
- Files inspected and files changed.
- Commands or UI checks executed.
- Actual result, including warnings and failures.
- Tests added or run, with counts and outcomes.
- Security and data-risk notes.
- Remaining blockers and follow-up task IDs.
- A statement of what was not verified.

An agent may say `implemented locally`, `verified`, `blocked` or `not started`. Only the coordinator may change a task to `accepted` or `done`.

## Tracking model

- `docs/task.md`: ordered work queue, dependencies and acceptance criteria.
- `docs/status.md`: current verified state, risks and next handoff.
- `docs/decisions.md`: settled architecture and product decisions.
- Feature task record: evidence for one feature, including test proof and rollback notes.
- One feature per branch or isolated change set; no unrelated cleanup in the same task.

## Recommended delivery phases

1. Production audit: endpoint authorization, booking/payment transitions, KYC exposure, uploads and indexes.
2. Foundation: request schemas, error contracts, state machines, idempotency, audit events and background-job visibility.
3. Test foundation: backend tests, authorization tests, concurrency tests, webhook fakes, frontend tests and synthetic fixtures.
4. CI and reliability: lint, build, tests, security scan, Docker scan, health checks and deployment evidence.
5. Security hardening: admin MFA, sessions, uploads, CSP, privacy controls and KYC retention.
6. Pilot readiness: staging deployment, rollback drill, monitoring, launch gates and documented known limitations.

## Approved operating decision

- The user approved seven specialist sub-agent roles: architecture, backend, frontend, security/privacy, QA/testing, DevOps/CI and documentation/status.
- The main agent remains the lead coordinator and evidence controller.
- Agents will be activated as needed, with four core roles used first when a task only needs them.
- The optional KYC/AI role stays deferred until KYC implementation changes begin.
- The runtime currently permits only one active sub-agent thread at a time, so the seven roles will run as a controlled sequential queue rather than seven simultaneous writers.

## Current activation

- Architecture audit: active.
- Backend, frontend, security/privacy, QA/testing, DevOps/CI and documentation/status: queued for sequential activation.
- No code implementation or external setting change is authorized by this plan alone.

## Audit findings that shape the next step

- The system map found 136 backend route declarations across guest, host and admin workflows.
- Automated tests and project CI are still missing; the backend `npm test` command is only a failing placeholder.
- The approved free-pilot KYC direction and current registration flow do not fully match: the code still uses face matching and liveness in parts of verification.
- The security audit identified P0/P1 risks around public KYC document URLs, browser access-token storage, upload validation, public KYC processing endpoints, sensitive response projections and rate limits.
- Booking, payment, refund, payout and authorization correctness need an endpoint matrix and state-transition evidence before launch claims can be trusted.

## Recommended next bounded slice

### Slice 0: production audit baseline

The first active slice should be read-only and produce the evidence needed to avoid unsafe fixes:

1. Build the endpoint authorization matrix for all 136 route declarations.
2. Trace booking, payment, refund and payout state transitions.
3. Decide the approved pilot KYC behavior: OCR plus manual review, or explicitly approved liveness dependency.
4. Record the KYC data flow, storage mode, response projections and retention gaps.
5. Define the upload policy for identity, property and complaint files.
6. Convert findings into P0/P1 implementation tasks with acceptance criteria and tests.

Evidence required before Slice 0 is accepted:

- Endpoint matrix with role, ownership, admin-gate and idempotency requirements.
- State-transition tables for booking, payment, refund and payout.
- KYC pilot decision recorded in `docs/decisions.md`.
- Threat model and prioritized risk register.
- Test matrix mapped to each critical invariant.
- No claim marked `accepted` without command output, reproducible inspection or explicit limitation.

### Implementation order after Slice 0

1. KYC privacy and upload safety: private document access, least-data responses, validation and abuse limits.
2. Authentication/session hardening: secure cookie strategy, refresh-token rotation/replay tests and CSRF decision.
3. Backend business integrity: authorization gaps, booking concurrency, webhook/refund/payout idempotency and state rules.
4. Automated tests: security, business-integrity and critical user-flow tests with synthetic data.
5. CI and release controls: lint, build, real tests, dependency/secret scans, Docker scan and required GitHub checks.
6. Frontend and deployment hardening: contract alignment, error/accessibility states, headers, health checks, rollback and staging smoke tests.

This ordering keeps commercial launch blockers ahead of visual improvements and prevents CI from declaring a system safe when the test suite is still empty.

