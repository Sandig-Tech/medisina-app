# MEDISINA — Model Context Hub

> This is the canonical source for product purpose, scope, and compliance constraints. It is not a statement that every described feature is implemented. Start with [`AGENTS.md`](./AGENTS.md) and [`CONTEXT.md`](./CONTEXT.md); they route each task to the relevant sections and as-built source.
>
> **Source ownership:** product intent lives here; current feature state lives in [`Project Tracker.md`](./Project%20Tracker.md); actual code paths and change impact live in [`docs/system-map/`](./docs/system-map/AGENTS.md); target architecture and decisions live in [`docs/architecture.md`](./docs/architecture.md) and [`docs/adr/`](./docs/adr/).
> **Glossary:** domain terms (*botica*, *reseta*, PNDF, …) live in [`docs/glossary.md`](./docs/glossary.md).

---

## 1. TL;DR (read this if you read nothing else)

**Medisina is a web-based healthcare access platform (PWA) for the Sayre Highway corridor in Bukidnon, Philippines, connecting patients, FDA-licensed independent *boticas* (community pharmacies), delivery riders, and hospitals.**

It solves two problems:
1. **Fragmented medicine stock visibility** ("pharmacy hopping") — patients waste transit fare and time visiting stores that are out of stock.
2. **Post-purchase dosing confusion** — handwritten *reseta* (prescription) notes cause skipped doses, wrong intervals, or early discontinuation.

It solves them with: **real-time stock checks, pre-ordering, "Picture-to-Stock" inventory entry, role-separated Pharmacist/Driver/Customer chat boxes, and offline pill reminders** — on a thin-API + Supabase backend.

**Current state:** Phase 1 UI prototype is running (three role PWAs). The monorepo, shared contract, API scaffold, and SQL schema are in place; the web store now reads and writes only through the API (no local demo state), but the API has not yet been run against a live Supabase project. **See [`Project Tracker.md`](./Project%20Tracker.md) for the exact gap list.**

**Funding context:** "Track A" grant funds Phase 1 validation and prototype execution (₱500,000 ceiling, 6 months), establishing the foundation for barangay hospitals (Phase 2), major hospitals (Phase 3), and expansion beyond Bukidnon (Phase 4).

---

## 2. Goal & Purpose

### Purpose (why this exists)
Provincial Bukidnon patients, elderly caregivers, and hospital watchers face two compounding barriers:
1. Fragmented stock visibility and "pharmacy hopping," wasting transit fare and delaying urgent care (including anti-venom and anti-rabies needs).
2. Post-purchase dosing confusion from handwritten *reseta* notes, causing skipped doses, wrong intervals, or early discontinuation.

### Goal (what success looks like)
- **Months 1–2 (Validation):** Confirm FDA/RA 10173 compliance, sign 5–8 *boticas* in Maramag and Valencia, validate Picture-to-Stock entry under **15 seconds per item**.
- **Months 3–6 (Operational):** Achieve **80%+ unaided task completion** across Customer, Pharmacist, and Driver views, **<5-minute stock-ping replies**, reliable offline alarms on budget Android devices.
- **Month 6+ (Post-Grant Readiness):** Complete live Track A demo and audit liquidation; prepare Phase 2 barangay hospital anti-venom/anti-rabies and bulk-procurement pilots.

### What we are trying to build and achieve (one sentence)
A compliance-aligned, offline-capable PWA that makes community pharmacy stock instantly visible and medication dosing reliably followed — starting with 6–8 *boticas* along Maramag–Musuan, then scaling to hospitals and other provinces.

---

## 3. The Problem, Literally & Regulation

**Literature & regulatory context:**
- **Supply chain & policy:** Stockouts disrupt therapy and prolong hospital stays; legislative efforts (e.g., House Bill No. 10205, July 2026) highlight the gap between formularies and live facility availability.
- **Community pharmacies:** Independent *boticas* rely on manual or FEFO/FSN tracking and need low-cost digitization, not heavy enterprise POS systems.
- **FDA & privacy guardrails:**
  - **FDA Advisory No. 2019-154:** Online ordering must operate strictly as an extension of an FDA-licensed physical *botica*, with proper prescription controls (**excluding PDEA S-2 controlled drugs**).
  - **RA 10173 (Data Privacy Act of 2012):** Medication records are sensitive personal information — access must be logged.

