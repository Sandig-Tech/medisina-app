# Medisina — System Architecture

Target design for the whole application, optimized so any agent can understand the system from this one file.

> This document describes the intended boundaries and request flow. For what is wired today, use [`docs/system-map/AGENTS.md`](./system-map/AGENTS.md) and [`Project Tracker.md`](../Project%20Tracker.md), then inspect the source. The web store now uses the API as its only data path. Live Supabase behavior has not been verified against a provisioned project.

## 1. High-level diagram

```mermaid
flowchart LR
  subgraph Client["apps/web — PWA (React + TS + Vite)"]
    C[Customer]
    P[Pharmacist]
    D[Driver]
    SW[Service Worker<br/>offline cache · reminders · push]
  end

  subgraph API["apps/api — Hono thin layer"]
    LOG[requestLog<br/>id · LOG_LEVEL]
    AUTH[requireAuth<br/>JWT → role · botica]
    VAL[validate<br/>zod @ packages/shared]
    BIZ[business rules<br/>ownership · FDA · Rx · pricing]
    AUD[auditLog<br/>RA 10173]
  end

  subgraph Data["Supabase"]
    DB[(PostgreSQL + PostGIS<br/>RLS)]
    ST[(Storage<br/>reseta · stock photos)]
    RT[(Realtime<br/>chat)]
    PUSH[Web Push / SMS]
  end

  C & P & D --> SW --> LOG --> AUTH --> VAL --> BIZ --> AUD --> DB
  BIZ --> ST
  DB -->|chat trigger| RT
  RT -->|private channel| C & P & D
  BIZ --> PUSH
```

## 2. Non-negotiable invariants

1. **One write path.** Every mutation → `apps/api`. Components never touch the DB. Validation, auth, and audit share one choke point.
2. **One contract.** `packages/shared` zod schemas are the client ⇄ API boundary. Change schema first; TS surfaces all callers.
3. **Identity from JWT.** `requireAuth` sets `c.get('auth')`. Never read user id from the request body.
4. **Audit everything.** `middleware/audit.ts` is applied app-wide; each handler tags `auditRecordId`.
5. **Role separation.** customer / pharmacist / driver are distinct interfaces and distinct `requireRole` gates.
6. **The server decides the role.** Role and botica come from `public.users`, returned by `GET /api/me`. The web never takes them from a form, browser storage, or JWT claims ([ADR-0005](./adr/0005-supabase-auth-server-decides-role.md)). Self-signup is always a customer; pharmacist and driver are requests that staff approve ([ADR-0006](./adr/0006-role-requests-approved-by-staff.md)).
7. **Ownership is enforced in the API.** The service-role client bypasses RLS, so every route that touches another user's rows checks ownership itself (`apps/api/src/lib/access.ts`) ([ADR-0007](./adr/0007-api-ownership-and-order-rules.md)).
8. **Secrets stay out of logs and the browser.** Passwords go only to Supabase Auth. Tokens, PINs, and keys are redacted from logs ([ADR-0008](./adr/0008-request-logging-and-log-level.md)). The service-role key is server-only; the browser gets the anon key.

## 3. Request lifecycle (example: pharmacist publishes stock)

```
1. PharmacistPWA  → feature/pharmacist → POST /api/stock   (Bearer JWT)
2. api            → requestLog (request id, timing)
3.                → auditLog (records method+path)
4.                → requireAuth   → verifies JWT, loads role + verified botica, c.set('auth')
5.                → requireRole('pharmacist','admin') → requirePharmacy
6.                → readBody(PublishStockRequest)           ← shared schema
7.                → ownership check (isPharmacyStaff)       ← service role bypasses RLS
8.                → Supabase upsert → returns row
9.                → c.set('auditRecordId', row.id)          ← who/what/when
10. web           → maps the response into in-memory view state → UI shows the saved stock
```

## 4. Web layout (`apps/web/src`)

```
App.tsx                    shell: setup/sign-in → role workspace (role from /api/me)
auth/                      AuthProvider: Supabase session, profile, sign in/up/out
lib/                       supabase.ts (browser client), api.ts (API client with session token)
index.css                  M3 design tokens (Tailwind v4)
features/
  customer/                search, stock list, pre-order, reminders, chats
  pharmacist/              Picture-to-Stock, pings, reseta & chat tabs
  driver/                  delivery queue, active run, driver chat
  shared/                  SignIn (login + register), OfflineIndicator, PWAInstallButton
hooks/                     useOnlineStatus, usePWAInstall
store/                     API-backed business data and in-memory view state
                             types · initialState · mappers · medisinaStore
```

