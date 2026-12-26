---
type: process
universe: live
review: inspected
reviewed-on: 2026-12-24
revision: 0011-atomic-stock
implementation: Customer, pharmacist, and driver PWAs use the order API for create, verify, decline, accept, pre-pickup withdrawal, and delivery steps. The web submits the PIN at step 4. Live Supabase behavior remains unverified.
consumes:
  - ../objects/shared-contract.md
  - ../objects/api.md
  - ../objects/supabase-data.md
produces:
  - ../objects/supabase-data.md
---

# Order lifecycle

The API owns order state from customer checkout through pharmacist review and driver delivery. The web store maps server responses to role-specific views.

## Steps

1. `POST /api/orders` calls `create_order_with_stock`, which locks the shelf row, re-checks availability, calculates the total on the server, inserts the order, and decrements `stock_count` in one transaction. The customer may upload a reseta image first; the order stores its private Storage path.
2. `GET /api/orders` returns role-scoped orders. Customers see their orders, pharmacists see orders for their botica, and drivers see the open queue and their own runs.
3. `POST /api/orders/:id/verify` lets the ordering botica verify or reject a pending order. A rejection stores its reason, returns the reserved units to the shelf in the same transaction, and posts a notice to the order's pharmacist chat.
4. A driver can call `POST /api/orders/:id/decline` for an open ticket. The order remains available to other drivers and disappears from the declining driver's queue.
5. `POST /api/orders/:id/accept` claims an available verified order and sets `delivery_step` to 1.
6. Acceptance also writes an initial driver-to-customer chat message in the same database transaction. Before pickup, the assigned driver may withdraw with a required reason; the transaction releases the order to the queue, excludes it from that driver's queue, and stores the reason.
7. The assigned driver advances through steps 2 (picked up), 3 (in transit), and 4 (delivered). Only step 4 requires the customer's four-digit PIN. Five incorrect attempts trigger a 30-second server lock.
8. The customer, pharmacist, and assigned driver can use their authorized order chat channels. Ping chat is a separate pharmacist and customer thread before an order exists.
9. Mutating requests pass through audit middleware. Check the live database before claiming the audit trail has been proven.

## If you change this

Update shared order schemas, migration fields, API state checks, customer and driver call sites, API specs, system-map cards, and tracker. Preserve the rule that the driver never receives the pickup PIN.

## See

- Objects: [`shared-contract.md`](../objects/shared-contract.md), [`api.md`](../objects/api.md), [`supabase-data.md`](../objects/supabase-data.md)
- Product rules: [`Medisina concept note.md`](../../../Medisina%20concept%20note.md)
- Source: [`apps/api/src/routes/orders.ts`](../../../apps/api/src/routes/orders.ts), [`apps/web/src/store/medisinaStore.tsx`](../../../apps/web/src/store/medisinaStore.tsx)
