# Medisina UI plan and tracker

This plan turns the `Ui check` references into a mobile-first interface for customers, pharmacists, and drivers. It keeps role navigation separate and requires authenticated, server-backed workspaces.

The screenshots are stored in [`docs/ui-reference/`](./docs/ui-reference/README.md). Image 6 is a sign-in layout reference. Image 7 is a customer home reference. The other screenshots are secondary layout inspiration.

## Current implementation

The web app shows setup instructions until Supabase is configured, then requires sign-in and uses the role and name from `GET /api/me`. It has customer Home, Medicines, Reminders, Chats, and Profile; pharmacist Orders, Inventory, Sales, and Profile; driver Queue, Active trip, Chats, and Profile. Customer and pharmacist stock searches call the role-scoped API; driver workspaces do not fetch stock. Checkout posts the order to the API with the reseta photo uploaded to private storage; pharmacist prescription review remains the gate to dispatch, and the server enforces the delivery PIN at step 4.

The store is backed by the API only ([ADR-0010](./docs/adr/0010-api-single-store.md)): `useMedisina()` loads lists through the API and every mutation is an API call, with raw rows converted by `store/mappers.ts`. It has no `localStorage` business-data persistence or cross-tab `BroadcastChannel` sync. Without Supabase configuration, the app shows setup instructions and no role workspace ([ADR-0009](./docs/adr/0009-authenticated-workspaces.md)). Prescription photos upload to private storage; map actions open route directions from saved addresses; no device location is shared. Reminder entries do not schedule alarms or notifications.

## UI direction

- Use image 6 as a visual reference for the sign-in screen only. Do not offer role selection, prefilled credentials, or seeded sandbox accounts.
- Show setup instructions when Supabase is not configured. Once configured, require Supabase authentication and use the server profile to select the workspace.
- Use image 7 as a layout reference for the customer home, not as product copy. Keep medicine search and verified pharmacy listings prominent.
- Use one shared visual system based on the current Material 3 tokens. Use calm surfaces, clear headings, consistent cards, readable medicine details, and one primary action per screen.
- Keep navigation role-specific. Do not show one role's tabs to another role.
- Design for narrow phones first. Preserve 44-pixel minimum touch targets, visible focus, clear loading and empty states, and readable text at 320 CSS pixels.
- Do not show offer or medicine-education cards until approved content and licensed assets are available from an approved source.

## Role navigation and scope

### Customer

Bottom navigation: Home, Medicines, Reminders, Chats, Profile.

- **Home** shows the signed-in customer name, medicine search, and current order. Do not invent a location, offer, pharmacy, or educational record.
- **Medicines** groups results by pharmacy. Search matches generic or brand names across verified stores and shows price, stock freshness, pharmacy address, and prescription requirement. Distance is not yet calculated.
- **Reminders** lets the customer add a medicine and a schedule. The customer or pharmacist supplies the schedule. The app must not invent a treatment time. Notification permission and actual reminder scheduling are separate implementation requirements.
- **Chats** uses a familiar message list with separate pharmacist and driver conversations. A call action appears only when a real, consented contact path exists.
- **Profile** holds demographic details, optional profile photo, settings, logout, and an Orders area for recent, completed, and cancelled orders.
- **Checkout** is a focused flow launched from Medicines. It confirms the selected pharmacy, item, quantity, prescription needs, recipient, delivery details, and payment method before order submission.

### Pharmacist

Bottom navigation: Orders, Inventory, Sales, Profile. Keep chat inside the related order so the pharmacist can answer in context.

- **Orders** shows new, awaiting prescription review, accepted, and completed work. Keep prescription review inside this workflow and preserve the pharmacist-only verification step.
- **Inventory** supports search, stock counts, availability, price, expiry, and stock entry.
- **Sales** shows completed transactions and a customer receipt view. Receipts are not tax receipts.
- **Profile** holds pharmacy and account details, settings, and logout.

### Driver

Bottom navigation: Queue, Active trip, Chats, Profile.

- **Queue** shows available deliveries with pickup, destination, medicine summary, order state, and actions to accept or decline.
- **Active trip** shows the customer and pharmacy handoff details, delivery progress, and a map area. Use a map link or a labeled route placeholder until a map provider and location permissions are configured.
- **Chats** shows customer conversations attached to active deliveries.
- **Profile** holds driver details, completed delivery history, settings, and logout.
- Show delivery confirmation and its PIN status as proof of handoff. The server validates the PIN and enforces the five-attempt lockout. Keep financial receipts in the customer and pharmacist flows.

## Delivery sequence

The role UI and API-backed domain flow are implemented. Live Supabase and cross-device verification remain open.