---

## 4. What We Are Building (Product Scope)

A **web application (PWA)** with three distinct, role-separated interfaces sharing one backend:

### 4.1 Customer / Patient Interface
- Search medicines by generic or brand name (PNDF-informed) with lower-cost generic options.
- View nearby *boticas* with distance, hours, stock status, and **"Confirmed X min ago"** freshness labels.
- Upload *reseta* photos for pre-screening, estimate Senior/PWD discounts, place orders/pre-orders (final ID/original *reseta* and payment verified at counter or per store terms).
- **Pharmacist-to-Customer** chat for clarification; **Driver-to-Customer** chat once an order is dispatched.
- Offline **Pill Reminders** (Taken, Snooze, refill countdown) with a "Verify with your pharmacist" safety prompt.

### 4.2 Pharmacist Interface (Web App / PWA + SMS Fallback)
- **Picture-to-Stock:** Capture a medicine/packaging photo, edit the **medicine name, stock count, unit price, recommended dosage**, and publish to stock or attach to a patient's reminder queue.
- Answer stock pings rapidly via push or SMS fallback, or pass cleanly to the next nearest *botica*.
- Pre-screen *reseta* images, log pharmacist verification, message customers directly.

### 4.3 Driver / Delivery Interface (Web App / PWA)
- View store-assigned pickup and drop-off tickets, update delivery statuses, coordinate via **Driver-to-Customer** chat during active transit.

### 4.4 Value Proposition
1. **Time-Decaying Trust:** Short expiration windows and "Confirmed X min ago" labels prevent stale-stock disappointment.
2. **Frictionless Digitization:** Picture-to-Stock turns shelf photos into editable inventory and reminder entries without replacing existing workflows.
3. **Strict Role Clarity:** Separate Customer, Pharmacist, and Driver interfaces keep operations fast and auditable.
4. **Pharmacist-Gated Safety:** Offline alarms pair with pharmacist confirmation and RA 10173 access logs.

---

## 5. Phased Roadmap (the 4 phases)

| Phase | Scope | Key Features | Status |
| :---- | :---- | :---- | :---- |
| **Phase 1** (Track A) | Order, Pre-Order, Picture-to-Stock & Reminders | Stock checking, pre-ordering, Picture-to-Stock editor, Pharmacist-to-Customer chat, Driver-to-Customer chat (on dispatch), offline pill alarms | **UI prototype built; API + DB scaffolded, not yet live** |
| **Phase 2** (Post-Track A) | Barangay Hospitals & Local Bulk Restocking | Anti-venom / anti-rabies availability at barangay hospitals, B2B bulk-order workflow from local pharmacists | Not started |
| **Phase 3** (Post-Track A) | Bigger / Tertiary Hospitals | Multi-ward stock coordination, discharge-to-reminder handoffs, institutional supply tracking | Not started |
| **Phase 4** (Post-Track A) | Outside Bukidnon Expansion | Multi-region tenanting, localized LGU/health-office directories, standardized compliance reporting | Not started |

**Uses by phase:**
- **P1:** Eliminates blind store trips, speeds up *botica* cataloging without POS overhauls, improves adherence for chronic/elderly patients.
- **P2:** Cuts bite/envenomation response delays; lets clinics replenish urgent stock from nearby supply nodes.
- **P3:** Reduces post-discharge readmissions; coordinates high-volume outpatient fulfillment.
- **P4:** Scales proven Region X workflows to neighboring provinces and nationwide.

---

## 6. Target Market & Business Model

