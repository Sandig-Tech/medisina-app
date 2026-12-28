# Medisina driver REST API specification

This reference describes the driver workflow implemented in `apps/api`, including the legacy customer-confirmation endpoints that no web client calls. It documents the current `/api` routes, not a proposed `/api/v1` contract. The server source and shared Zod schemas remain authoritative.

## Implementation status

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/orders` | List verified, unassigned orders the driver has not declined, plus their own active runs |
| `POST` | `/api/orders/{order_id}/accept` | Claim an available order (sets `dispatched`, `delivery_step: 1`) |
| `POST` | `/api/orders/{order_id}/decline` | Pass on an open queue ticket (records the driver in `declined_driver_ids`) |
| `POST` | `/api/orders/{order_id}/withdraw` | Release the driver's assigned run before pickup and retain the reason |
| `POST` | `/api/orders/{order_id}/request-confirmation` | Legacy: ask the customer who owns an in-transit order to confirm receipt in the app (no client calls this; kept for compatibility) |
| `POST` | `/api/orders/{order_id}/step` | Advance an assigned delivery to the next step (`2`, `3`, or `4`) |
| `POST` | `/api/orders/{order_id}/confirm` | Legacy: customer-only app confirmation for the customer's own order (no client calls this; kept for compatibility) |
| `GET` | `/api/messages` | Read an order's driver chat |
| `POST` | `/api/messages` | Send a message to an order's driver chat |

There is no separate driver queue, profile, or location endpoint: the queue and active-run summary are derived from `GET /api/orders`. The web driver interface calls these routes through the store — `refresh()` loads them on sign-in and actions update in-memory state after API success (ADR-0010).

## Driver UI behavior backed by this API

Recent driver interface updates reuse the routes and payloads documented here; they do not add or change API endpoints.

- `GET /api/orders` supplies both available tickets and the driver's assigned runs. The queue can filter available and active runs. When multiple runs are assigned, the Active trip and Chats views let the driver select an order and show compact order references; the full IDs remain unchanged. **Start Active Run** selects that order and opens Active trip locally; selecting a run does not write to the API.
- Each chat tab is scoped to one assigned order. Selecting a chat loads that order's existing `driver_to_customer` thread. The **Ask customer to have pickup PIN ready** button posts a preset message built by `buildPinRequestMessage` to that same thread; it is a normal chat message with a 30-second per-order cooldown (`PIN_REQUEST_COOLDOWN_SECONDS` in `apps/web/src/features/driver/constants.ts`).
- Before pickup, the Active trip view provides an icon-only withdrawal control that opens the reason flow for `POST /api/orders/{order_id}/withdraw`.
- Delivery completes only with the customer's PIN. The driver submits it through `POST /api/orders/{order_id}/step` with `step: 4`. The web client sends no app-confirmation requests and runs no confirmation-driven order polling; ordinary order and thread refreshes remain for data freshness. The customer sees the PIN on the active-order card and in the Rider Chat header as a client-side display only, never as a chat message. The displayed PIN-attempt count and local lockout are client-side feedback, not authoritative; the server's persisted lockout remains authoritative. The legacy `request-confirmation` and `confirm` routes below still exist for compatibility, but no shipped client calls them.

## Conventions

- **Base path:** `/api`. For local development, the API listens on `http://localhost:8787`; the web dev server proxies `/api`.
- **Authentication:** Send a Supabase access token in `Authorization: Bearer <access_token>`.
- **Content type:** Send JSON for request bodies.
- **Role:** Accept, decline, and delivery-step actions require the authenticated user to have the `driver` role. The order list is role-scoped. Order and chat access use the authenticated user ID from the token, not an ID in the request body.
- **Responses:** Success bodies are plain JSON objects. Errors use `{ "error": "message", "code": "CODE" }`. Responses include an `x-request-id` header.
- **Identifiers:** `order_id` and message IDs are UUIDs.

The API does not wrap success responses in a `data` or `meta` object.

## Driver role approval

Registration does not grant the `driver` role. The sign-up flow stores a driver request in `requested_role` while `users.role` remains `customer`. Staff must approve the request by updating `users.role` before driver-only order actions are available. Until then, those actions return `403 FORBIDDEN`. If the API cannot find a public user profile, its auth middleware logs a warning and treats the account as a customer.

