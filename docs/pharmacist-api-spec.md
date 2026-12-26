# Medisina — 1.2 Pharmacist Interface REST API Specification (`v1`)

Language-agnostic REST contract aligned with the **Medisina Concept Note** (FDA Advisory No. 2019-154 & RA 10173) and the pharmacist interface (`Inventory`, `Orders`, `Prescriptions`, and per-customer `Chat`). The Demand Guide is hidden until it has an approved data source.

---

## Implementation status (2026-12-23)

This document includes the target contract and the implemented paths. `apps/api` implements some operations under different paths and without the envelope below. Source code wins where they differ (`apps/api/src/routes/`); see [`ADR-0007`](./adr/0007-api-ownership-and-order-rules.md) for why the routes are flat. The web store calls these routes for every list and mutation — the API is the single store ([ADR-0010](./adr/0010-api-single-store.md)).

| Spec endpoint | Implemented as | Notes |
| :--- | :--- | :--- |
| `GET /pharmacist/profile` | `GET /api/pharmacies/me` | Includes `sms_fallback_active`, `lat`, `lng` |
| `PATCH /pharmacist/sms-fallback` | `PATCH /api/pharmacies/me` | Body `{ "sms_fallback_active": boolean }` |
| — (not in sections 1/4) | `GET /api/me`, `PATCH /api/me` | Signed-in user profile (`name`, `phone`, `address`, `caregiver_name`, role, linked botica); `PATCH` takes any subset of the four profile fields |
| `GET /pharmacist/inventory` | `GET /api/stock?q=` | Matches generic and brand names. Pharmacist results are scoped to the caller's linked verified botica; customer results span verified boticas. Rows embed `pharmacies` and `medicines`. Drivers are denied stock reads. |
| `POST /pharmacist/inventory` | `POST /api/stock` | Requires a positive integer `stock_count` and positive `unit_price`. Calls the `publish_stock` database function, which resolves `med_name` to a `medicines` row (creating or updating it from `generic_name`, `brand_name`, `dosage_form`, `rx_required`), upserts on `(pharmacy_id, medicine_id)`, stores `packaging_unit`, `expires_at`, `batch_number`, `reorder_threshold`, and assigns an `STK-XXXX` shelf code in one transaction, then returns the saved row with its pharmacy and medicine. `attach_to_reminders` is ignored. |
| `POST /pharmacist/inventory/photo` | `POST /api/uploads` (`kind=stock-photos`) | Multipart `file`; returns the storage path to pass as `photo_url`. No OCR suggestion; read back with `GET /api/uploads?path=` |
| `PATCH /pharmacist/inventory/{id}/quantity` | `PATCH /api/stock/:id` | Body takes `stock_delta` (a non-zero integer the server applies to the stored count, clamped at zero), `unit_price`, `recommended_dosage`; re-stamps `confirmed_at`. Absolute counts are rejected. |
| `GET /pharmacist/demand-guide` | not implemented | Hidden in the web app until an approved source supplies demand data. |
| `GET /pharmacist/orders`, `GET /pharmacist/prescriptions` | `GET /api/orders?status=` | Role-scoped list; no `search` or `sort`; rows embed `store_inventory` + `medicines` and carry the checkout fields (`patient_name`, `caregiver_name`, `contact_phone`, `dropoff_address`, `payment_note`, `rx_image_url`) |
| `GET /pharmacist/stock-requests` | `GET /api/pings?status=` | Role-scoped list; no `search` or `sort`; embeds `users(name, address)` so `patient_location` is the customer's saved address |
| `POST .../stock-requests/{id}/confirm` and `/pass` | `POST /api/pings/:id/respond` | Body `{ "status": "confirmed" \| "passed" }`; no PostGIS re-routing on pass; no optional `stock_count`; confirming re-stamps `store_inventory.confirmed_at` |
| `POST .../prescriptions/{id}/verify` and `/reject` | `POST /api/orders/:id/verify` | Body `{ "verified": boolean, "reason"?: string }` (reason required to reject); no `pharmacist_prc_id`; a rejection posts a chat notice and releases the order's reserved stock in the same transaction |
| `GET .../prescriptions/{id}/image` | `GET /api/uploads?path=` | Exchanges the order's `rx_image_url` storage path for a 1-hour signed URL; role-based access (uploader, ordering botica's staff, assigned rider, admin) |
| `GET`/`POST .../customers/{id}/messages` | `GET`/`POST /api/messages` | Keyed by `order_id` + `channel` (or `ping_id` + `channel` for a stock request's thread), not by customer |
| — (not in sections 1/4) | `POST /api/reminders`, `POST /api/reminders/:id/toggle` | A pharmacist can attach a reminder to a patient who has orders at their botica; the toggle sets `taken_at` (taken) or `snoozed_until` (snoozed) |

Differences from sections 1 and 4:

- **Paths:** `/api/...` flat routes, not `/api/v1/pharmacist/...`.
- **Envelope:** success bodies are plain objects (`{ "order": ... }`, `{ "items": [...] }`); errors are `{ "error": "...", "code": "..." }`. There is no `data`/`meta`/`error` wrapper. The request id is the `x-request-id` response header.
- **IDs:** database defaults are UUIDv4, not UUIDv7.
- **Extra codes:** `409` conflicts use codes such as `BAD_STATE`, `ALREADY_ANSWERED`, `NOT_AVAILABLE`; wrong delivery PINs return `403 BAD_PIN` and a locked order `429 PIN_LOCKED`; uploads return `413 TOO_LARGE` (> 5 MB) and `415 UNSUPPORTED_TYPE` (not JPEG/PNG/WebP/HEIC). `PDEA_S2_RESTRICTED` is not implemented.
- **Role guard:** pharmacist routes require `users.role = 'pharmacist'` with a linked botica that has `is_verified = true` (`403 NO_PHARMACY` otherwise), as in section 1.

---

## 1. Conventions & Envelope

- **Base URL:** `/api/v1`
- **Content-Type:** `application/json` (except image upload: `multipart/form-data`)
- **Authentication:** `Authorization: Bearer <jwt>`
- **Role Guard:** `users.role == "pharmacist"` AND `pharmacies.is_verified == true`
- **Naming:** `snake_case` JSON keys (maps 1:1 to PostgreSQL columns and parses cleanly in Python, Go, C#, Java, TS)
- **Timestamps:** ISO-8601 UTC string (`"2026-12-18T14:30:00Z"`)
- **IDs:** `UUIDv4` for identity/customer/user records; `UUIDv7` for operational/transactional records (`stock_items`, `orders`, `messages`, `audit_logs`)

### Standard Response Envelope
```json
{
  "data": {},
  "meta": {
    "timestamp": "2026-12-18T14:30:00Z",
    "request_id": "01947a2c-8b10-7c21-9a14-001122334455"
  },
  "error": null
}
```

### Standard Error Envelope
```json
{
  "data": null,
  "meta": {
    "timestamp": "2026-12-18T14:30:00Z",
    "request_id": "01947a2c-8b10-7c21-9a14-001122334455"
  },
  "error": {
    "code": "PDEA_S2_RESTRICTED",
    "message": "PDEA S-2 controlled drugs are excluded under FDA Advisory No. 2019-154.",
    "details": {}
  }
}
```

---

## 2. Core Data Objects & Attributes

### 2.1 `PharmacyProfile`
| Attribute | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | `string (uuid)` | Yes | Pharmacy identifier |
| `name` | `string` | Yes | Botica name (e.g., `"Botica San Jose"`) |
| `address` | `string` | Yes | Physical address along Sayre Hwy |
| `fda_lto_number` | `string` | Yes | FDA License to Operate (e.g., `"FDA LTO-RX-10248"`) |
| `pharmacist_prc_id` | `string` | Yes | Assigned RPh PRC license number |
| `is_verified` | `boolean` | Yes | FDA/LTO verification flag |
| `sms_fallback_active` | `boolean` | Yes | Whether low-signal SMS fallback is active |

### 2.2 `StockItem`
| Attribute | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | `string (uuid)` | Yes | Internal inventory record ID (`UUIDv7`) |
| `stock_code` | `string` | Yes | Unique display SKU (e.g., `"STK-1001"`) |
| `pharmacy_id` | `string (uuid)` | Yes | Owning pharmacy ID |
| `medicine_id` | `string (uuid)` | No | Linked PNDF `medicines.id` |
| `med_name` | `string` | Yes | Display name & strength |
| `generic_name` | `string` | Yes | Generic name (Generics Act of 1988) |
| `brand_name` | `string \| null` | No | Optional brand name |
| `dosage_form` | `enum` | Yes | `"Tablet" \| "Capsule" \| "Syrup" \| "Suspension" \| "Sachet" \| "Inhaler"` |
| `packaging_unit` | `enum` | Yes | `"Per Tab/Cap" \| "Per Blister/Banig" \| "Per Box" \| "Per Bottle"` |
| `rx_required` | `boolean` | Yes | `true` = Rx only, `false` = OTC |
| `stock_count` | `integer (>= 0)` | Yes | Current shelf quantity |
| `unit_price` | `number (decimal)` | Yes | Price in PHP (`₱`) |
| `reorder_threshold` | `integer (>= 1)` | Yes | Low-stock alert threshold (default `15`) |
| `recommended_dosage` | `string` | Yes | Dosing instructions for patient reminders |
| `expiry_date` | `string (YYYY-MM-DD) \| null` | No | FEFO expiry date (stored in `store_inventory.expires_at`) |
| `batch_number` | `string \| null` | No | Manufacturer batch/lot number |
| `photo_url` | `string (url) \| null` | No | Storage path or URL of the shelf photo (resolve private paths with `GET /uploads`) |
| `status` | `enum` | Yes | `"confirmed" \| "low"` |
| `expires_at` | `string (iso8601)` | Yes | Freshness TTL for `"Confirmed X min ago"` (stored in `store_inventory.confirmed_at`) |
| `updated_at` | `string (iso8601)` | Yes | Last stock update timestamp |

### 2.3 `TrendingMedicine` (PNDF FSN Demand Guide)
| Attribute | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `rank` | `integer (1..20)` | Yes | Velocity rank (`1` = most used) |
| `tier` | `enum` | Yes | `"Tier 1" \| "Tier 2" \| "Tier 3" \| "Tier 4"` |
| `tier_label` | `string` | Yes | `"Daily Critical" \| "High-Volume" \| "Steady Velocity" \| "Specialized"` |
| `generic_name` | `string` | Yes | PNDF generic name |
| `strength_form` | `string` | Yes | Standard strength & form |
| `dosage_form` | `string` | Yes | Form enum value |
| `common_reference` | `string` | Yes | Common local brand reference |
| `category` | `string` | Yes | Therapeutic category |
| `rx_required` | `boolean` | Yes | Rx vs. OTC flag |
| `recommended_safety_stock` | `integer` | Yes | Suggested minimum shelf quantity |
| `current_stock_count` | `integer` | Yes | Live count in current pharmacy (`0` if out) |
| `stock_state` | `enum` | Yes | `"ok" \| "low" \| "out"` |

### 2.4 `StockRequest` *(Stock Pings)*
| Attribute | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | `string (uuid)` | Yes | Request ID (`UUIDv7`) |
| `customer_id` | `string (uuid)` | Yes | Customer's user id |
| `customer_name` | `string` | Yes | Customer display name (`users.name`) |
| `pharmacy_id` | `string (uuid)` | Yes | Target pharmacy ID |
| `stock_item_id` | `string (uuid) \| null` | No | Referenced `StockItem.id` |
| `med_label` | `string` | Yes | Requested medicine & qty (e.g., `"Losartan 50mg (30 tabs)"`) |
| `patient_location` | `string` | Yes | The customer's saved address (`users.address`); `"Location not shared"` when empty |
| `status` | `enum` | Yes | `"pending" \| "confirmed" \| "passed"` |
| `created_at` | `string (iso8601)` | Yes | Used for `latest` / `oldest` sorting |
| `responded_at` | `string (iso8601) \| null` | No | Timestamp of pharmacist reply (`<5m` SLA); stored as `answered_at` |

### 2.5 `PrescriptionOrder` *(Pre-Orders & Prescriptions)*
| Attribute | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | `string (uuid)` | Yes | Order ID (`UUIDv7`) |
| `order_number` | `string` | Yes | Human-readable code (e.g., `"#MDS-4082"`) |
| `customer_id` | `string (uuid)` | Yes | Customer's user id |
| `patient_name` | `string` | Yes | Patient full name |
| `caregiver_name` | `string \| null` | No | Caregiver / watcher name |
| `contact_phone` | `string` | Yes | Contact number collected at checkout |
| `dropoff_address` | `string` | Yes | Delivery address collected at checkout |
| `pharmacy_id` | `string (uuid)` | Yes | Fulfilling pharmacy ID |
| `driver_id` | `string (uuid) \| null` | No | Assigned rider ID once dispatched |
| `med_summary` | `string` | Yes | Ordered medicine & quantity |
| `total_price` | `number (decimal)` | Yes | Net total in PHP (`₱`) |
| `senior_discount_applied` | `boolean` | Yes | 20% Senior/PWD estimate flag |
| `payment_note` | `string` | Yes | Counter / COD terms |
| `doctor_info` | `string` | Yes | Prescribing MD, PRC #, date |
| `rx_image_url` | `string (url) \| null` | No | Storage path of the uploaded reseta; served as a 1-hour signed URL via `GET /uploads` (RA 10173) |
| `rx_status` | `enum` | Yes | `"needs_verification" \| "verified" \| "rejected"` |
| `rejection_reason` | `string \| null` | No | Populated when `rx_status == "rejected"` |
| `pickup_pin` | `string` | Yes | 4-digit customer PIN; checked only at delivery step 4 and never returned to riders (driver reads omit it) |
| `delivery_step` | `integer (1..4)` | Yes | `1`=Awaiting review / claimed, `2`=Picked up, `3`=In transit, `4`=Delivered (customer PIN required) |
| `created_at` | `string (iso8601)` | Yes | Used for `oldest` / `latest` sorting |

### 2.6 `ChatMessage`
| Attribute | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | `string (uuid)` | Yes | Message ID (`UUIDv7`) |
| `sender_id` | `string (uuid)` | Yes | Sending user id, taken from the JWT |
| `order_id` | `string (uuid) \| null` | No | Order thread id — exactly one of `order_id` / `ping_id` is set |
| `ping_id` | `string (uuid) \| null` | No | Stock-ping thread id (the ad-hoc conversation before an order exists) |
| `channel` | `enum` | Yes | `"pharmacist_to_customer" \| "driver_to_customer"` (strictly isolated; ping threads use the pharmacist channel) |
| `message` | `string` | Yes | Message body (max 1000 chars) |
| `sent_at` | `string (iso8601)` | Yes | UTC timestamp |

---

## 3. REST Endpoints

### 3.1 Account & Pharmacy Profile
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/me` | Fetch the signed-in user's profile → `{ "user": { id, name, email, role, requested_role, phone, address, caregiver_name, pharmacy } }` |
| `PATCH` | `/me` | Update profile fields `{ name?, phone?, address?, caregiver_name? }` (at least one) → `{ "user": ... }` |
| `GET` | `/pharmacist/profile` | Fetch authenticated `PharmacyProfile` |
| `PATCH` | `/pharmacist/sms-fallback` | Toggle SMS fallback `{ "sms_fallback_active": true }` |

### 3.2 Inventory & Picture-to-Stock
| Method | Endpoint | Query / Body | Returns |
| :--- | :--- | :--- | :--- |
| `GET` | `/pharmacist/inventory` | `?search=<generic-or-brand-name>` | `StockItem[]` (each row embeds `pharmacies` and `medicines`) |
| `POST` | `/pharmacist/inventory` | Publish payload: `med_name`, positive `stock_count`, positive `unit_price`, `dosage`, catalog fields (`generic_name`, `brand_name`, `dosage_form`, `packaging_unit`, `rx_required`, `expires_at`, `batch_number`, `reorder_threshold`) + `attach_to_reminders: boolean` (ignored) | `201 Created` (`{ "item": ... }` with a server-assigned `STK-XXXX` `stock_code`) |
| `POST` | `/pharmacist/inventory/photo` | `multipart/form-data` (`file`, `kind=stock-photos`) | `201 Created` `{ "path": "stock-photos/<pharmacy_id>/<uuid>.jpg" }` (no OCR suggestion) |
| `GET` | `/uploads?path=` *(implemented path)* | `?path=<storage path>` | `200 OK` `{ "url": "...", "expires_in": 3600 }` (1-hour signed URL; also resolves reseta images) |
| `PATCH` | `/pharmacist/inventory/{stock_id}/quantity` | `{ "stock_delta": -1 }` (non-zero integer; applied server-side) or `{ "unit_price": 42 }` / `{ "recommended_dosage": "..." }` | `200 OK` (`{ "item": ... }`) |
| `GET` | `/pharmacist/demand-guide` | `?filter=all\|missing\|top&search=<q>` | `TrendingMedicine[]` (ranked `1..20`) |

### 3.3 Orders — Pre-Orders & Stock Requests
| Method | Endpoint | Query / Body | Returns |
| :--- | :--- | :--- | :--- |
| `GET` | `/pharmacist/orders` | `?search=<q>&sort=latest\|oldest&status=all\|pending\|verified\|unverified` | `PrescriptionOrder[]` |
| `GET` | `/pharmacist/stock-requests` | `?search=<q>&sort=latest\|oldest&status=all\|pending\|confirmed\|unconfirmed` | `StockRequest[]` |
| `POST` | `/pharmacist/stock-requests/{request_id}/confirm` | `{ "stock_count": 30 }` *(optional)* | `200 OK` (`StockRequest`) + refreshes `store_inventory.expires_at` |
| `POST` | `/pharmacist/stock-requests/{request_id}/pass` | `{}` | `200 OK` (`StockRequest`) + triggers PostGIS nearest-next-botica routing |

### 3.4 Prescriptions (*Reseta* Pre-Screening)
| Method | Endpoint | Query / Body | Returns |
| :--- | :--- | :--- | :--- |
| `GET` | `/pharmacist/prescriptions` | `?search=<q>&sort=oldest\|latest&status=all\|pending\|verified\|unverified` | `PrescriptionOrder[]` |
| `GET` | `/pharmacist/prescriptions/{order_id}/image` | — | `GET /uploads?path=<order.rx_image_url>` → `200 OK` `{ "url": "...", "expires_in": 3600 }` (1-hour signed URL; access limited to the uploader, this botica's staff, the assigned rider, and admins) |
| `POST` | `/pharmacist/prescriptions/{order_id}/verify` | `{ "pharmacist_prc_id": "0051290" }` | `200 OK` (`PrescriptionOrder`, `rx_status = "verified"`) + queues rider ticket + logs `audit_logs` |
| `POST` | `/pharmacist/prescriptions/{order_id}/reject` | `{ "reason": "Illegible reseta \| Out of stock \| PDEA S-2 Controlled (Excluded — FDA Adv. 2019-154)" }` | `200 OK` (`PrescriptionOrder`, `rx_status = "rejected"`) + removes queued rider ticket + posts notice to customer chat + logs `audit_logs` |

### 3.5 Per-Customer Pharmacist Chat

Threads are keyed `order:<id>:pharmacist_to_customer` (one per order) or `ping:<id>` (one per stock request, before any order exists); `apps/web/src/store/mappers.ts` owns these keys (`threadKey` / `threadQuery`). Ping threads are usable by the patient who opened the ping, staff of that botica, and admins — riders have no access to them.

| Method | Endpoint | Query / Body | Returns |
| :--- | :--- | :--- | :--- |
| `GET` | `/pharmacist/customers/{customer_id}/messages` | `?order_id=<uuid>&channel=pharmacist_to_customer`, or `?ping_id=<uuid>&channel=pharmacist_to_customer` (exactly one of `order_id` / `ping_id`) | `{ "messages": ChatMessage[], "oldest_reached": boolean }` — newest 200, oldest first |
| `POST` | `/pharmacist/customers/{customer_id}/messages` | `{ "order_id": "...", "channel": "pharmacist_to_customer", "message": "Generic equivalent available" }`, or the same with `ping_id` instead of `order_id` | `201 Created` (`ChatMessage`; `sender_id` from the JWT) |

---

## 4. HTTP Status Codes

| Code | Meaning |
| :---: | :--- |
| `200` | Success (read / update / action) |
| `201` | Resource created (`StockItem`, `ChatMessage`) |
| `400` | Malformed JSON or invalid query parameter |
| `401` | Missing or expired JWT |
| `403` | User is not a verified `pharmacist` for this `pharmacy_id` (RLS violation) |
| `404` | Stock item, request, order, or customer not found |
| `409` | State conflict (e.g., verifying an already rejected order) |
| `422` | Validation error (e.g., negative `stock_count`, `PDEA_S2_RESTRICTED`) |
| `500` | Internal server error |
