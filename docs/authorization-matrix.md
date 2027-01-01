# BookVibe Endpoint Authorization Matrix

Status: `verified` as a static route/controller inventory; runtime security tests are still pending.

This matrix records the intended and observed access boundary. A route middleware label is not proof of ownership safety; controller behavior must be covered by tests.

## Access labels

- `public`: no user session required.
- `authenticated`: valid session required; controller must scope data to the caller.
- `guest`: authenticated guest role.
- `host`: authenticated host role; property/resource ownership required.
- `admin-gated`: admin role plus the admin gate token, except the PIN verification endpoint.
- `ownership`: the resource must belong to or be associated with the caller.
- `idempotency`: repeated requests must not create a second business/financial effect.

## Route-group matrix

| Router group | Declared access | Ownership rule to prove | Idempotency/security requirement | Static status |
|---|---|---|---|---|
| User/authentication (24) | Public auth routes; authenticated profile/account routes; guest dashboard is guest-only | Caller can read/change only own account; admin cannot self-register | OTP, password reset and refresh rotation must be replay-safe | Middleware/controller review complete; tests pending |
| Property (9) | Public reads; host writes | `property.hostBy` must equal caller; unit operations must stay inside owned property | Repeated update/delete must be safe | Ownership code found; tests pending |
| Booking (23) | Guest/host booking actions; authenticated detail; admin routes gated | Guest owns booking; host owns property; unrelated host/guest must be denied | Create, cancel, payment verification and refund requests need idempotency/state checks | `GET /:id` needs explicit IDOR test |
| Admin (21) | Admin role plus admin gate; `/verify-pin` is gate entry | Admin gate must bind to authenticated admin | PIN attempts rate-limited; status actions must be transition-safe | Global middleware found; fallback PIN is P0 risk |
| Verification (10) | Five pre-registration proxy routes are public/rate-limited; five routes authenticated | Verification result and uploaded documents must bind to intended user/challenge | Provider calls need abuse limits, cleanup and no false approval | Pilot scope conflict; privacy tests pending |
| Complaints (7) | Authenticated at route level | Participant/owner relationship must be checked in controller | Messages/replies must not be duplicated or sent to unrelated complaint | Controller proof and IDOR tests pending |
| Notifications (7) | Authenticated | `recipient` must equal caller for read/delete operations | Repeat read/delete should be safe | Query scoping reported; tests pending |
| Wishlist (3) | Authenticated | Wishlist belongs to caller | Toggle must be safe under retries | Tests pending |
| Reviews (6) | Public property reviews; authenticated create/list; admin delete | Reviewer owns completed booking; host reply belongs to property host | Duplicate review and repeated reply behavior must be defined | Tests pending |
| Host payments/payouts (9) | Host for own data; admin-gated for processing | Payment info and payout belong to host; admin actions gated | One active payout, booking claim and retry idempotency | P0 atomicity risk; tests pending |
| Food menu/orders (8) | Host menu writes; public menu reads; authenticated orders | Host owns property/order; guest owns order | Status changes and duplicate orders need policy | Controller ownership tests pending |
| Concierge (4) | Host service writes; guest order; public property services | Host owns service; guest owns booking/order and service belongs to same property | Repeat order behavior must be defined | Tests pending |
| Emergency (1) | Authenticated | SOS actor is caller; audit event required | Repeated SOS behavior must be explicit | Tests pending |
| Push (3) | Authenticated | Subscription belongs to caller | Duplicate subscription and unsubscribe safe | Tests pending |
| Stripe webhook (1) | Public network endpoint with Stripe signature verification | Event metadata must resolve to matching booking/payment | Event receipt and business effect must be separately idempotent | Signature ordering good; crash/retry tests pending |
| Health (1) | Public | Must not expose secrets or sensitive internals | Read-only | Basic route exists; deployment proof pending |

## Mandatory negative test matrix

- Guest A reads or mutates Guest B booking: reject without data leak.
- Host A mutates Host B property, booking, food item, service or payout: reject.
- Guest calls host/admin endpoint: reject.
- Host calls admin endpoint: reject.
- Admin JWT without gate calls gated admin endpoint: reject according to policy.
- Normal access token supplied as admin gate: reject.
- Blocked/deleted user uses an old session: reject.
- Invalid ObjectId receives stable validation error, not a server exception.
- Client-supplied role, price, payment status, refund amount or payout amount is ignored or rejected.

## Acceptance boundary

This document is not a security approval. Slice 0 is accepted only after the QA/security test cases above run against synthetic fixtures and the coordinator records their results in `docs/evidence-log.md`.