## Order lifecycle

| Delivery step | Status | Meaning |
| ---: | --- | --- |
| `1` | `pending_verification` → `verified` → `dispatched` | Initial step: awaiting pharmacist review, then in the open queue; accepting keeps step `1` and sets `dispatched` (claimed) |
| `2` | `dispatched` | Driver picked the order up at the botica |
| `3` | `dispatched` | Driver is in transit to the drop-off |
| `4` | `delivered` | Driver verified the customer's 4-digit PIN |

The API allows one step per request: `POST /orders/{order_id}/step` accepts only the next step (`2`, `3`, or `4`), and only for an order in `dispatched` status that the caller owns. A driver must accept an order before advancing it. The legacy route `POST /orders/{order_id}/confirm` can also complete step 4 for the order owner after the driver requested confirmation, but no shipped client calls it. Conditional updates prevent both methods completing the same order.

## List available and assigned orders

```http
GET /api/orders
Authorization: Bearer <access_token>
```

Optionally filter by a valid order status:

```http
GET /api/orders?status=verified
```

Valid statuses are `draft`, `pending_verification`, `verified`, `dispatched`, `delivered`, and `cancelled`. The driver result includes verified orders without an assigned driver and orders assigned to the authenticated driver. Orders the driver previously declined (recorded in `declined_driver_ids`) are excluded from both groups. Results are ordered newest first. A valid `status` filter applies to both groups. An unrecognized status is currently ignored rather than rejected.

The response is `{ "orders": [...] }`. Each item is a database order row with `pharmacies`, `users`, and `store_inventory` (with embedded `medicines`) relation data. The driver response omits `pickup_pin`, `pin_attempts`, and `pin_locked_until`.

```json
{
  "orders": [
    {
      "id": "00000000-0000-4000-8000-000000000001",
      "order_number": "#MDS-00001",
      "user_id": "00000000-0000-4000-8000-000000000002",
      "pharmacy_id": "00000000-0000-4000-8000-000000000003",
      "driver_id": null,
      "status": "verified",
      "delivery_step": 1,
      "patient_name": "<patient name>",
      "dropoff_address": "Sayre Highway, Bukidnon",
      "store_inventory": {
        "unit_price": 45,
        "medicines": {
          "generic_name": "Amlodipine",
          "brand_name": "Amlocard",
          "dosage_strength": "5mg",
          "form": "Tablet"
        }
      },
      "pharmacies": {
        "name": "Test Botica",
        "address": "Sayre Highway"
      },
      "users": {
        "name": "Test Customer"
      }
    }
  ]
}
```

The list currently returns database rows with only the three PIN-related fields above removed (`declined_driver_ids` is included). It is not a versioned driver response type. Review any sensitive order columns before relying on this response in a production client.

## Accept an order

```http
POST /api/orders/{order_id}/accept
Authorization: Bearer <access_token>
```

The request has no required body. The server assigns the authenticated driver, changes the order to `dispatched`, and sets `delivery_step: 1` (claimed). The rider then advances `2` (picked up) → `3` (in transit) → `4` (delivered, customer PIN) through `POST /api/orders/{order_id}/step`. A conditional database update ensures that only one driver can claim an available order.

On success, the response is `{ "order": <order row> }`. The response omits `pickup_pin`, `pin_attempts`, and `pin_locked_until`. The acceptance transaction also inserts the initial driver-to-customer message; it is visible in the order chat when loaded.

If another driver has claimed the order or it is no longer `verified`, the API returns `409` with code `NOT_AVAILABLE`.

## Decline an order

```http
POST /api/orders/{order_id}/decline
Authorization: Bearer <access_token>
```

The request has no required body. The order must still be in the open queue (`verified` with no assigned driver); otherwise the API returns `409` with code `BAD_STATE`. The server appends the authenticated driver to the order's `declined_driver_ids`, so the ticket stops appearing in that driver's `GET /api/orders` list while remaining available to every other rider. In the same database transaction, it writes a notice to the shared `pharmacist_to_customer` order thread: “A rider passed on this delivery. Your order remains open while another rider is sought.” The notice is visible to the customer and the order's pharmacy; it does not claim the order was cancelled.

