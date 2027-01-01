# BookVibe Project Brief

## Product

BookVibe is a Pakistan-focused accommodation marketplace. Guests discover short- and long-term stays, compare properties, book rooms or units, pay by Stripe or cash on arrival, receive notifications and raise complaints. Hosts list and manage properties, verify identity, receive bookings, manage services and request payouts. Admins operate verification, complaints, refunds, payouts, blacklists and platform oversight.

## Problem

Guests need a more trusted way to find local accommodation with clear prices, identity signals and support. Local hosts need a structured way to publish properties, manage bookings and receive earnings while the platform controls payment, verification and dispute workflows.

## Users

- Guest: searches, books, pays, receives notifications, reviews stays and raises complaints.
- Host: completes KYC, lists properties, manages availability, handles bookings, services, refunds and payouts.
- Admin: verifies users and properties, manages complaints, blacklists, refunds, payouts and platform settings.

## Current product capabilities

- Property discovery, details, maps, smart pricing tiers and add-on services.
- Guest and host dashboards with role-protected routes.
- Stripe Checkout, signed webhooks, cash-on-arrival and host commission tracking.
- Booking availability checks and Redis-backed property locking.
- CNIC OCR with a manual admin review pilot; biometric face matching and AWS Face Liveness remain separately gated capabilities.
- Reviews, wishlists, complaints, food menus/orders, emergency SOS and concierge services.
- Socket.IO notifications, Web Push, transactional email and scheduled admin digest.
- Docker Compose topology for frontend, backend and verification service.

## Current launch boundary

The immediate target is a free staging/demo and invited pilot, not an unrestricted public payment marketplace.

- Frontend: Netlify Free.
- Backend: Render Free Docker service.
- KYC: `KYC_MODE=ocr_manual` is the safe default for the free pilot; biometric mode requires explicit privacy, cost and security approval.
- Database: MongoDB Atlas free development tier.
- Payments: Stripe test mode only.
- Stripe webhook payment/refund transitions use signature checks, leased event recovery, duplicate protection and append-only ledger entries; live provider/staging proof remains a launch gate.
- Docker images: Docker Hub.
- Real production requires paid always-on hosting, production data controls, backups, monitoring, payment reconciliation and biometric cost approval.

## Success measures for the next phase

- A new developer or AI session can understand the project from the repository docs.
- A synthetic guest can search, book in test mode and see a verified webhook result.
- Two concurrent booking requests cannot create an invalid overlap.
- Every sensitive endpoint rejects unauthenticated, wrong-role and wrong-owner access.
- CI can prove lint, build, tests and security checks before a release.
- A failed deployment can be rolled back with documented evidence.

## Out of scope for this phase

- Supabase migration, Kubernetes, micro-frontends, sharding, CQRS, gRPC or WebRTC.
- Mobile apps before the web pilot and API contract are stable.
- AI chatbot authority over payments, refunds, KYC or account actions.
- Fully offline booking or payment.