**Beneficiaries:**
1. **Independent *Boticas* & Cooperatives** — high-intent local orders, fast Picture-to-Stock updates, direct customer messaging without sales-commission lock-in.
2. **Patients, Watchers & Elderly Caregivers** — less travel waste, confirmed stock freshness, verified offline dosing schedules.
3. **Barangay & Bigger Hospitals (Phases 2–3)** — anti-venom/anti-rabies visibility, bulk procurement during shortages.
4. **Local Drivers / Riders** — structured dispatch tickets, delivery status controls, direct customer chat during active runs.

**Business model:**
1. **Flat Monthly SaaS (Phase 1):** ₱499–₱999/month per *botica* for verified listings, Picture-to-Stock tools, chat management, and demand insights.
2. **Institutional & Bulk Tier (Phases 2–3):** Subscription or facilitation fee for hospital portals and pharmacist-to-hospital bulk orders.

**Market:** Starts along the Sayre Highway corridor (Maramag + Valencia City = 216,546 residents), then Malaybalay (190,712) and broader Northern Mindanao.
**Competitive edge:** Unlike national e-pharmacies or generic couriers, Medisina operates strictly as a compliance-aligned extension of FDA-licensed *boticas*, adding offline reminders, dual chat channels, and phased hospital stock visibility.

---

## 7. Platform Architecture, Technology Stack & Prototype Specifications

### 7.1 Architecture (thin API + Supabase)

```mermaid
flowchart LR
  subgraph Web["apps/web — PWA"]
    C[Customer]:::c
    P[Pharmacist]:::p
    D[Driver]:::d
  end
  subgraph API["apps/api — Hono thin layer"]
    A[auth · zod validate · business rules · audit]
  end
  subgraph DB["Supabase"]
    PG[(Postgres + PostGIS · RLS)]
    S[(Storage)]
    R[(Realtime)]
  end
  C & P & D --> A --> PG
  A --> S
  A --> R
  classDef c fill:#e3f2fd,stroke:#1565c0
  classDef p fill:#e8f5e9,stroke:#2e7d32
  classDef d fill:#fff3e0,stroke:#ef6c00
```

**Invariant:** every write passes through `apps/api` (validation → auth → business rules → audit). Components never talk to the database directly. See [`docs/architecture.md`](./docs/architecture.md).

### 7.2 Technology Stack

| Component | Technology |
| :---- | :---- |
| UI/UX Design | Figma (3 role-based web flows) + static HTML mocks in `apps/web/design/` |
| Web App / PWA Frontend | React, TypeScript, Vite, Tailwind v4 |
| Thin API | Hono (Node/tsx) — auth, zod validation, business rules, audit |
| Contract | Zod schemas in `packages/shared` (client ⇄ API single source of truth) |
| Backend / DB | Supabase — PostgreSQL + PostGIS, Auth, Storage, Realtime |
| Security | JWT auth + Postgres Row-Level Security + `audit_logs` (RA 10173) |
| Mobile Wrapper (Optional) | Capacitor (Android APK offline alarm validation) |
| Notifications | Web Push + SMS Fallback |
| Hosting | Cloud hosting (Singapore region) |

### 7.3 Core Database Schema

Full DDL + RLS: [`supabase/migrations/0001_init.sql`](./supabase/migrations/0001_init.sql). Zod mirror: [`packages/shared/src/schemas.ts`](./packages/shared/src/schemas.ts).

| Table | Main Fields |
| :---- | :---- |
| users | id, name, email, role, created_at |
| pharmacies | id, name, address, location (geography), fda_lto_number, pharmacist_prc_id, is_verified |
| medicines | id, generic_name, brand_name, dosage_strength, form, is_rx_required |
| store_inventory | pharmacy_id, medicine_id, photo_url, stock_count, unit_price, recommended_dosage, expires_at, confirmed_at |
| stock_pings | id, inventory_id, status, created_at, answered_at |
| orders_reservations | id, order_number, user_id, pharmacy_id, driver_id, rx_image_url, status, delivery_step, pickup_pin, total_price |
| chat_messages | id, order_id, sender_id, channel, message, sent_at |
| medication_schedules | id, user_id, medicine_name, dosage, interval_hours, start_time, end_date, is_active, verified_by |
| audit_logs | id, user_id, action, record_id, timestamp |

