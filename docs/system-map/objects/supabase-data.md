---
type: object
cluster: data
universe: live
review: inspected
reviewed-on: 2026-12-30
revision: 0011-backend-store
entity: supabase/migrations
implementation: Thirteen migrations define app tables, role setup, API fields, driver declines and run withdrawals, ping chat threads, private uploads, atomic stock operations, two-method delivery confirmation, chat broadcasts, atomic decline notices, order archiving, and ping and order change signals. A new database contains no sample accounts or business rows. The live project has not been provisioned or verified in this workspace.
---

# Supabase data

`supabase/migrations/` defines PostgreSQL and PostGIS tables, constraints, indexes, auth triggers, RLS policies, and private Storage. The API uses the service-role key for all business data. The web app does not access tables or Storage directly; it receives chat broadcasts and change signals over Realtime.

## Shape

- `0001_init.sql` defines users, pharmacies, medicines, inventory, pings, orders, chat messages, medication schedules, and audit logs.
- `0002_auth_link.sql` adds the user profile trigger for Supabase Auth.
- `0003_api_routes.sql` adds fields required by API routes, including pharmacy links, order delivery state, and reminder state.
- `0004_requested_role.sql` stores pharmacist and driver role requests for staff approval.
- `0005_backend_storage.sql` adds declined-driver IDs, a `ping_id` parent for ad-hoc chat threads, profile fields, and the private `medisina-uploads` bucket.
- `0006_driver_run_withdrawals.sql` stores pre-pickup withdrawal reasons and defines atomic accept/withdraw functions; accept creates the initial driver chat message in the same transaction.
- `0007_stock_reservation.sql` defines atomic stock functions: `create_order_with_stock` locks the shelf row and inserts the order with the decrement in one transaction, `reject_order_with_restock` releases the reservation with the status change, `adjust_stock_count` applies a delta, and `publish_stock` resolves or creates the catalog row and upserts the shelf row under an advisory lock on the medicine name. All four are `security definer`, granted only to `service_role`.
- `0008_delivery_confirmation.sql` adds request/confirmation timestamps and the `pin`/`app` method; the `app` path backs the legacy confirmation routes that no client calls (kept for compatibility, [ADR-0014](../../adr/0014-pin-only-delivery-confirmation.md)). It also defines `staff_release_stuck_driver_order`, a service-role-only manual operation that returns a step-3 run to the queue after physical recovery and inspection, and records the admin and reason in `audit_logs`.
- `0009_chat_realtime.sql` broadcasts each new chat message on a private per-thread topic and limits who may listen ([ADR-0015](../../adr/0015-realtime-chat-delivery.md)).
- `0010_driver_decline_notice.sql` atomically excludes the declining driver and inserts one notice in the shared order chat; retries do not duplicate the notice.
- `0011_live_pings.sql` signals ping changes and limits who may listen; `0013_live_orders.sql` does the same for orders and adds the rider queue topic ([ADR-0017](../../adr/0017-live-updates-by-change-signal.md)).
- `0012_order_archive.sql` adds `archived_at` to orders.
- Development walkthroughs use real accounts registered through Supabase Auth and real, staff-approved pharmacy records.
- Synthetic data is limited to unit-test fixtures and is not loaded by the app or database migrations.
- RLS is defense in depth. The service-role key bypasses RLS, so API handlers enforce ownership.
- Checked-in SQL is not an applied migration. The live database, Storage permissions, and API access checks remain unverified until a project is provisioned.

## Connected to

- **owns:** persisted records, constraints, auth profile creation, RLS, and private object storage.
- **owned-by:** product and privacy rules in the concept note and API authorization logic.
- **joins:** [`shared-contract.md`](./shared-contract.md) and [`api.md`](./api.md).
- **looks-like-but-is-not:** checked-in migrations define an empty application schema; they do not create user accounts or sample business records.

## If you change this

Add a numbered migration. Update `packages/shared`, API routes, API specs, system-map cards, and the tracker. Do not edit an applied migration. Review object access and signed URL ownership when changing Storage.

## See

- Source: [`supabase/migrations/`](../../../supabase/migrations/), [`apps/api/src/lib/supabase.ts`](../../../apps/api/src/lib/supabase.ts)
- Decisions: [ADR-0003](../../adr/0003-supabase.md), [ADR-0010](../../adr/0010-api-single-store.md)
