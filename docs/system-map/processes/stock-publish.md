---
type: process
universe: live
review: inspected
reviewed-on: 2026-12-24
revision: 0011-atomic-stock
implementation: Customer and pharmacist PWAs read and change stock and pings through API routes. Live database behavior remains unverified.
consumes:
  - ../objects/shared-contract.md
  - ../objects/api.md
  - ../objects/supabase-data.md
produces:
  - ../objects/supabase-data.md
---

# Stock and ping flow

The customer PWA reads inventory and creates stock pings. The pharmacist PWA publishes stock, changes counts, and responds to pings. The API validates and persists every operation.

## Steps

1. `GET /api/stock?q=` returns inventory with pharmacy and medicine relations. Search matches generic and brand names. Customer results span verified boticas; pharmacist results are scoped to the caller's linked verified botica. Drivers do not fetch stock.
2. `POST /api/stock` requires a pharmacist or admin linked to a verified botica. The API calls the `publish_stock` database function, which resolves or creates the medicine row and upserts inventory for that botica in one transaction under an advisory lock on the medicine name.
3. `PATCH /api/stock/:id` checks pharmacy ownership first. Count changes arrive as a non-zero `stock_delta` and are applied by the `adjust_stock_count` function against the stored row, so a stale client copy cannot overwrite a concurrent edit; price and dosage updates write scalars directly.
4. `POST /api/pings` creates a customer request for one inventory item. `GET /api/pings` returns pings scoped to the customer or pharmacist's botica.
5. `POST /api/pings/:id/respond` lets botica staff confirm or pass on a request.
6. A customer can open a chat thread on a ping before creating an order. `GET /api/messages` and `POST /api/messages` use `ping_id` for that conversation.
7. Stock photos upload to private Supabase Storage through `POST /api/uploads`. The API returns a storage path. The UI resolves it with `GET /api/uploads?path=`.
8. The UI debounces search requests and aborts stale requests. API request logs redact search terms.

## If you change this

Update schemas, migration SQL, API validation and ownership checks, web callers, API specs, map cards, and tracker. Keep photo paths private and resolve them through the signed-URL route.

## See

- Objects: [`shared-contract.md`](../objects/shared-contract.md), [`api.md`](../objects/api.md), [`supabase-data.md`](../objects/supabase-data.md), [`web-pwa.md`](../objects/web-pwa.md)
- Source: [`apps/api/src/routes/stock.ts`](../../../apps/api/src/routes/stock.ts), [`apps/api/src/routes/pings.ts`](../../../apps/api/src/routes/pings.ts), [`apps/api/src/routes/uploads.ts`](../../../apps/api/src/routes/uploads.ts)
- Status: [`Project Tracker.md`](../../../Project%20Tracker.md)
