# BookVibe Production Launch Plan

BookVibe will be developed as a Pakistan-focused accommodation marketplace for guests and local hosts. The goal is a secure, reliable, maintainable and commercially launchable product, not only a final-year project.

This brief maps the supplied web-app notes to the current repository, identifies gaps, and proposes an implementation order. It is a planning document; no product feature implementation is approved by this document alone.

## Current baseline

- React 19 and Vite frontend with guest, host and admin route groups.
- Express 5 and Mongoose backend with JWT cookies, role checks, rate limits, Helmet and CORS.
- MongoDB data model for users, properties, bookings, complaints, reviews, notifications and payouts.
- Stripe Checkout and signed webhook handling with processed-event idempotency.
- Cash-on-arrival flow, host debt tracking, refund requests and host/admin payout workflows.
- FastAPI KYC service for CNIC OCR, face matching and liveness, using Google Vision and AWS services.
- Socket.IO notifications, Redis-based property locking, Web Push and scheduled cron jobs.
- Dockerfiles, production Compose topology, `.env.example` files and operational setup documentation.

## Verified baseline and constraints

- The local working branch is `hardening/audit-payment-kyc` at commit `a2c2e9e`; GitHub `main` contains the merged hardening PR at merge commit `ae7553d`.
- Frontend lint passes with 10 React hook dependency warnings.
- Frontend production build passes but reports large chunks, especially the liveness bundle.
- Backend JavaScript syntax checks pass.
- Python verification-service compilation passes.
- The backend Node test suite and GitHub CI workflow are implemented; isolated MongoDB/Redis integration tests remain pending.
- `AGENTS.md`, CI workflow, formal architecture/security/testing documents and a launch runbook are present.
- Python unit tests, frontend component/browser tests, Docker build/scanning and staging smoke evidence are still pending.
- The existing architecture should be strengthened before adding large new services or changing databases.

## PDF topic decisions

### Do now: launch-critical

| Topic | Decision and reason |
|---|---|
| Project planning and AI workflow | Do now; add project, technical, task, status, security, testing and decision documents so work remains traceable. |
| Git and GitHub | Do now; protect `main`, require CI checks, use pull requests, enable secret scanning/push protection and dependency alerts. |
| Frontend speed | Do now; measure mobile performance, optimize images and the liveness bundle, cancel duplicate searches and define a performance budget. |
| Frontend UX and accessibility | Do now; booking, payment, KYC and complaint flows need clear states, validation, retry, keyboard access, contrast and mobile usability. |
| Backend and API | Do now; add server-side schemas, ownership checks, consistent errors, timeouts, idempotency and API contracts. |
| Database and cache | Do now; review indexes and query plans, define data retention, use Redis only for proven hot paths and introduce a safe migration approach. |
| Security | Do now; harden admin MFA, sessions, uploads, CSP, audit logs, sensitive KYC data, rate limits and authorization. |
| Testing | Do now; cover auth, ownership, booking concurrency, Stripe webhooks, refunds, payouts, KYC failures and critical browser journeys. |
| Docker | Do now; add `.dockerignore`, harden images, pin supported bases, run non-root, add health/readiness checks and scan images. |
| CI/CD and deployment | Do now; run lint, tests, build and security checks on every PR, deploy to staging, keep rollback and release evidence. |
| Monitoring and reliability | Do now; add structured logs, error tracking, metrics, uptime checks, queue/job visibility, backups and restore tests. |
| Hosting and web launch | Do now; separate environments, configure domain/HTTPS, email authentication, analytics consent, SEO and budget alerts. |
| Common application features | Do now; finish account lifecycle, support, timezone rules, accessibility, legal pages, data export/deletion and cron visibility. |
| SEO and content | Do now for public property pages; add metadata, sitemap, robots rules, Open Graph data and Search Console monitoring. |

### Do later: after production foundation

