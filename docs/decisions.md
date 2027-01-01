# BookVibe Decision Log

## D-001: Keep MongoDB for the current launch phase

Decision: Keep MongoDB and Mongoose as the primary database.

Reason: The current product already uses nested property, pricing, booking and verification documents. A database migration would add risk without a demonstrated requirement.

Rejected for now: Supabase/PostgreSQL migration.

## D-002: Keep the existing Docker service boundaries

Decision: Keep frontend, Express backend and FastAPI verification as separate services.

Reason: The boundaries already match the product and allow KYC provider work to remain isolated. Container orchestration can change later without rewriting service responsibilities.

## D-003: Free pilot hosting

Decision: Use Netlify Free for the frontend, Render Free Docker Web Service for temporary backend hosting and Docker Hub for images.

Reason: This is the lowest-complexity path that keeps the existing Docker architecture and allows a controlled demo or invited pilot.

Qualification: Render Free sleep and ephemeral filesystem limitations mean this is not a commercial production environment.

## D-004: Free pilot KYC

Decision: Use CNIC OCR plus manual admin review for the free pilot.

Reason: A homemade browser blink or movement check would create false security claims. AWS Face Liveness remains the production option when cost and privacy controls are approved.

## D-007: Enforce OCR/manual KYC pilot boundary

Decision: Use `KYC_MODE=ocr_manual` by default for the free pilot. Registration and resubmission run OCR, store the submitted private documents and queue the account for manual admin review. Face-match and liveness routes/providers are disabled unless `KYC_MODE=biometric` is explicitly approved.

Reason: This keeps the approved free pilot within its cost and privacy boundary and prevents an accidental browser/provider biometric flow from being treated as production identity assurance.

## D-008: Guard Stripe webhook state transitions

Decision: Treat Stripe payment/refund webhooks as idempotent state transitions with provider identity and amount validation. A successful payment may only move a pending booking to paid; a confirmed refund must match its stored payment intent and expected PKR amount before moving the booking to refunded.

Reason: Webhooks can arrive late, duplicated or out of order. Terminal-state guards prevent stale events from reviving failed bookings or approving a refund belonging to another payment.

## D-009: Keep Stripe provider events and internal ledger idempotent

Decision: Record successful Stripe payments and confirmed refunds in the append-only financial ledger using stable idempotency keys, while keeping raw provider payloads out of ledger and audit metadata.

Reason: Booking state alone is insufficient for reconciliation. Stable ledger entries make duplicate webhooks safe and leave an operational money trail without storing unnecessary payment data.

## D-005: Stripe test mode

Decision: Keep Stripe in test mode during the free pilot.

Reason: Live payments require reconciliation, refund/payout controls, support processes, legal review and production monitoring.

## D-006: Do not add high-complexity infrastructure yet

Decision: Do not add Supabase, Kubernetes, micro-frontends, sharding, CQRS, gRPC, WebRTC or a generic AI platform now.

Reason: Current launch risks are correctness, security, tests, observability and deployment evidence, not service count or theoretical scale.