Declining is idempotent: the response is `{ "order": { "id": "<order_id>" } }` both for a fresh decline and for a repeat call from the same driver. A repeated request does not create another chat notice. This is an in-app chat notice, not an operating-system push notification.

## Withdraw an active run

```http
POST /api/orders/{order_id}/withdraw
Authorization: Bearer <access_token>
Content-Type: application/json
```

Request body:

```json
{ "reason": "Vehicle issue" }
```

`reason` is required, trimmed, and limited to 300 characters. The authenticated driver can withdraw only their own `dispatched` run while `delivery_step` is 1 (before pickup). The atomic database operation returns the order to `verified`, clears its driver assignment, hides it from the withdrawing driver's queue, and stores the reason in `driver_run_withdrawals`. It returns `{ "order": <order row> }` on success, or `409 WITHDRAW_NOT_ALLOWED` when the run has already been picked up, completed, reassigned, or otherwise changed state. The response omits PIN fields.

## Request customer app confirmation (legacy)

> Legacy — no client calls this endpoint; it is kept for compatibility. The web client requests no app confirmation and does not poll for one.

```http
POST /api/orders/{order_id}/request-confirmation
Authorization: Bearer <driver_access_token>
```

The request has no body. Only the assigned driver can request confirmation, and only while the order is dispatched at step 3 and not already confirmed. The server sets `confirmation_requested_at` and inserts a `driver_to_customer` message asking the customer to confirm receipt in the app. A repeated request during the current 15-minute window returns the existing request without adding another message. Once expired, the driver can request again, which starts a new 15-minute window and sends a new nudge. The driver response omits PIN fields.

The customer sees the request after opening or refreshing the app; push is not implemented, though an open chat receives the nudge message live. The driver polls `GET /api/orders` every 10 seconds while the request is pending and stops polling after expiry, completion, or workspace close.

## Confirm delivery in the customer app (legacy)

> Legacy — no client calls this endpoint; it is kept for compatibility. Delivery completes only through the driver's PIN submission to `POST /api/orders/{order_id}/step`.

```http
POST /api/orders/{order_id}/confirm
Authorization: Bearer <customer_access_token>
```

The request has no body. Only the authenticated owner of the order can confirm. The order must be dispatched at step 3 with a current driver request less than 15 minutes old. Success sets `delivery_step: 4`, `status: delivered`, `confirmed_at`, and `confirmation_method: "app"`, and clears PIN lockout state. Repeating a successful app confirmation is idempotent and returns the already-confirmed result. The response contains only order ID, status, step, confirmation timestamp, and method.

If the request expired, the endpoint returns `409 CONFIRMATION_EXPIRED`; ask the driver to request again. An order without a request returns `409 CONFIRMATION_NOT_REQUESTED`. If another confirmation path completes first, the conditional update returns `409 BAD_STATE`.

## Advance a delivery

```http
POST /api/orders/{order_id}/step
Authorization: Bearer <access_token>
Content-Type: application/json
```

Request body:

```json
{
  "step": 2,
  "pin": "1234"
}
```

`step` must be `2`, `3`, or `4`, and it must be exactly one ahead of the order's current `delivery_step` (`409 BAD_TRANSITION` otherwise). The driver can advance only their assigned order, and only while its status is `dispatched`.

- Send `step: 2` (picked up) or `step: 3` (in transit). No PIN is required; any `pin` sent for these steps is ignored.
- Send `step: 4` (delivered) with the customer's four-digit `pin`. The route requires the PIN for this step (`400 VALIDATION` when missing); the shared request schema marks the field optional but constrains it to four digits when present. On success, it also sets `confirmed_at` and `confirmation_method: "pin"`.

On success, the response is `{ "order": <order row> }`. It omits `pickup_pin`, `pin_attempts`, and `pin_locked_until`.

The route sets a 30-second lock when it observes the fifth incorrect attempt, then resets the counter. A wrong PIN returns `403 BAD_PIN`; an active lock returns `429 PIN_LOCKED`. The server does not log the PIN value. The attempt count update is not atomic, so concurrent incorrect requests can race. Do not rely on this lockout as a concurrency-safe security control.

## Read driver chat

