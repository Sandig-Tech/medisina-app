# Realtime and data freshness plan

## Goal

Keep the database and API authoritative while making chat and role workspaces update promptly. Deliver live events without adding a second write path or persistent client copies of patient, order, or inventory data.

## Status

Live chat delivery shipped ([ADR-0015](adr/0015-realtime-chat-delivery.md)), then change signals for pings and orders ([ADR-0017](adr/0017-live-updates-by-change-signal.md)). The findings below describe the app before both. Retry-safe sends, stock events, and live verification are still open.

## Current findings

- `apps/web/src/store/medisinaStore.tsx` keeps API results in memory. It does not persist business records to `localStorage` or IndexedDB.
- `apps/web/src/lib/supabase.ts` uses Supabase's default browser auth storage for the session token. That is separate from business-data caching and should be part of the privacy review.
- The app has no Realtime subscription. `loadThread()` fetches messages when a conversation opens. The web client runs no confirmation-driven `GET /orders` polling (removed with the app-confirmation UI, [ADR-0014](./adr/0014-pin-only-delivery-confirmation.md)); the customer workspace refreshes orders and the open thread every 10 seconds while the Chats tab is open or a delivery is active, and local PIN-lock countdowns also update in the UI.
- Opening an order thread performs authentication and profile reads, an ownership lookup, and a message query. A ping thread also performs authentication and profile reads, a ping ownership lookup, and a message query. Reopening a thread repeats those reads, but the current client does not repeat them in a background poll.
- `GET /messages` returns the newest 200 messages, oldest first, with `oldest_reached` telling the client whether older history exists. A cursor for older pages is still open.
- `POST /messages` persists through the API and updates the sender's in-memory list. The other participant receives no event until they reopen the thread or otherwise reload it.
- `POST /orders` reserves stock through the `create_order_with_stock` database function (migration `0007`): the shelf row is locked, availability re-checked, and the order inserted with the decrement in one transaction. Rejecting an order releases the reservation through `reject_order_with_restock` in the same transaction as the status change.
- Stock publication runs through the `publish_stock` database function (migration `0007`), so catalog and inventory writes commit together under an advisory lock on the medicine name. Quantity steppers send a `stock_delta` that the server applies with `adjust_stock_count`; absolute client counts are no longer part of the contract.
- The API sets `Cache-Control: private, no-store` on every response except `/health`.
- The `messages.ts` comment says clients poll. The only current polling loops are the customer workspace's 10-second refreshes of orders and the open thread; there is no driver or background message poll.

## Recommended design

Use Supabase Realtime over its managed WebSocket service for notifications and chat delivery. Keep `apps/api` as the only business-data write boundary. Do not add a custom Hono WebSocket server or direct client-to-client message delivery.

For chat, accept a message through `POST /api/messages`, commit it to `chat_messages`, and broadcast the committed message through a private thread channel. The database record remains the durable copy. A realtime event is a fast delivery signal, not proof of persistence. If the recipient is offline, the next authenticated API read returns the message.

Add a unique client message ID so a retry after a lost response returns the original message instead of inserting a duplicate. Subscribe only while a user has an authorized chat or relevant role workspace open. Validate each event, merge by message ID, and fetch missed messages after reconnect.

For stock, orders, and pings, broadcast small resource-change events after committed writes. Send resource IDs and revision or update times. Do not send order rows, pickup PINs, customer addresses, phone numbers, prescription paths, or other embedded personal data in invalidation events. The client refetches affected data through the API.

Always recheck stock and authorization on the server when the customer places an order. A live stock event can refresh a listing, but it cannot promise that an item will still be available at checkout.

## Why this design

The proposed client-to-client plus database dual write has two independent outcomes. The recipient could see a message that failed to persist, or the database could save a message that the recipient never receives. Retries can also create duplicates. Persist first, acknowledge that commit, and then fan out the committed message. Reconnect catch-up restores anything the realtime transport missed.

Supabase documents Broadcast as its preferred option when teams need secure and scalable realtime events. Postgres Changes is simpler, but each subscriber needs an authorization check for each change. A custom WebSocket service on Vercel would also need reconnect handling and shared cross-instance fan-out. Medisina already uses Supabase and has no evidence that a separate chat service is needed.

Realtime does not remove database writes for accepted messages or inventory changes. It removes repeated reads used only to discover that something changed. The first thread load and reconnect catch-up still read durable data.

Do not add end-to-end encryption as a transport patch. The service must let the customer, pharmacist, and assigned driver read the parts of a conversation needed for their workflow. Any encryption change needs its own privacy and recovery design.

## Execution phases

### Phase 0: Restore a green baseline

- [x] Resolve the current uncommitted `apps/web/src/App.tsx` change before feature work. It imports the deleted `DemoLogin` module and references `useMedisina` without importing it. `npm run lint` currently fails on both errors.
- [x] Keep synthetic records inside unit tests instead of pointing to a shared runtime fixture module.
- [x] Run lint, build, web tests, and API tests on the intended baseline.

