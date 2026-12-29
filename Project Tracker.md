# MEDISINA — Project Tracker

> **Purpose:** Live status of every phase and feature — what is built, what is partial, what is missing, and what is next.
> **Context source:** [`AGENTS.md`](./AGENTS.md) → [`CONTEXT.md`](./CONTEXT.md) · [`docs/system-map/`](./docs/system-map/AGENTS.md) · [`Medisina concept note.md`](./Medisina%20concept%20note.md) · [`docs/architecture.md`](./docs/architecture.md)
> **Codebase:** monorepo (`apps/web`, `apps/api`, `packages/shared`, `supabase/`)
> **Last updated:** 2026-12-24

---

## Status Legend

| Status | Meaning |
| :---- | :---- |
| Done | Implemented and working |
| Partial | Exists but incomplete / demo-only |
| Missing | Not started |
| N/A (Phase 2+) | Out of scope for the current phase |

---

## 0. Overall Snapshot

| Area | Status | Exit criterion (Definition of Done) | Note |
| :---- | :---- | :---- | :---- |
| **Current phase** | **Phase 1 — UI Prototype + Scaffold (Track A)** | — | Three role PWAs; monorepo/API/DB scaffolded; web store is API-backed |
| Monorepo restructure | Done | `apps/`+`packages/` layout, lint+build green | Moved from `Medisina-App/` → `apps/web/`, feature-sliced |
| Shared contract (`packages/shared`) | Done | Zod schemas for 8 core records + route payloads compile | Client⇄API boundary defined |
| Thin API scaffold (`apps/api`) | Done | Hono app boots; auth/audit/validate wired | Routes: health, me, stock, orders, pings, messages, reminders, pharmacies. Request logging with `LOG_LEVEL`. Exercised only against a fake Supabase |
| SQL schema + RLS | Done | Migrations `0001`–`0009` define core tables plus driver withdrawal history, RLS, the auth trigger, API columns, role requests, checkout/chat/uploads columns, atomic driver actions, stock reservations, and two-method delivery confirmation, and chat broadcasts (`0009`) | Migrations are checked in, but no live project is confirmed |
| Agent context docs | Done | Root router, cross-agent pointers, Pstack, ICM system map, architecture, glossary, ADRs, workflows | Task-based read paths; current code distinguished from target design |
| UI redesign and authenticated cross-role flow | Partial | Role-specific mobile UI, checkout/order flow, pharmacist verification, driver PIN handoff | Implemented and browser-walked; a screen consistency and usability pass landed 2026-12-28 (headings, touch targets, focus, next-action copy, chat loading and empty states) with lint, build, and both test suites green that day. Live auth, cross-device Realtime, the browser re-check, and the blank-database walkthrough remain unverified. See [`docs/backend-waiting-quality-plan.md`](./docs/backend-waiting-quality-plan.md) and [`docs/sandbox-demo.md`](./docs/sandbox-demo.md) |
| Web: Customer interface | Partial | Customer flows backed by authenticated API and persistent data | 5-tab bottom nav (Home, Medicines, Orders, Chats, Profile; Reminders is a Profile section alongside My profile and Orders, and checkout success lands on Orders). Store is API-backed end to end (search, ping, preorder + reseta upload, chat threads, reminders, profile); needs a live-project pass |
| Web: Pharmacist interface | Partial | All P-items Done (see §1.2) | 4-tab modular UI complete (`Orders` with `Orders` and `Prescription review`, `Inventory`, `Sales`, `Profile`), FEFO `Add Stock` with shelf-photo upload, zoomable *Reseta* + 3-reason Flag/Reject, per-customer chat, `SMS Ready` ↔ `SMS Fallback Active` toggle. Delivered orders show a **Completed** badge; soft **Archive** hides delivered orders from work lists. Quick-reply chips fill the input box first (send on Send/Enter). Demand Guide is hidden until an approved data source exists. Needs a live-project pass. |
| Web: Driver interface | Partial | All D-items Done (see §1.3) | Multiple active runs, queue filters, run withdrawal, per-order chat, quick replies, step 1–4, the preset "Ask customer to have pickup PIN ready" chat message, and PIN completion are implemented; needs a live-project pass |
| PWA infrastructure | Done | Manifest, SW, offline, install all working | I1–I6 |
| Web auth (sign-in / register) | Partial | Real Supabase sign-in, role from `/api/me`, pharmacist/driver as approved requests | Implemented ([ADR-0005](./docs/adr/0005-supabase-auth-server-decides-role.md), [0006](./docs/adr/0006-role-requests-approved-by-staff.md)); not yet run against a live project. Approval is manual SQL; no PRC/LTO capture; no admin screen |
| Live backend (API ⇄ Supabase) | Partial | API routes backed by real DB + auth, called by the web | All three PWAs call the store (`useMedisina()` is async, ADR-0010); not yet run against a provisioned project |
| Offline alarms / notifications | Partial | Reminders fire offline + Web Push | UI only, no scheduling |
| Component debt (giant files) | Partial | No file > ~300 lines | Store Done (`types`/`mappers`/`medisinaStore`); Pharmacist Done modularized (`apps/web/src/features/pharmacist/*`); **Customer/Driver still need splitting** |
| Tests | Partial | Web unit tests and focused API behavior tests; broader ownership, order-state, shared-schema, and live integration tests remain | `npm test --workspace=@medisina/web` → 7 tests. `npm run test:api` checks customer/pharmacist stock search scope and verified-order driver visibility against a fake Supabase. |
| Compliance (FDA / RA 10173) | Missing | Written review + audit path proven | Code hooks exist (audit middleware) |
| Pilot (6–8 boticas, Maramag) | Missing | 30-day pilot run | Pre-sales not started |