```http
GET /api/messages?order_id={order_id}&channel=driver_to_customer
Authorization: Bearer <access_token>
```

Both query parameters are required. The order must exist, and the authenticated driver must be assigned to it. Admins can also access the thread. `GET /messages` also accepts `ping_id` in place of `order_id` (exactly one of the two must be present), but stock-ping threads exist only on the `pharmacist_to_customer` channel and drivers have no access to them. Messages are returned oldest first, capped at the newest 200; the response includes `oldest_reached` (false when older history exists beyond the page):

```json
{
  "messages": [
    {
      "id": "00000000-0000-4000-8000-000000000004",
      "order_id": "00000000-0000-4000-8000-000000000001",
      "sender_id": "00000000-0000-4000-8000-000000000005",
      "channel": "driver_to_customer",
      "message": "I have picked up your order.",
      "sent_at": "2026-12-23T05:00:00Z"
    }
  ],
  "oldest_reached": true
}
```

The shared channel enum also includes `pharmacist_to_customer`, but drivers cannot read or write that channel. Admins can access either channel.

## Send a driver chat message

```http
POST /api/messages
Authorization: Bearer <access_token>
Content-Type: application/json
```

Request body:

```json
{
  "order_id": "00000000-0000-4000-8000-000000000001",
  "channel": "driver_to_customer",
  "message": "I have picked up your order."
}
```

The message must contain 1 to 1000 characters after trimming. The body carries exactly one thread identifier — `order_id` (driver threads) or `ping_id` — plus the `channel`. The order must exist, and the authenticated driver must be assigned to it. Admins can also write to the thread. The server sets `sender_id` from the authenticated session.

Success returns `201 Created` with `{ "message": <message row> }`.

## Errors

| Status | Codes | Meaning |
| ---: | --- | --- |
| `400` | `VALIDATION` | Invalid JSON, query parameters, or request fields |
| `401` | `UNAUTHENTICATED` | Missing or invalid bearer token |
| `403` | `FORBIDDEN`, `BAD_PIN` | Role or order access denied, or pickup PIN is incorrect |
| `404` | `NOT_FOUND` | Order does not exist, or the caller is not its owner/assigned driver |
| `409` | `NOT_AVAILABLE`, `BAD_STATE`, `BAD_TRANSITION`, `WITHDRAW_NOT_ALLOWED`, `CONFIRMATION_NOT_REQUESTED`, `CONFIRMATION_EXPIRED` | Order is unavailable or action is invalid for its current state |
| `429` | `PIN_LOCKED` | Too many incorrect pickup PIN attempts |
| `500` | `DB_ERROR`, `INTERNAL` | Database or unexpected server error |
| `503` | `AUTH_UNAVAILABLE` | Supabase authentication is not configured |

Not every endpoint returns every error. Each response body follows the common `{ "error": "message", "code": "CODE" }` shape.

## Source of truth

- [`apps/api/src/routes/orders.ts`](../apps/api/src/routes/orders.ts)
- [`apps/api/src/routes/messages.ts`](../apps/api/src/routes/messages.ts)
- [`apps/api/src/lib/access.ts`](../apps/api/src/lib/access.ts)
- [`apps/api/src/middleware/auth.ts`](../apps/api/src/middleware/auth.ts)
- [`packages/shared/src/schemas.ts`](../packages/shared/src/schemas.ts)
- [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql)
- [`supabase/migrations/0002_auth_link.sql`](../supabase/migrations/0002_auth_link.sql)
- [`supabase/migrations/0003_api_routes.sql`](../supabase/migrations/0003_api_routes.sql)
- [`supabase/migrations/0004_requested_role.sql`](../supabase/migrations/0004_requested_role.sql)
- [`supabase/migrations/0005_backend_storage.sql`](../supabase/migrations/0005_backend_storage.sql) (checkout fields, `declined_driver_ids`, chat `ping_id`)
- [`supabase/migrations/0006_driver_run_withdrawals.sql`](../supabase/migrations/0006_driver_run_withdrawals.sql) (withdrawal history and atomic accept/withdraw)
- [`supabase/migrations/0008_delivery_confirmation.sql`](../supabase/migrations/0008_delivery_confirmation.sql) (legacy two-method confirmation schema and audited manual stuck-run release; kept for compatibility)
