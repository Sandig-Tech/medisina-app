# ADR-0007: Ownership is checked in the API; order rules live server-side

- **Status:** Proposed — implemented in code; pending team review
- **Date:** 2026-12-21

## Context
The API uses the Supabase service-role client, which bypasses RLS ([ADR-0003](./0003-supabase.md)). RLS policies therefore do not protect API writes, and every route that touches another user's rows has to enforce access itself.

## Decision
- **Ownership checks in code.** `apps/api/src/lib/access.ts` holds `isPharmacyStaff` and `canUseThread`. Pharmacist routes use `requirePharmacy`. Customers are filtered by `user_id`, riders by `driver_id`, and pharmacists by `pharmacy_id`.
- **Flat routes that follow the shared schemas** (`/orders`, `/stock`, `/pings`, `/messages`, `/reminders`, `/pharmacies/me`, `/me`). The `/pharmacist/*` paths in `docs/pharmacist-api-spec.md` are the longer-term contract; that file maps the two.
- **Conditional updates for state changes** (`.eq('status', …)`): verify, rider accept, ping respond, and delivery steps return `409` when two people act at once, instead of applying twice.
- **Server-side pricing.** `POST /orders` computes the total from `store_inventory.unit_price`, applies the 20% Senior/PWD estimate, and checks stock. Stock is checked but not reserved or decremented.
- **Order lifecycle.** `pending_verification` → `verified` (or `cancelled` with a reason and a chat notice) → `dispatched` when a driver accepts at step 1 → step 2 pickup → step 3 in transit → step 4 `delivered`, which needs the customer PIN. Steps go one at a time, and only the assigned driver can advance.
- **Pickup PIN.** Riders never receive `pickup_pin`. Five wrong PINs lock the order for 30 seconds (`pin_attempts`, `pin_locked_until`). The PIN is never logged.

ADR-0013 adds customer app confirmation as an alternate step-4 completion method. The customer must own the order and have an active driver request; both app and PIN completion use conditional updates. The driver still never receives `pickup_pin`.

## Why
Putting these rules in TypeScript next to the routes keeps them readable and testable, and keeps the safety gates (Rx verification, PIN handoff) out of the UI, where hiding a button is not authorization.

## Consequences
- Every new route must call the ownership helpers. Forgetting is a data leak, and no automated tests cover this yet.
- The PIN lock is per order, not per rider or IP.
- Open for team discussion: which step needs the PIN, and when stock is reserved.