1. [x] **Remove client seed state.** Preloaded records, browser persistence, tab sync, reset controls, runtime demo identities, and database seed data were removed. Synthetic records are limited to unit-test fixtures.
2. [ ] **Live backend verification.** Provision a development project, register real accounts, approve/link the pharmacist and driver, and verify cross-device state.
3. [x] **Authenticated role login.** Image 6 is used as sign-in layout inspiration; Supabase authentication and `GET /api/me` determine the signed-in workspace.
4. [x] **Shared visual system.** Shared role shell and navigation use current design tokens and common controls.
5. [x] **Customer navigation and home.** Five tabs, signed-in profile and order data, and pharmacy-grouped medicine search backed by the API.
6. [x] **Customer order flow.** Checkout posts an order through the API and preserves prescription review status.
7. [x] **Pharmacist workflow.** Orders, prescription review, inventory, sales, and receipts.
8. [x] **Driver workflow.** Eligible queue, accept/decline, active trip, route link, chat, and PIN-gated delivery.
9. [x] **Customer support UI.** Order history, API-backed order and ping chat, profile, and user-entered reminder schedules; device notifications remain unimplemented.
10. [ ] **Separate-session verification.** Run customer→pharmacist→driver on separate sessions/devices after a development Supabase project is configured.

## Acceptance checks

- [x] A reviewer cannot enter a role workspace without Supabase configuration and an authenticated profile.
- [ ] A reviewer can compare one medicine across real pharmacy offers in a configured development project.
- [ ] Checkout creates an API order visible to the pharmacist workspace in a live walkthrough.
- [ ] Driver delivery state requires pharmacist verification and an accepted ticket in a live walkthrough.
- [ ] Delivery completion requires the order PIN in a live walkthrough.
- [x] Role navigation keeps each workspace's tabs separate.
- [ ] Cross-device status and order-scoped chats synchronize between authorized participants.
- [x] No demo reset or seeded business data; synthetic records are limited to unit-test fixtures.
- [x] The login and role shell fit a 390-pixel viewport with no horizontal overflow; keyboard/accessibility review remains open.
- [x] Unfinished service integrations show an error or remain labeled as unavailable.

## Status tracker

| Work item | Status | Evidence or next step |
|---|---|---|
| Save and index UI references | Done | `docs/ui-reference/1.png` through `8.png` |
| Record current UI and authenticated-flow constraints | Done | Current baseline above and [`docs/sandbox-demo.md`](./docs/sandbox-demo.md) |
| Define data boundary | Done | API is the single store ([ADR-0010](./docs/adr/0010-api-single-store.md)); no localStorage, tab sync, runtime seed data, or demo reset |
| Authenticated sign-in | Done | `SignIn.tsx`; Supabase Auth plus role and identity from `GET /api/me`; no demo identities |
| Customer UI | Done | Home, pharmacy search, checkout with reseta upload, reminders, chats (order + ping threads), profile and order history — all API-backed |
| Pharmacist UI | Done | Orders, prescription verification, inventory with shelf-photo upload, sales receipt and profile |
| Driver UI | Done | PR #7 PIN check (server-enforced at step 4), ask-for-PIN chat message, 30-second request cooldown, five-attempt/30-second lockout, queue accept/decline and active trip |
| Build, types, behavior tests, browser walkthrough | Partial | Lint, build, web tests, and API route tests pass. No live-project walkthrough is possible until a development Supabase project is configured |
| Three-role cross-device verification | Blocked | Requires a configured development Supabase project, real accounts, and an approved pharmacy |

## Source paths

- App shell and role switching: [`apps/web/src/App.tsx`](./apps/web/src/App.tsx)
- Customer PWA: [`apps/web/src/features/customer/CustomerPWA.tsx`](./apps/web/src/features/customer/CustomerPWA.tsx)
- Pharmacist PWA: [`apps/web/src/features/pharmacist/PharmacistPWA.tsx`](./apps/web/src/features/pharmacist/PharmacistPWA.tsx)
- Driver PWA: [`apps/web/src/features/driver/DriverPWA.tsx`](./apps/web/src/features/driver/DriverPWA.tsx)
- Shared data store: [`apps/web/src/store/medisinaStore.tsx`](./apps/web/src/store/medisinaStore.tsx) (async, API-backed; row mappers in `store/mappers.ts`)
- Change impact routing: [`docs/system-map/effects/CONTEXT.md`](./docs/system-map/effects/CONTEXT.md)
- UI change workflow: [`docs/workflows/add-a-feature.md`](./docs/workflows/add-a-feature.md)