| Topic | Decision and reason |
|---|---|
| Advanced recommendation engine | Later; first collect reliable search, view, wishlist and booking events, then begin with explainable rules. |
| Dynamic host pricing | Later; first stabilize pricing rules and collect occupancy/revenue data so suggestions are trustworthy. |
| In-app chat | Later but high priority; it needs moderation, abuse reporting, retention and dispute evidence rules. |
| Coupons, referrals and loyalty | Later; these affect pricing, refunds, fraud and accounting, so they should use the financial ledger. |
| Local payment rails such as Easypaisa, JazzCash, bank transfer or Raast | Later after payment ledger and reconciliation are ready; each rail needs its own verification and settlement workflow. |
| PWA offline booking support | Later; browsing and drafts may work offline, but payment and availability must remain online and server-authoritative. |
| Urdu localization and RTL | Later in the first launch track unless the initial pilot requires it; prepare translation keys and date/currency formatting now. |
| Mobile apps | Later; first make the API contract and authentication/session model mobile-ready, then choose React Native or Flutter using real usage evidence. |
| SSR/SSG migration | Later; public SEO pages may justify it, but rewriting the current SPA before measuring SEO and Core Web Vitals is unnecessary risk. |
| Canary releases and advanced release experiments | Later; use staging and rollback first, then add canary/A-B workflows when there is enough traffic to measure them. |
| OpenTelemetry and distributed tracing | Later in the first observability track; start with request IDs, structured logs and error tracking, then trace cross-service bottlenecks. |

### Do not add now

| Topic | Decision and reason |
|---|---|
| Supabase migration | Do not add now; MongoDB is already integrated and a database migration would create risk without a demonstrated product need. |
| Kubernetes | Do not add now; Docker Compose or a managed container platform is sufficient until traffic, uptime or team size proves otherwise. |
| Micro-frontends/module federation | Do not add now; the current product and team do not need independent frontend deployments. |
| Sharding, CQRS and event streaming | Do not add now; first fix indexes, query patterns, transactions, ledgers and observability. |
| gRPC and WebRTC | Do not add now; REST and Socket.IO fit the current product, while there is no core audio/video requirement. |
| mTLS between every service | Do not add now; use private networking and authenticated service-to-service requests first, then revisit with a larger deployment. |
| Full offline booking and background conflict resolution | Do not add now; availability and payments cannot be safely finalized offline. |
| AI chatbot with payment/refund authority | Do not add now; any future assistant must use constrained tools and human approval for money, KYC or account actions. |
| Generic AI-service folder and model infrastructure | Do not add now; BookVibe needs focused recommendation/risk experiments, not a separate AI platform before a validated use case. |

## Missing topics to add to the project plan

- Product requirements, personas, Pakistan market assumptions, pilot city and success metrics.
- Booking state machine and payment/refund/payout financial ledger.
- Fraud, trust, dispute, evidence and customer-support operations.
- Privacy, KYC retention/deletion, consent, incident response and legal review.
- Data classification, backup policy, RPO/RTO and disaster recovery drill.
- API contracts, schema ownership, compatibility policy and data migration policy.
- Analytics event taxonomy, consent management and product funnel metrics.
- Feature flags, admin audit trail and operational runbooks.
- Image/KYC storage lifecycle, private access and upload scanning.
- Accessibility target, English/Urdu localization strategy and browser/device support matrix.
- Cost model for hosting, email, storage, KYC providers, payments and monitoring.
- Customer support SLA, escalation path and user communication templates.
- Launch gates, pilot plan, rollback plan and post-launch review cadence.

## Hosting and cost decision

### Recommended deployment shape

Keep the existing Docker architecture and deploy each concern where it fits:

- Frontend: static React build on AWS Amplify Hosting or Netlify.
- Backend: the existing Express Docker image on Render or an AWS container service.
- Verification service: a private Docker service, never exposed directly to the public internet.
- Database: keep MongoDB Atlas for the current application model.
- Redis: keep the current Redis provider or use a managed Redis service; do not run an unprotected Redis container in production.
- Images and KYC files: keep Cloudinary for public property media only and move sensitive KYC files to private object storage with signed access when the security phase is implemented.
- Docker Hub: publish immutable version tags and commit-SHA tags, but deploy only images that passed CI scanning.

### Hosting comparison

| Option | Use for BookVibe | Decision | Reason |
|---|---|---|---|
| Vercel Hobby | Frontend demo only | Do not use for the commercial launch | The Hobby plan is for personal, non-commercial use; Vercel Pro is required for a business launch. |
| Netlify Free | Static frontend pilot | Acceptable for a non-critical pilot | It provides CDN hosting and deploy previews, but backend, Socket.IO, KYC and Docker services still need another platform. |
| Render Free | Temporary backend/demo | Acceptable only for testing or a short pilot | Free web services sleep after inactivity, have ephemeral filesystems and are explicitly not recommended for production. |
| Render paid | Docker backend, worker and verification service | Strong practical option | It supports Node/Python services, background workers and custom Docker images with a simple deployment model; paid compute is needed for always-on production behavior. |
| AWS Amplify Hosting | Static frontend | Strong option if AWS is already being used | It provides Git deployments, previews, rollback, CDN, custom domains and AWS integration without requiring the existing Express backend to be rewritten. |
| New AWS Amplify Gen 3 | Full application replatform | Do not use for this phase | It is centered around managed PostgreSQL, sign-in and Data API; adopting it would duplicate or replace the existing Express/MongoDB architecture. |
| AWS ECS/App Runner/EC2 | Docker production runtime | Future production option | It keeps the Docker architecture and gives more control, but needs AWS networking, IAM, monitoring and cost management. |

