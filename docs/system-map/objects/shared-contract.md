---
type: object
cluster: contracts
universe: live
review: inspected
reviewed-on: 2026-12-24
revision: 0011-driver-withdrawals
entity: packages/shared/src/schemas.ts
implementation: Zod schemas validate API requests and describe persisted records. The web maps API rows to its own display types in store/mappers.ts.
---

# Shared contract

`packages/shared/src/schemas.ts` defines Zod schemas for roles, database records, and API request payloads. API handlers validate requests at the boundary. The web store maps returned rows to display types.

## Shape

- Enums and persisted record schemas describe users, pharmacies, medicines, stock, orders, chat messages, reminders, and audit rows.
- Request schemas cover profile updates, stock search and publication, stock changes, orders and delivery steps, driver run withdrawal, pings, messages, reminders, and pharmacy settings.
- `StockSearchQuery` validates `GET /stock?q=`. Stock publication requires a positive integer quantity and a positive unit price.
- `UpdateStockRequest` accepts a non-zero `stock_delta` instead of an absolute `stock_count`, plus optional `unit_price` and `recommended_dosage`; the server applies the delta to the stored row.
- `AdvanceDeliveryRequest` allows steps 2, 3, and 4. The API requires the customer's PIN at step 4.
- `Order` includes nullable delivery confirmation request/completion timestamps and the `pin` or `app` confirmation method. The shared confirmation TTL is 15 minutes. Those fields back the legacy `request-confirmation`/`confirm` routes that no client calls; the web client completes only with `pin` ([ADR-0014](../../adr/0014-pin-only-delivery-confirmation.md)).
- `WithdrawDriverRunRequest` requires a 1–300 character reason for `POST /orders/:id/withdraw`; the database function repeats the check.
- Chat messages have exactly one parent: `order_id` or `ping_id`. Ping threads use the pharmacist channel.
- Upload requests use multipart form data and are validated by `apps/api/src/routes/uploads.ts` at the HTTP boundary.
- SQL remains a separately maintained contract. Compare each persisted field with the migrations.

## Connected to

- **owns:** Zod request validation and shared record shapes.
- **owned-by:** product and access rules in the concept note, API, and ADRs.
- **joins:** [`api.md`](./api.md) and [`supabase-data.md`](./supabase-data.md).
- **looks-like-but-is-not:** a valid schema does not prove that a web caller, database migration, or live project is connected.

## If you change this

Follow contract, migration, API, web, and verification order. Update the web mapper and API specs when a response or request shape changes. Check SQL parity by hand.

## See

- Source: [`packages/shared/src/schemas.ts`](../../../packages/shared/src/schemas.ts), [`apps/web/src/store/mappers.ts`](../../../apps/web/src/store/mappers.ts)
- Database counterpart: [`supabase-data.md`](./supabase-data.md)