**Biggest gap overall:** no live Supabase project has been provisioned (B7). The web store reads and writes only through the API (ADR-0010), but routes, migrations, Storage access, and role flows have not been verified against a live project. Apply migrations `0001` through `0009`, register real accounts, and have staff approve a verified pharmacy and its users. The database starts without sample accounts or business records.

**Quality follow-up:** [`docs/backend-waiting-quality-plan.md`](./docs/backend-waiting-quality-plan.md) tracks local UI hardening and atomic writes. [`docs/realtime-and-data-freshness-plan.md`](./docs/realtime-and-data-freshness-plan.md) covers private realtime delivery, data freshness, chat reliability, and live verification.

---

## 1. Phase 1 — Order, Pre-Order, Picture-to-Stock & Reminders (Track A Scope)

### 1.1 Customer / Patient Interface

The customer screen sends every action to the API and shows a loading/error banner with Retry. Without Supabase configuration, the app shows setup instructions and no role workspace (ADR-0009). C1–C11 remain partial until a live project pass verifies them. See [`CustomerPWA.tsx`](./apps/web/src/features/customer/CustomerPWA.tsx) and the [web PWA map](./docs/system-map/objects/web-pwa.md).

| # | Feature | Status | Current state / gap |
| :---- | :---- | :---- | :---- |
| C1 | Medicine search (generic/brand) | Partial | Debounced `GET /api/stock?q=` search. API returns matching inventory across verified boticas. Needs a live pass. |
| C2 | Nearby *botica* list (distance, hours, stock) | Partial | Distance/hours dropped (no server data); boticas render their server `address` (`addressLabel`). Needs PostGIS nearest-query + real hours. |
| C3 | "Confirmed X min ago" freshness labels | Partial | Computed from `store_inventory.confirmed_at` in `mappers.ts` (`timeAgo`). Needs a live pass. |
| C4 | Stock ping to pharmacist (<5 min) | Partial | Web wired: `POST /api/pings`, ping threads in `/api/messages`. Needs a live pass + real notification. |
| C5 | Pre-order with *reseta* upload | Partial | Web wired: `POST /api/uploads` (private bucket) → `rx_image_url` on `POST /api/orders`. Orders for `rx_required` medicines require the photo: blocked client-side and `422 RX_IMAGE_REQUIRED` at the API. Needs a live pass. |
| C6 | Senior/PWD discount estimate | Partial | `POST /api/orders` prices server-side with a 20% estimate and returns the total shown by the web. PWD eligibility is not implemented. Pharmacy staff must verify eligibility. |
| C7 | Pharmacist-to-Customer chat | Partial | Web wired to `/api/messages` (order channel + ad-hoc ping threads). Live delivery via Realtime ([ADR-0015](./docs/adr/0015-realtime-chat-delivery.md)). Live delivery confirmed working. |
| C8 | Driver-to-Customer chat | Partial | Web wired to `/api/messages` (`driver_to_customer` channel). Live delivery via Realtime. Live delivery confirmed working. |
| C9 | Offline Pill Reminders (Taken/Snooze/refill) | Partial | Web wired to `/api/reminders` (`taken_at` / `snoozed_until`); the medicine field is a dropdown of the customer's order medicines with a free-text "Other" fallback; **no scheduling, alarm, or notification fires.** |
| C10 | "Verify with your pharmacist" + `verifiedBy` | Done | Shown on reminder cards; `verified_by` comes from the server. |
| C11 | Order tracking / delivery steps (1–4) | Partial | Web completes delivery only through the driver's PIN entry (`step: 4`). The customer sees the PIN on the active-order card and in the Rider Chat header (client-side display only, never a chat message). The app-confirmation endpoints remain server-side for compatibility but no client calls them ([ADR-0014](./docs/adr/0014-pin-only-delivery-confirmation.md)). Needs a live pass. |

