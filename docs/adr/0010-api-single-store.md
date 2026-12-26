# ADR-0010: The API is the single store for all app data

- **Status:** Accepted — implemented in code
- **Date:** 2026-12-23

## Context
The three role PWAs kept their lists in `localStorage` (`medisina_pwa_state_*`) with a `BroadcastChannel` sync layer and a sample dataset baked into the client. A live login therefore still showed local data, two tabs could overwrite each other, and the same domain rules existed in two places (client reducers and API routes). The team deleted the preloaded client data and made the backend the only store.

## Decision
- **One store.** The role PWAs read lists and send mutations through the API. The client keeps response data in memory for rendering and optimistic interaction only. It has no `localStorage` business-data persistence, `store/sync/*`, or `resetDemoState`.
- **One row boundary.** Raw API rows never reach a component. `apps/web/src/store/mappers.ts` converts them to display shapes (`mapStockItem`, `mapOrder`, `mapPing`, `mapDriverQueue`, `mapReminder`, `mapMessage`) and owns `threadKey`/`threadQuery`. Mappers are pure and unit-tested (`store/mappers.test.ts`).
- **Threads, not message arrays.** Chat lives in `state.threads` keyed `order:<id>:<channel>` or `ping:<id>`. `loadThread` and `sendThreadMessage` call `/messages`. Stock pings carry an ad-hoc conversation, so chat is not limited to orders.
- **No runtime seed data.** Development walkthroughs use accounts registered through Supabase Auth and real, staff-approved pharmacy records. Synthetic records are limited to unit-test fixtures.
- **Failure is visible.** The store exposes `loading` and `error`; each PWA renders a banner with a Retry action. Without Supabase environment variables, the app shows setup instructions and does not open a role workspace ([ADR-0009](0009-authenticated-workspaces.md)).
- **Images are stored, not rendered inline.** `POST /uploads` writes to the private `medisina-uploads` bucket and returns a path; `GET /uploads?path=` exchanges it for a 1-hour signed URL (`SignedImage` component).
- **Deploy the API and web as separate Vercel projects.** The Hono app uses its default export for framework detection. The API build must include workspace files outside `apps/api` so it can resolve `@medisina/shared`. Configure CORS with the deployed web origin and set `VITE_API_URL` to the API origin.
- **Keep driver and ping behavior server-owned.** Drivers may decline an open ticket through `POST /orders/:id/decline`. The server checks the delivery PIN at step 4 or accepts confirmation from the authenticated customer after a driver request (ADR-0013). Ping conversations use `ping_id` and the pharmacist channel.

## Why
Single source of truth removes the dual-write divergence, makes multi-device use correct, and lets the API remain the only place where validation, authorization (JWT → role) and audit logging apply ([ADR-0001](0001-thin-api-layer.md)).

## Consequences
- **No offline writes.** With no local queue, an action while offline fails with the error banner instead of queuing. The offline indicator now says changes cannot reach the server.
- Two tabs of the same account converge on their next refresh rather than via `BroadcastChannel`.
- The web app is unusable until Supabase environment variables and the API are configured.
- Synthetic data exists only in isolated unit-test fixtures. A running stack starts with no sample business records.
- Cross-tab and cross-device state that used to be instant (e.g. a second tab seeing a new order) now waits for a `refresh()`.
