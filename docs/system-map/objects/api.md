---
type: object
cluster: runtime
universe: live
review: inspected
reviewed-on: 2026-12-24
revision: 0011-atomic-stock
entity: apps/api/src
implementation: Hono API with authenticated database reads and writes for profiles, role-scoped stock, orders, pings, messages, reminders, pharmacy settings, and private uploads. The web store calls these routes. A live Supabase project is not provisioned in this workspace.
---

# API

`apps/api` is the only data access boundary for the role PWAs. It owns authentication checks, role and row ownership, shared-schema validation, business rules, persistence, and audit attempts.

## Shape

- `src/index.ts` mounts request logging, CORS, audit middleware, and the API routers. It exports the Hono app as the default export for local Node and Vercel integration.
- `middleware/auth.ts` validates Supabase bearer tokens and loads role and pharmacy from `users`. Pharmacist routes require a linked, verified botica.
- `lib/access.ts` owns order and ping thread access checks. The service-role key bypasses RLS, so handlers must check ownership.
- Routes cover `me`, `stock`, `orders`, `pings`, `messages`, `reminders`, `pharmacies`, and `uploads`.
- `GET /stock?q=` matches generic and brand names. Customers see verified-pharmacy listings across boticas; pharmacists see only their linked verified botica. Drivers are denied stock reads.
- Search terms are redacted from API request logs because they can reveal health interests.
- Every response except `/health` carries `Cache-Control: private, no-store` so shared proxies and the browser never cache chat, patient, or order data.
- `POST /orders` reserves stock through the `create_order_with_stock` database function; a rejection releases it through `reject_order_with_restock`. `PATCH /stock/:id` applies a `stock_delta` through `adjust_stock_count`, and `POST /stock` publishes through `publish_stock` (migration `0007`).
- `GET /messages` returns the newest 200 messages oldest first and reports `oldest_reached` so clients know when older history exists.
- `POST /orders/:id/decline` records a driver's decision and removes that ticket from that driver's queue.
- `POST /orders/:id/accept` claims an available order and inserts the initial driver chat message atomically; `POST /orders/:id/withdraw` releases an owned run before pickup and stores its reason.
- `POST /orders/:id/archive` soft-hides a delivered order from the pharmacist work list (`archived_at`, migration `0009`); the row, receipts, and audit trail stay intact for RA 10173 compliance.
- `POST /orders/:id/step` checks the customer PIN only when the driver submits delivery step 4; successful PIN completion records `confirmed_at` and `confirmation_method = 'pin'`. The web client completes deliveries only through this path.
- `GET /orders` joins `users!user_id` (customer) and `users!driver_id` (rider) so the rider name is available in order rows.
- `POST /orders/:id/request-confirmation` (legacy — no client calls this, kept for compatibility) lets the assigned driver request in-app delivery confirmation at step 3. Active requests expire after 15 minutes and the server writes one driver-to-customer chat nudge per request window.
- `POST /orders/:id/confirm` (legacy — no client calls this, kept for compatibility) lets only the order owner confirm receipt while a request is current. The app and PIN paths use conditional updates so only one can complete the order.
- The web client runs no confirmation-driven order polling; the driver-side 10-second `GET /orders` poll was removed with the app-confirmation UI ([ADR-0014](../../adr/0014-pin-only-delivery-confirmation.md)). Customer order refreshes remain for ordinary data freshness; open chats receive new messages through Realtime, triggered by the database.
- `GET /stock?q=` searches generic and brand names. Customer results include verified boticas; pharmacist results are limited to the caller's verified botica.
- Messages use exactly one parent, `order_id` or `ping_id`. Order threads use a channel. A ping thread is an ad-hoc pharmacist and customer conversation before an order exists.
- `POST /uploads` stores reseta and stock photos in the private `medisina-uploads` bucket. `GET /uploads?path=` checks access and returns a one-hour signed URL.
- API routes and migration SQL have not been verified against a provisioned Supabase project.

## Deploy

Deploy `apps/api` as its own Vercel project with that directory as the project root. Hono's Vercel integration detects the default-exported app in `src/index.ts`; this repo does not need a `vercel.json` for the API. Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`, and `LOG_LEVEL` in Vercel. See [`run-the-app.md`](../../workflows/run-the-app.md).

## Connected to

- **owns:** authenticated API requests, validation, role and ownership checks, database orchestration, uploads, logging, and audit attempts.
- **owned-by:** request and record schemas in `packages/shared`; table constraints in `supabase/migrations`.
- **joins:** [`web-pwa.md`](./web-pwa.md) for the web client and [`supabase-data.md`](./supabase-data.md) for persistent state.
- **looks-like-but-is-not:** checked-in routes and migrations do not prove that a live Supabase deployment works.

## If you change this

Update the shared contract, migration, API route, web caller, relevant API spec, system-map cards, and tracker in that order. Verify the local gates and record any live-project blocker.

## See

- Source: [`apps/api/src/index.ts`](../../../apps/api/src/index.ts), [`apps/api/src/routes/`](../../../apps/api/src/routes/), [`apps/api/src/lib/`](../../../apps/api/src/lib/)
- Contracts and storage: [`shared-contract.md`](./shared-contract.md), [`supabase-data.md`](./supabase-data.md)
- Decision: [`ADR-0010`](../../adr/0010-api-single-store.md)