### 1.2 Pharmacist Interface

Contract reference: [`docs/pharmacist-api-spec.md`](./docs/pharmacist-api-spec.md). All UI workflows (4-tab bottom bar: `Orders` w/ `Orders` | `Prescription review`, `Inventory`, `Sales`, `Profile`) are complete under [`apps/web/src/features/pharmacist/`](./apps/web/src/features/pharmacist/) and call the API through `useMedisina()`; items remain Partial where Realtime/PostGIS/SMS and a live-project pass (`1.5`) are pending.

| # | Feature | Status | Current state / gap |
| :---- | :---- | :---- | :---- |
| P1 | **Picture-to-Stock** capture + editable fields | Partial | `AddStockModal` complete: camera capture (`capture="environment"`), live thumbnail, `<15s` timer toast, Generic/Brand, Dosage Form, Packaging Unit, Rx/OTC, Low Alert, FEFO expiry & Batch/Lot #. Shelf photo uploads via `POST /api/uploads` (`stock-photos`) and the path is stored on the inventory row. **Server OCR still missing.** |
| P2 | Publish to stock | Partial | Web wired: `POST /api/stock` calls the `publish_stock` database function (medicine resolve-or-create + inventory upsert + `STK-XXXX` code in one transaction); `PATCH /api/stock/:id` applies a `stock_delta` through `adjust_stock_count`. Quantity and price are required. Needs a live pass. |
| P3 | Attach to patient reminder queue | Partial | Creates/updates reminder with dosage + attribution + 1-tap dosage preset chips. API: `POST /api/reminders` lets a pharmacist attach one for a patient who has ordered from their botica; `attach_to_reminders` on `POST /api/stock` is still ignored. |
| P4 | Stock ping response — Confirm / Pass to next | Partial | Web wired to `POST /api/pings/:id/respond`; per-customer chat opens the ping's server thread. Raw user UUIDs were removed from the UI (no more `CUST-XXXX` codes). Needs real push notification & PostGIS handoff (`1.5`). |
| P5 | Avg ping reply metric | Missing | Removed from the header KPI strip per UI redesign and dropped from the store (no server aggregate exists). The API sets `answered_at` on respond; a metric would need a new endpoint. |
| P6 | *Reseta* pre-screen + verification log | Partial | Collapsible `PrescriptionsPanel` with search/filter, tap-to-zoom `PrescriptionPreviewModal` (renders the uploaded reseta via a signed URL), verify + 3-reason Flag/Reject (incl. PDEA S-2 / FDA Adv. 2019-154), per-customer chat. Verify button reads "Confirm and Log"; the disabled verified/rejected status bar is removed. Delivered orders show a **Completed** badge; a soft **Archive** action hides delivered orders from work lists while keeping receipts and audit logs (`POST /orders/:id/archive`, migration `0009`). API verify/reject stores `reject_reason`; needs a live pass (`1.5`). |
| P7 | SMS fallback for pings | Partial | Interactive header `SMS Ready` ↔ `SMS Fallback Active` toggle + pending request fallback badge implemented locally. API: `PATCH /api/pharmacies/me` stores the toggle; needs real SMS gateway webhook (`1.5`). |
| P8 | RA 10173 access / audit logging | Partial | `audit.ts` middleware + `audit_logs` table exist; **not yet proven end-to-end** (needs live DB). Request logging (`LOG_LEVEL`) helps debugging but is not the audit trail. |

### 1.3 Driver / Rider Interface

API reference: [`docs/driver-api-spec.md`](./docs/driver-api-spec.md). The web driver interface now calls these endpoints through `useMedisina()`; it needs a live-project pass.