---

## 8. Repository Map

```
Medisina/
├── AGENTS.md                    ← agent working contract (read first)
├── README.md                    ← human entry point
├── Medisina concept note.md     ← THIS FILE (product context hub)
├── Project Tracker.md           ← live phase/feature status
├── docs/
│   ├── architecture.md          ← system design + diagrams + request lifecycle
│   ├── glossary.md              ← domain terms
│   ├── adr/                     ← 0001 thin-api · 0002 monorepo · 0003 supabase
│   └── workflows/               ← run-the-app · add-a-feature
├── apps/
│   ├── web/                     ← React PWA
│   │   └── src/
│   │       ├── App.tsx          ← shell: 3-up desktop grid, mobile role switcher
│   │       ├── features/
│   │       │   ├── customer/    ← search, stock, pre-order, reminders, chats
│   │       │   ├── pharmacist/  ← Picture-to-Stock, pings, reseta & chat
│   │       │   ├── driver/      ← delivery queue, active run, driver chat
│   │       │   └── shared/      ← OfflineIndicator, PWAInstallButton
│   │       ├── store/           ← API-backed state (mappers + provider)
│   │       └── hooks/           ← useOnlineStatus, usePWAInstall
│   └── api/                     ← Hono thin API
│       └── src/
│           ├── index.ts         ← app + CORS + audit middleware
│           ├── middleware/      ← auth.ts (JWT→role) · audit.ts (RA 10173)
│           ├── routes/          ← health · stock · orders
│           └── lib/supabase.ts  ← server client
├── packages/
│   ├── shared/                  ← zod schemas = the contract
│   └── config/                  ← shared tsconfig
└── supabase/migrations/         ← 0001_init.sql (9 tables + RLS)
```

### Agent entry points and context map

- `AGENTS.md` and `CONTEXT.md` are the model-agnostic entry and task router.
- `CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md` point back to that same source; they must stay thin.
- `docs/system-map/` is the ICM System Map. It links code areas and real flows to source paths and change impact. It does not replace this product brief, `Project Tracker.md`, architecture docs, or source code.
- `.agents/skills/pstack/` carries Pstack workflows for hosts that support Agent Skills; the normal Markdown docs remain the fallback for other agents.

### Code conventions
- **Contract-first:** change `packages/shared` zod schema → TS flags every affected call site.
- **Feature-sliced web:** code lives in `features/<role>/`; no cross-feature imports; shared UI in `features/shared/`.
- **State:** `useMedisina()` surface stays stable; its body is already API-backed (lists via `refresh()`, mutations as API calls, rows converted in `store/mappers.ts` — see ADR-0010).
- **Styling:** Tailwind v4 with M3 design tokens (`text-primary`, `bg-surface-container-low`, `font-label`, `px-gutter-lg`, `duration-state-change`). No raw colors.
- **Icons:** Material Symbols (`<span className="material-symbols-outlined">icon_name</span>`).
- **Run:** `npm install` at root → `npm run dev:web` (:3000), `npm run dev:api` (:8787). Lint: `npm run lint`.

---

## 9. How to Work on This Repo (contract)

1. **Route before reading broadly** — read [`AGENTS.md`](./AGENTS.md), [`CONTEXT.md`](./CONTEXT.md), and the relevant cards from [`docs/system-map/`](./docs/system-map/AGENTS.md). Read only the product, architecture, and status sources needed for the task.
2. **Check current status** — [`Project Tracker.md`](./Project%20Tracker.md) names what is done, partial, and missing; confirm implementation against the cited code before changing it.
3. **Follow the add-a-feature order:** contract (`packages/shared`) → migration → API route → web feature → verify → update tracker.
4. **Run the gates** before finishing: `npm run lint && npm run build`.
5. **Keep role separation** — customer / pharmacist / driver stay distinct.
6. **Update the owner when facts change:** tracker for status, ADR for decisions, architecture for target system shape, and the system-map card for current code paths.
7. Full working agreement: [`AGENTS.md`](./AGENTS.md) and [`CONTEXT.md`](./CONTEXT.md).

