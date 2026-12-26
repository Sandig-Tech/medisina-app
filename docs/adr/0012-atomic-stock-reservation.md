# ADR-0012: Reserve and adjust stock inside the database

## Status

Accepted

## Context

Order creation read `stock_count`, checked the quantity, then inserted the order in separate statements. Two concurrent checkouts could both pass the check against the same count and oversell the shelf. Publication wrote the `medicines` catalog row and the `store_inventory` shelf row in separate requests, so a later failure left an earlier catalog write behind, and two simultaneous publishes of the same medicine name could create duplicate catalog rows. Quantity steppers sent an absolute count computed from the client's cached row, so two staff sessions overwrote each other's presses.

## Decision

Move each multi-row stock write into a `security definer` PostgreSQL function called only by the API's service-role client (migration `0007`), extending the pattern accepted in ADR-0011:

- `create_order_with_stock` locks the shelf row with `select ... for update`, re-checks availability, prices the order server-side, inserts it, and decrements `stock_count` in one transaction. The API maps the returned status to 404, 400, or 409.
- `reject_order_with_restock` cancels a `pending_verification` order and returns its reserved units to the shelf in the same transaction. The status guard makes a repeated rejection a no-op, so stock cannot be released twice.
- `adjust_stock_count` applies a signed delta, clamped at zero. The shared contract now accepts `stock_delta` instead of an absolute `stock_count`.
- `publish_stock` takes an advisory lock on the medicine name, resolves or creates the catalog row, upserts the shelf row, and assigns the `STK-XXXX` code in one transaction.

All four functions are granted to `service_role` and revoked from `public`, `anon`, and `authenticated`. The API keeps its role gates, ownership checks, zod validation, and audit hooks around every call.

## Consequences

- Concurrent checkouts serialize on the shelf row lock; the second caller sees the first order's decrement and fails cleanly with 409 instead of overselling.
- A failed publish leaves no partial catalog or inventory write, and duplicate publishes of the same name update one row instead of forking the catalog.
- Steppers can no longer clobber each other; the server's count is authoritative and the client refreshes from the returned row.
- Verify still does not restore stock — verification converts the reservation into the sale. Only rejection releases it.
- The functions need a provisioned Supabase project for live verification; local API tests cover routing, status mapping, and the delta contract against a fake Supabase.

## See

- [Stock and ping flow](../system-map/processes/stock-publish.md)
- [Order lifecycle](../system-map/processes/order-create-verify.md)
- [Migration 0007](../../supabase/migrations/0007_stock_reservation.sql)
- [ADR-0011, atomic driver run actions](0011-atomic-driver-run-actions.md)