### Phase 1: Fix authoritative stock and order behavior

- [x] Add a transaction-backed order command that locks or conditionally reserves inventory and inserts the pending order atomically.
- [x] Release reserved quantity atomically when a pharmacist rejects an order. `reject_order_with_restock` only acts on `pending_verification`, so a repeated rejection cannot release stock twice.
- [x] Make stock publication one database transaction so catalog creation or edits cannot remain after an inventory failure.
- [x] Replace absolute client count writes with a server-side increment, decrement, or version-checked update.
- [ ] Add behavior tests for concurrent checkout, rejection retries, failed stock publication, and competing inventory edits. Mocked route tests exist; the concurrency cases need a provisioned database (Phase 4).
- [ ] Define whether an order remains reserved after pharmacist verification and how any future cancellation releases that reservation. Reserved until verification resolves: reject releases, verify keeps the decrement as the sale.

### Phase 2: Make chat durable and retry-safe

- [ ] Add `client_message_id` to the shared contract and database. Enforce uniqueness per sender or thread.
- [ ] Return the existing persisted message when the client retries the same ID.
- [x] Return the newest page of messages and add `oldest_reached` so the client knows older history exists. A cursor for older pages and a stable `(sent_at, id)` order are still open.
- [ ] Keep an in-memory thread cache when users close and reopen a conversation during the same session.
- [ ] Add a catch-up query that returns messages after the last confirmed message ID or cursor.
- [ ] Add tests for duplicate sends, a thread over 200 messages, authorization, and reconnect catch-up.

### Phase 3: Add private realtime events

- [x] Use private Supabase Realtime Broadcast channels. Start with active chat threads and order queue changes.
- [x] Emit chat events from the committed database write path. Do not publish before persistence succeeds.
- [x] Add Realtime Authorization policies that match the API's order-thread and ping-thread ownership rules. The current `chat_messages` RLS policy only allows a sender to select their own rows, so it does not authorize the other participant to receive Postgres Changes directly.
- [ ] Include only fields each authorized participant may see. Never broadcast an entire order row because it contains fields such as `pickup_pin` and patient details.
- [x] On a chat event, merge the persisted message by ID. On order, stock, or ping events, refetch the affected data through the API.
- [x] Subscribe when the relevant screen opens and unsubscribe when it closes or the user signs out.
- [ ] Handle token refresh, connection state, exponential reconnect delay, duplicate events, and catch-up after reconnect.
- [ ] Add no polling fallback unless live measurements show it is needed. If a fallback is needed, use visibility-aware backoff and stop polling while the tab is hidden.

### Phase 4: Protect sensitive data and verify live behavior

- [x] Set `Cache-Control: private, no-store` on API responses that include chat, patient profiles, prescriptions, or order details. Applied globally except `/health`; stock search rides the same rule pending a separate review of search-term sensitivity.
- [ ] Keep business records out of persistent browser storage. Review session-token persistence, shared-device sign-out, and cache clearing with the privacy owner.
- [ ] Verify that private channel policies deny unrelated customers, pharmacies, and drivers.
- [ ] Test two browser sessions for each chat role pair. Confirm messages arrive after commit and survive a recipient disconnect and reconnect.
- [ ] Test stock edits and two competing orders. Confirm the server rejects an order after available quantity is reserved.
- [ ] Inspect browser storage, network frames, API responses, and logs for patient data, PINs, prescription paths, and tokens.
- [ ] Measure API reads per thread open and per message, event delivery latency, reconnect recovery, and subscriber counts before setting performance targets.
- [ ] Run the same scenarios against a provisioned development Supabase project. Local mocks cannot prove Realtime authorization or database trigger behavior.

## Acceptance criteria

- An accepted chat message is persisted once, acknowledged after commit, and delivered to an online authorized participant without a refresh.
- A retry with the same client message ID does not create a duplicate.
- A reconnect catches up all missed messages from the durable database.
- Unrelated users cannot join a thread channel or receive its events.
- Stock listings update promptly after a committed change, while checkout always checks current available stock on the server.
- No business-data cache is added to `localStorage`, IndexedDB, or the service-worker cache.
- The live role walkthrough passes with separate customer, pharmacist, and driver sessions.

## References

- [ADR-0010, API as the single store](adr/0010-api-single-store.md)
- [API system-map card](system-map/objects/api.md)
- [Web PWA system-map card](system-map/objects/web-pwa.md)
- [Stock and ping flow](system-map/processes/stock-publish.md)
- [Order lifecycle](system-map/processes/order-create-verify.md)
- [Supabase Realtime guide](https://supabase.com/docs/guides/realtime)
- [Supabase Broadcast guide](https://supabase.com/docs/guides/realtime/broadcast)
- [Supabase Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)
- [ByteByteGo chat architecture overview](https://bytebytego.com/guides/how-do-we-design-a-chat-application-like-whatsapp-facebook-messenger-or-discord/)