| # | Feature | Status | Current state / gap |
| :---- | :---- | :---- | :---- |
| D1 | Delivery queue (pickup/drop-off tickets) | Partial | Built from `GET /api/orders`; supports All, Available, and My runs filters. Drivers can keep and switch between multiple accepted runs. Needs a live pass. |
| D2 | Accept ticket → activate run | Partial | `POST /api/orders/:id/accept` atomically claims the order and creates an initial customer chat message. Driver remains on Queue after accepting. Needs a live pass. |
| D3 | Delivery status updates (steps 1–4) | Partial | `POST /api/orders/:id/step` enforces owned-run transitions. The active run can be selected and completed individually. Needs a live pass. |
| D4 | Driver-to-Customer chat | Partial | Separate per-order threads, initial rider message, quick replies, and return-to-run navigation. Live delivery via Realtime. Live message delivery confirmed working. |
| D5 | Delivery confirmation | Partial | PIN-only completion in the web client: the driver submits the customer's PIN at step 3→4, and an **Ask customer to have pickup PIN ready** button sends a preset `driver_to_customer` chat message with a 30-second cooldown. PIN fields stay hidden from drivers. The legacy `request-confirmation`/`confirm` routes, the 15-minute server expiry, and migration `0008` remain for compatibility but no client calls them. Stuck-run release requires recovered and inspected medicine plus an audited admin operation. Needs a live pass. |

### 1.4 Platform / PWA Infrastructure

| # | Item | Status | Current state / gap |
| :---- | :---- | :---- | :---- |
| I1 | PWA manifest + icons + install button | Done | `vite-plugin-pwa`, icons, install hook working. |
| I2 | Service worker / offline asset caching | Done | Workbox precache + font runtime caching. |
| I3 | Online/offline indicator | Done | `useOnlineStatus` + banner. |
| I4 | Role-separated shell (3-up grid + switcher) | Done | `App.tsx`. |
| I5 | Design tokens / M3 theming | Done | `index.css` tokens throughout. |
| I6 | Client persistence + Reset Demo | Done (removed) | localStorage business-data persistence, `store/sync/*` and the Reset demo button were deleted with the backend-only store ([ADR-0010](./docs/adr/0010-api-single-store.md)); synthetic records are defined only inside unit-test files. |
| I7 | `npm run lint` (tsc) across workspaces | Done | Green after `npm install` (verified 2026-12-23), alongside `npm run build` and the web test script. |
| I8 | Run instructions in `apps/web/readme.md` | Done | Linux steps exist; Windows "to be filled" — root `README.md` now covers both. |

### 1.5 Backend & Data

