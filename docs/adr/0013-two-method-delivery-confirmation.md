# ADR-0013: Customer app confirmation and PIN share delivery completion

- **Status:** Accepted, implemented in code; pending live-project verification
- **Date:** 2026-12-26

## Context

The delivery PIN cannot depend on SMS: Medisina does not send it, and a customer may not be able to receive or relay a code at the door. The customer already has an authenticated app and an order-scoped PIN. We need an app path that confirms the customer actually received the medicine while keeping the PIN fallback.

## Decision

- Keep the existing order statuses and delivery steps. An app-confirmation request is `status = dispatched`, `delivery_step = 3`, `confirmation_requested_at IS NOT NULL`, and `confirmed_at IS NULL`.
- The assigned driver requests confirmation through the API. The server persists a driver-to-customer chat nudge. Repeated calls during the active 15-minute window are idempotent; after expiry the driver can request again.
- Only the authenticated customer who owns the order can confirm receipt. A successful app confirmation sets `delivery_step = 4`, `status = delivered`, `confirmed_at`, and `confirmation_method = 'app'`.
- The existing step-4 PIN path sets the same final state with `confirmation_method = 'pin'`. Conditional updates make the PIN and app paths mutually exclusive.
- The driver polls only `GET /orders` every 10 seconds while a confirmation request is active. Polling stops on expiry, completion, or workspace unmount. The customer sees a request after opening or refreshing the app; chat is the nudge, not a push delivery guarantee.
- A stuck step-3 run can be released only through the service-role-only manual SQL function after the medicine has been physically returned and inspected. The function requires an admin account ID and records the reason in `audit_logs`.

## Consequences

- No SMS gateway, push service, new order status, or Realtime subscription is required.
- If the customer cannot access the app and cannot provide the PIN, the order stays at step 3. Staff must not record delivery without a customer confirmation.
- Live Supabase behavior, RLS assumptions, message delivery, and the recovery function remain unverified until a development project is provisioned.
- Staff recovery is an operational exception, not a third customer completion method. It cannot mark an order delivered.