### Free-budget conclusion

There is no honest zero-cost, always-on commercial deployment for the complete BookVibe stack. A useful low-cost pilot can be hosted with a static frontend plus free backend services, but Render's free sleep behavior, ephemeral filesystem and service limits make that unsuitable for a real paid marketplace. The first public pilot may be free-budget, while the real launch should budget for always-on compute, managed database/Redis, storage, email, monitoring and biometric checks.

### Face liveness decision

Keep AWS Face Liveness for host KYC in the first production plan. It is managed, returns a confidence score and audit/reference images, and is designed to detect presentation and injection spoofs; it is billed per check and should be protected by a KYC attempt quota, retry limit and admin/manual-review fallback.

Do not replace it with a browser-only blink/movement check for real identity verification. That can be used only as a low-assurance anti-bot signal because it does not provide comparable spoof resistance or an operational risk guarantee.

Possible future alternatives are a commercial biometric SDK trial or a self-hosted open-source model, but neither is truly free in production: the former needs licensing and the latter needs compute, security testing, model evaluation, maintenance and fraud monitoring. Google Vision can support OCR or face detection, but face detection alone is not face liveness.

### Recommended launch path

1. Staging: Netlify or Amplify Hosting for the frontend, Render Free or Docker Compose for temporary backend testing, synthetic data only.
2. Pilot: Amplify Hosting or Netlify frontend plus Render paid backend/verification services, managed MongoDB, Redis and private storage.
3. Growth: keep Render if operations are simple, or move the same Docker images to AWS ECS/App Runner when traffic, compliance or control requirements justify it.

### Free pilot recommendation

If the immediate goal is a zero-cost pilot or demo, use Netlify Free for the static frontend, Render Free for temporary Docker backend services, MongoDB Atlas free development storage, the existing managed Redis free allowance if available, Cloudinary's free allowance for non-sensitive property images, and Docker Hub for public versioned images. Keep all data synthetic until the production security and backup controls are complete.

This free combination is for staging, demos and a small invited pilot only. Render Free services sleep after inactivity and have ephemeral filesystems, so this combination must not be described as an always-on commercial production environment.

For a completely free KYC pilot, use CNIC OCR plus selfie/manual admin review and do not claim automated liveness security. Keep AWS Face Liveness behind a feature flag for production host verification or limited evaluation credits; do not replace it with a browser blink or movement check and call that secure liveness.

## Recommended implementation order

1. Documentation and repository governance.
2. Production audit and threat model.
3. Reconcile status/evidence documents with observed CI and merge results.
4. Enforce the approved OCR + manual-review KYC pilot boundary.
5. Harden payment webhook reliability and explicit state guards.
6. Run isolated MongoDB/Redis concurrency verification when a dedicated environment is available.
7. Add Python and frontend tests, then Docker build/scanning and staging smoke evidence.
8. Complete admin MFA, CSRF, security headers, monitoring, backups and rollback.
9. Trust features, chat, support operations and local payment expansion.
10. Recommendations, pricing intelligence, loyalty and mobile apps.

## Approval gate

Before implementation, confirm:

- The first launch target is a web pilot in Pakistan, not a simultaneous mobile launch.
- MongoDB remains the primary database for this phase.
- The first pilot city and payment methods are known.
- Production foundation work is accepted as the first engineering phase.
- The documentation set should be created under `docs/` and `CLAUDE.md` should be converted into or superseded by `AGENTS.md` without deleting user-owned instructions.

## Research references

- OWASP Top 10 2025 for application-security priorities.
- Stripe documentation for signed webhooks and idempotent payment operations.
- GitHub documentation for rulesets, protected branches, secret scanning and Dependabot.
- Google Search and web.dev documentation for SEO and Core Web Vitals.
- State Bank of Pakistan documentation for the Raast payment context.