---

## 10. Decision Log (the "why" behind the shape)

| # | Decision | Where |
| :-- | :-- | :-- |
| 0001 | Thin Hono API layer instead of direct Supabase from the client — one choke point for validation, auth, audit. | [`docs/adr/0001`](./docs/adr/0001-thin-api-layer.md) |
| 0002 | Monorepo (`apps/` + `packages/`) — intent-named folders, shared contract as a first-class artifact. | [`docs/adr/0002`](./docs/adr/0002-monorepo.md) |
| 0003 | Supabase (Postgres+PostGIS, Auth, Storage, Realtime, RLS) — one managed platform; SQL now, cloud later. | [`docs/adr/0003`](./docs/adr/0003-supabase.md) |
| 0004 | Model-agnostic ICM system map; keep the monorepo code boundaries and existing product/status paths. | [`docs/adr/0004`](./docs/adr/0004-agent-context-map.md) |

---

## 11. Operations Plan (Track A — 6 months)

| Phase | Timeline | Key Activities | Go/No-Go Gate |
| :---- | :---- | :---- | :---- |
| 1. Legal & Store Validation | Month 1 | Verify FDA/e-Rx/RA 10173 path, PRC/LTO credentials, founder/team roles | Compliance confirmed + 5 *boticas* signed |
| 2. Prototype Testing | Month 2 | Test Customer, Pharmacist, Driver Figma flows (Picture-to-Stock & chats) | 80%+ completion; <15s pharmacist flow |
| 3. Web App / PWA Build | Months 3–4 | Build React/TS/Vite frontends, Supabase/PostgreSQL backend, chats, alarms | Core & offline alarm QA passed |
| 4. Maramag Pilot | Month 5 | 30-day pilot with 6–8 *boticas* along Maramag–Musuan | Stock pings answered in <5 minutes |
| 5. Demo & Phase 2 Prep | Month 6 | Track A demo, liquidation packet, Phase 2 hospital specs | Gate pass + audit-ready ledger |

## 12. Financial Requirement (Track A — ₱500,000 ceiling)

| Tranche / Milestone | Share | Amount (₱) | Primary Use of Funds |
| :---- | :---- | :---- | :---- |
| M1: Compliance & Setup | 25% | ₱125,000 | FDA/RA 10173 review, business registration, DPO setup, cloud/domain setup |
| M2: Validation & Design | 25% | ₱125,000 | Customer discovery, 3-role Figma flows, usability testing |
| M3: Web App Build | 25% | ₱125,000 | PWA interfaces, Picture-to-Stock, chats, Supabase/PostgreSQL, offline alarms |
| M4: Pilot & Demo | 25% | ₱125,000 | 6–8 *botica* pilot, device QA, live technical demo, COA liquidation packet |
| **Total** | **100%** | **₱500,000** | Milestone-verified & audit-ready |

---

## 13. Hard Rules for Anyone Working on This

1. **Compliance first.** No feature may allow ordering outside an FDA-licensed *botica*, or handle PDEA S-2 controlled drugs. Prescription items require pharmacist verification before dispatch.
2. **Privacy is law.** Medication data is sensitive under RA 10173. Persistence must have access logging (`audit_logs`) and role-based access (RLS).
3. **Role separation is sacred.** Customer, Pharmacist, and Driver are separate interfaces — never merge them into one admin-style view.
4. **Stock data must decay.** Every stock record carries a freshness timestamp and displays "Confirmed X min ago." Never show stale stock as current.
5. **Offline is a first-class state.** Reminders and reading must work without connectivity; degrade gracefully (Web Push → SMS fallback).
6. **The pharmacist gates safety.** Reminders show "Verify with your pharmacist" and carry a `verifiedBy` attribution.
7. **Provincial reality.** Target devices are budget Android phones on intermittent provincial connections. Keep bundles small, requests few, interactions simple.

---

*Last revised: 2026-12-18. Keep this file in sync with `Project Tracker.md`, `docs/architecture.md`, and the actual codebase state.*