| # | Item | Status | Current state / gap |
| :---- | :---- | :---- | :---- |
| B1 | Monorepo + workspace wiring | Done | Root `package.json` workspaces, `apps/`, `packages/`. |
| B2 | Shared zod contract | Done | `packages/shared/src/schemas.ts` — 8 core records + route payloads. |
| B3 | Supabase SQL schema + RLS | Done | `0001`–`0009` define 9 core tables, RLS, the auth trigger, API columns, role requests, checkout/chat/uploads columns, driver withdrawal history, atomic stock functions, delivery confirmation, and chat broadcasts. Not applied to a live project. `0003` generated `lat`/`lng` columns untested. |
| B4 | Hono API routes | Done | health, me (GET+PATCH), role-scoped stock search and publish, orders (incl. decline), pings, messages, reminders, pharmacies, uploads. Auth, role gates, ownership checks, Zod validation, audit, and request logging are wired. Stock search and driver queue behavior use an isolated fake Supabase test; the live project is unverified. |
| B5 | Auth (JWT → role) in API | Partial | `requireAuth`, `requirePharmacy`, and `GET /api/me` implemented; needs live Supabase to prove. |
| B6 | Audit logging (RA 10173) | Partial | Middleware + table; needs live DB to prove. |
| B7 | Live Supabase project + `.env` | Missing | Provision a project, apply migrations `0001`–`0009`, register real accounts, and set both environment files ([run-the-app](./docs/workflows/run-the-app.md)). **Blocks live verification below.** |
| B8 | Replace web store actions with API calls | Done | `medisinaStore.tsx` is async and API-backed: `refresh()` loads stock/pings/orders/reminders, every action POSTs/PATCHes then updates optimistically, `loadThread`/`sendThreadMessage` cover chat. localStorage, `store/sync/*` and `resetDemoState` deleted; `useMedisina()` surface kept ([ADR-0010](./docs/adr/0010-api-single-store.md)). |
| B9 | Supabase Storage (reseta + stock photos) | Partial | Client wiring done: `POST /api/uploads` from checkout and Add Stock, `SignedImage` renders via `GET /api/uploads?path=`; bucket + RLS in `0005`. Needs a live pass. |
| B10 | Realtime channels (chat + pings) | Partial | Open chat threads receive new messages over private Broadcast channels ([ADR-0015](./docs/adr/0015-realtime-chat-delivery.md)). Ping status updates are not live. Chat delivery confirmed working; the denied-access check is still to be recorded. |
| B11 | PostGIS nearest-*botica* queries | Missing | The customer view shows saved pharmacy addresses. It does not calculate nearest pharmacies or distance. |
| B12 | Web Push notifications | Missing | No push subscription. |
| B13 | SMS fallback gateway | Missing | Not started. |
| B14 | Offline alarm scheduling | Missing | Reminders never fire. |
| B15 | Cloud hosting and domain | Missing | Vercel project roots and environment variables are documented. No deployment has been created or verified. |
| B16 | API request/SQL contract parity | Done | Stock publish calls `publish_stock` (medicine resolve-or-create, inventory upsert, and `STK-XXXX` code in one transaction); order creation calls `create_order_with_stock` (UUID-backed `order_number`, server-side pricing, atomic reservation). Contract-first. Not yet verified against a live DB. |
| B17 | Web sign-in and register | Partial | `AuthProvider`, `SignIn`, register with Account type, session restore. Needs a browser pass against a live project. |
| B18 | Pharmacist/driver role approval | Partial | Requests stored in `users.requested_role`; approval is manual SQL ([ADR-0006](./docs/adr/0006-role-requests-approved-by-staff.md)). No admin screen; no PRC/LTO capture at sign-up. |
| B19 | API logging (`LOG_LEVEL`) | Done | Request ids, per-request summary, database call logging, redaction ([ADR-0008](./docs/adr/0008-request-logging-and-log-level.md)). Web has no logging. |
| B20 | Local live-mode dev setup | Done | Vite proxies `/api`; `--env-file` for the API; optional per-tab sessions; documented in [run-the-app](./docs/workflows/run-the-app.md). |
| B21 | API authorization + order lifecycle rules | Partial | Ownership helpers, race-safe PIN delivery completion, legacy app-confirmation expiry kept server-side for compatibility, and server-side PIN lock ([ADR-0007](./docs/adr/0007-api-ownership-and-order-rules.md), [ADR-0014](./docs/adr/0014-pin-only-delivery-confirmation.md)). Stock writes are atomic via migration `0007`; delivery confirmation fields and audited stuck-run release are in `0008`. Database concurrency still needs a live test. |

---

## 2. Phase 2 — Barangay Hospitals & Local Bulk Restocking (Post-Track A)

| # | Feature | Status | Note |
| :---- | :---- | :---- | :---- |
| 2.1 | Anti-venom / anti-rabies availability at barangay hospitals | N/A | Not started. |
| 2.2 | B2B bulk-order workflow (clinics → local pharmacists) | N/A | Not started. |
| 2.3 | Hospital/institutional portal tier | N/A | Business model tier not built. |

*Gate to enter Phase 2:* Phase 1 demo + audit liquidation passed (Month 6 Go/No-Go).

---

## 3. Phase 3 — Bigger / Tertiary Hospitals (Post-Track A)

| # | Feature | Status | Note |
| :---- | :---- | :---- | :---- |
| 3.1 | Multi-ward stock coordination | N/A | Not started. |
| 3.2 | Discharge-to-reminder handoffs | N/A | Not started. |
| 3.3 | Institutional supply tracking | N/A | Not started. |

---

## 4. Phase 4 — Outside Bukidnon Expansion (Post-Track A)

| # | Feature | Status | Note |
| :---- | :---- | :---- | :---- |
| 4.1 | Multi-region tenanting | N/A | Not started. |
| 4.2 | Localized LGU / health-office directories | N/A | Not started. |
| 4.3 | Standardized compliance reporting | N/A | Not started. |

---

## 5. Engineering Health (cross-cutting)