**Current-state note:** Supabase environment variables enable sign-in; without them, the app shows setup instructions and does not open a role workspace ([ADR-0009](./adr/0009-authenticated-workspaces.md)). The role comes from `GET /api/me`. `store/initialState.ts` starts with empty lists, `store/mappers.ts` converts API rows, and `store/medisinaStore.tsx` loads and mutates data through API routes. It keeps fetched data in memory for rendering only. There is no business-data `localStorage` persistence, cross-tab sync, or offline write queue ([ADR-0010](./adr/0010-api-single-store.md)). Synthetic records exist only in unit-test fixtures.

## 5. Data model

Nine core tables — full DDL and RLS in `supabase/migrations/0001_init.sql`, extended by `0002_auth_link.sql` (auth trigger), `0003_api_routes.sql` (API columns), `0004_requested_role.sql` (role requests), `0005_backend_storage.sql` (chat threads, declines, profile fields, and private uploads), `0006_driver_run_withdrawals.sql` (a tenth table for withdrawal reason history and atomic driver actions), `0007_stock_reservation.sql` (atomic stock reservation, rejection restock, delta adjustment, and publication functions), and `0008_delivery_confirmation.sql` (legacy two-method confirmation schema kept for compatibility plus audited manual stuck-run recovery), and `0009_chat_realtime.sql` (private chat broadcasts). The Zod package mirrors core records and route payloads in `packages/shared/src/schemas.ts`:

`users`, `pharmacies`, `medicines`, `store_inventory`, `stock_pings`, `orders_reservations`, `chat_messages`, `medication_schedules`, `audit_logs`

- **Freshness:** `store_inventory.confirmed_at` powers "Confirmed X min ago".
- **Nearest botica:** `pharmacies.location` (PostGIS geography) + GiST index.
- **RLS:** public catalog reads; customers see only their own orders/reminders/messages/pings; audit append-only. There is no insert/update policy on `users`, so a client cannot change its own role. RLS is defence in depth only: the API's service role bypasses it.

## 6. Compliance mapping

| Requirement | Where enforced |
| :-- | :-- |
| FDA Adv. 2019-154 (licensed botica extension, no S-2) | API `requireRole` + order flow; Rx verify before dispatch |
| Rx verification | `POST /orders/:id/verify` (pharmacist only) → `status: verified` |
| RA 10173 audit trail | `audit_logs` table + `middleware/audit.ts` on all writes |
| RA 10173 access control | JWT role + per-row ownership checks in the API; Postgres RLS as defence in depth |
| Pharmacist / rider authority | Role is assigned by staff approval, not self-service ([ADR-0006](./adr/0006-role-requests-approved-by-staff.md)); LTO/PRC checking happens outside the app |
| Delivery handoff | Driver submits the customer's PIN at step 4; the server checks it with a lockout. The web client has no app-confirmation path, and drivers never receive the PIN ([ADR-0007](./adr/0007-api-ownership-and-order-rules.md), [ADR-0014](./adr/0014-pin-only-delivery-confirmation.md)) |
| RA 10173 logging hygiene | Passwords never reach the API; secrets redacted from logs; `debug` logs are local-only ([ADR-0008](./adr/0008-request-logging-and-log-level.md)) |

## 7. Offline & notifications strategy

- **Precache** app shell + fonts (Workbox, already configured).
- **Reminders** must fire offline → local schedule + service-worker notification; sync on reconnect.
- **Degradation ladder:** Web Push → SMS fallback → in-app badge. Never block a reminder on connectivity.
- **Stock reads offline** are clearly labeled stale (freshness rule).

## 8. Environments

| Env | Supabase | Notes |
| :-- | :-- | :-- |
| Local dev without backend | not required | API boots, `/api/health` reports `not_configured`; web app shows setup instructions and no role workspace |
| Local dev with backend | real project | apply migrations `0001`–`0009`; register real accounts and have staff approve/link verified pharmacy accounts; set both `.env` files; Vite proxies `/api` to the API |
| Staging and production | real project | deploy `apps/web` and `apps/api` as separate Vercel projects; set `VITE_API_URL` and `ALLOWED_ORIGINS` to the matching origins; keep service-role credentials in API environment only |

Environment variables, setup steps, and troubleshooting are in [`workflows/run-the-app.md`](./workflows/run-the-app.md).
