# Medisina — Glossary

Domain terms a model or newcomer needs to read the rest of the docs.

| Term | Meaning |
| :-- | :-- |
| **Botica** | Filipino community pharmacy / independent drugstore. The licensed physical store Medisina operates as an extension of. |
| **Reseta** | Prescription (from Spanish *receta*). Handwritten prescription notes are the current paper workflow; patients upload a photo for pre-screening. |
| **PNDF** | Philippine National Drug Formulary — the reference list of medicines, used to surface affordable/generic options. |
| **FDA Advisory2019-154** | FDA rule that online medicine ordering must operate strictly as an extension of an FDA-licensed physical *botica*, with prescription controls. |
| **PDEA S-2** | Controlled-drug category (Philippine Drug Enforcement Agency Schedule 2). **Excluded from Medisina — never transacted.** |
| **RA 10173** | Data Privacy Act of 2012 (Philippines). Medication records are *sensitive personal information* → requires access logging + consent. |
| **LTO / PRC ID** | FDA License To Operate (for the pharmacy) / Professional Regulation Commission ID (for the pharmacist). Verified before signing a *botica*. |
| **FEFO / FSN** | First-Expired-First-Out / Fast-Slow-Moving-Non-moving — manual inventory methods common in independent *boticas*. |
| **Picture-to-Stock** | Core feature: photograph shelf/packaging → edit name, stock count, price, dosage → publish to inventory or attach to a reminder. Target <15s per item. |
| **Stock ping** | A patient's request to a *botica* to confirm live stock, with a <5-minute reply SLA. Can be passed cleanly to the next nearest store. |
| **"Confirmed X min ago"** | Freshness label on every stock record. Stock decays — stale stock must never look current. |
| **Track A** | The grant funding Phase 1 validation + prototype (₱500,000 ceiling, 6 months) in Maramag & Valencia. |
| **Sayre Highway corridor** | The geography of Phase 1: Maramag → Musuan → Valencia City, Bukidnon, Northern Mindanao (Region X). |
| **Watchers** | Family members who wait at hospitals to assist a patient — a key user persona alongside patients and elderly caregivers. |
| **Farmura** | Local term for the rider/driver delivery run. |
| **PWA** | Progressive Web App — installable web app that works offline (used here instead of native Android for Phase 1). |
| **RLS** | Row-Level Security — Postgres policy layer restricting which rows a caller can see; defence-in-depth behind the API. |
| **Service role** | The Supabase key the API uses. It bypasses RLS, so the API itself must check ownership of every row it touches. Server-side only; never ship it to the browser. |
| **Anon key** | The public Supabase key the browser uses for sign-in. Safe to ship; RLS still applies to what it can read. |
| **Requested role** | The Pharmacist or Driver option chosen at sign-up. It is only a request: the account stays a customer until staff approve it ([ADR-0006](./adr/0006-role-requests-approved-by-staff.md)). |
| **Authenticated workspace** | A role-specific PWA shown only after Supabase sign-in and profile resolution through `GET /api/me` ([ADR-0009](./adr/0009-authenticated-workspaces.md)). |
| **Thread (chat)** | One conversation for an order channel (`pharmacist_to_customer`, `driver_to_customer`) or an ad-hoc stock ping conversation. The store keys these as `order:<id>:<channel>` or `ping:<id>` with `threadKey`. |
| **Pickup PIN** | Four-digit code created with an order. The customer sees it on the active-order card and in the Rider Chat header; the driver submits it at delivery step 4. Drivers never receive the stored PIN. Five incorrect attempts trigger a 30-second lock ([ADR-0014](./adr/0014-pin-only-delivery-confirmation.md)). |
| **Request id** | Short id on every API response (`x-request-id`) and on each log line the request causes. Use it to match a browser error to server logs. |
| **ADR** | Architecture Decision Record — a short file capturing one important decision and its rationale (`docs/adr/`). |