| # | Item | Status | Note |
| :---- | :---- | :---- | :---- |
| E1 | Cross-agent entry and context routing | Done | Root `AGENTS.md` → `CONTEXT.md`; Claude, Gemini, and Copilot point to the same source. |
| E2 | `docs/architecture.md` + diagrams | Done | Mermaid + request lifecycle. |
| E3 | `docs/glossary.md` | Done | Domain terms. |
| E4 | ADRs 0001–0012 | Done | thin-api, monorepo, supabase, agent context map, auth, role requests, API ownership/order rules, logging, authenticated workspace boundary, API-as-single-store, atomic driver run actions, atomic stock reservation. |
| E5 | `docs/workflows/` (run, add-a-feature) | Done | How-to guides. |
| E6 | Split giant files | Partial | **Store Done** — `types.ts`, `mappers.ts` (row→display), `medisinaStore.tsx` (provider). **Pharmacist Done** modularized into `apps/web/src/features/pharmacist/` (orchestrator, panels, modals, utils, form constants, types). **Customer/Driver ⏳** still over target — split into subcomponents and verify visually in browser. |
| E7 | Unit tests (web + API) | Partial | Web: `npm test --workspace=@medisina/web` → 7 tests. API: `npm run test:api` checks customer/pharmacist stock search scope and verified-order driver visibility against a fake Supabase. Other ownership and order-state tests remain missing. |
| E8 | `npm run lint` green after workspace install | Done | `npm install` then `npm run lint` + `npm run build` + `npm test --workspace=@medisina/web` all green (2026-12-23). |
| E9 | Windows run instructions | Done | Root and web readmes include Windows PowerShell commands. |
| E10 | ICM system map | Done | `docs/system-map/` catalogs code boundaries, current API flows, sign-in, and first-order change impact; cards record inspected workspace state (rechecked 2026-12-21). |

---

## 6. Non-Code Workstreams (Track A operations)

| Workstream | Status | Note |
| :---- | :---- | :---- |
| FDA / e-Rx / RA 10173 compliance review | Missing | Month 1 gate. Code hooks exist; formal review not documented. |
| PRC / LTO credential verification | Missing | Not started. |
| Sign 5–8 *boticas* (Maramag + Valencia) | Missing | Month 1 gate: 5 signed. |
| Figma flows / usability testing (80%+) | Partial | HTML mocks in `apps/web/design/`; no formal test. |
| <15s Picture-to-Stock validation | Partial | Flow exists as UI; timing not measured. |
| 30-day Maramag pilot | Missing | Month 5. |
| Live demo + COA liquidation packet | Missing | Month 6. |
| Business registration / DPO setup | Missing | Tranche M1. |

---

## 7. Suggested Next Up (priority order)

1. **Provision Supabase, apply migrations `0001`–`0009`, register real accounts, and set both environment files.** This unblocks live verification (B7; see [run-the-app](./docs/workflows/run-the-app.md)).
2. **Browser-pass all three PWAs against the live project** — sign-in, stock, pings, preorder + reseta upload, chat threads, reminders, driver queue/accept/decline, PIN-confirmed delivery, pharmacist verify/publish (B4, B5, B8, B9, B16, B21, B17, C*, P*, D*). The store's error banner surfaces API failures.
3. **Run the API routes against the live DB** — the Supabase embeds, the `0003` generated columns, the `0005` chat constraint, and the uploads bucket have only been exercised against a fake (B4, B16, B21).
4. **Deploy the two Vercel projects** — API (`apps/api`, Hono default-export integration) and web (`apps/web`). Enable source files outside the API root so its `@medisina/shared` workspace dependency is available. Set `VITE_API_URL` and `ALLOWED_ORIGINS` (B15; [run-the-app](./docs/workflows/run-the-app.md)).
5. **Live ping updates** — confirm unrelated users are denied on chat channels, then add ping status events (B10).
6. **Notifications** — Web Push first, SMS fallback; make reminders actually fire offline (B12, B13, B14).
7. **Onboarding** — admin screen to approve role requests, and capture PRC/LTO details at pharmacist sign-up (B18).
8. **Prove audit end-to-end** — verify `audit_logs` rows on every write (B6/P8).
9. **Add API/shared tests** — ownership checks and the order state machine (E7).
10. **Split the 3 giant role components** into subcomponents — verify visually in browser; lint/build won't catch JSX regressions (E6).
11. **PostGIS nearest-botica + real hours** for the customer list (B11, C2).
12. **Compliance + first 5 *botica* signatures** — unblocks the Month 1 gate regardless of code.

---

*When you complete or change any item, update its status here and keep the §0 snapshot accurate. Structural decisions → `docs/adr/`.*
