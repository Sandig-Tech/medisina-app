---
type: object
cluster: runtime
universe: live
review: inspected
reviewed-on: 2026-12-26
revision: 2026-12-26-driver-tabs-actions
entity: apps/web/src
implementation: Customer, pharmacist, and driver PWAs load and mutate business data through the Hono API after authenticated sign-in. A local authenticated customer session loaded successfully against the configured Supabase project; driver workflows and production deployment were not smoke-tested.
---

# Web PWA

The customer, pharmacist, and driver interfaces are separate feature slices inside one React PWA. The client keeps fetched data in memory for rendering and sends mutations to the API. It does not persist a second copy.

## Shape

- `src/App.tsx` wraps the app in `AuthProvider` and `MedisinaProvider`. Without Supabase configuration it shows setup instructions and does not open a role workspace.
- `src/auth/AuthProvider.tsx` owns Supabase sessions and loads the server profile from `GET /api/me`. The API supplies the active role and pharmacy.
- `src/lib/api.ts` attaches the session token to API calls, supports cancellation for stale search requests, uploads image files, and resolves private storage paths to signed URLs.
- `src/store/medisinaStore.tsx` loads stock, pings, orders, and reminders through the API. Actions call API routes and update in-memory state. `refresh()` reloads lists without reloading `/me`.
- `src/store/mappers.ts` converts database rows to display types and maps order or ping IDs to chat thread keys and query parameters.
- `src/hooks/useThreadRealtime.ts` subscribes to the open chat thread, merges new messages by ID, and refetches after each subscribe ([ADR-0015](../../adr/0015-realtime-chat-delivery.md)). `MedisinaState.loadingThreads` records in-flight thread fetches, so chat surfaces in all three roles show "Loading messages" instead of "No messages yet" while the first page is in flight.
- `src/hooks/useLiveData.ts` listens for change signals and reloads pings or orders in the background, without a spinner or a new stock search ([ADR-0017](../../adr/0017-live-updates-by-change-signal.md)).
- Screen structure is consistent across roles: each role shell titles the page with an `h1`, each top-level panel opens with an `h2`, and nav-driven `tabpanel`s are labelled by their bottom-navigation button. Bottom navigation marks the active tab with a bar and bold label as well as color and `aria-current`; controls keep a 44px minimum touch target and focus-visible outlines cover links and ARIA roles.
- `src/features/shared/SignedImage.tsx` resolves private image paths through the API.
- Synthetic records are defined only inside unit-test files. Production UI state and a new database start empty.
- Customer and pharmacist stock searches call `GET /api/stock?q=...` after a debounce. The API scopes pharmacist results to the linked verified botica. Drivers do not request stock.
- Drivers can select accepted runs without leaving the queue; Start Active Run opens that selected delivery in Active trip. Active trip and driver chat use compact order/patient tabs to switch among runs and their server-backed threads. Drivers can withdraw before pickup with a reason, and chat can return to the matching run. Customer Driver Chat shows order/patient tabs for assigned deliveries and loads the selected order's server-backed thread. The rider name (`driverName`) appears in the Rider Chat tab label, header, and sub-label instead of the customer name.
- The customer bottom navigation is Home, Medicines, Orders, Chats, Profile. Reminders moved into Profile as a third section (My profile | Orders | Reminders), and a successful checkout lands on the Orders tab. Pharmacist (Orders/Inventory/Sales/Profile) and driver (Queue/Active trip/Chats/Profile) navigation is unchanged.
- Checkout blocks orders for `rx_required` medicines without a prescription photo: the customer form refuses to submit and `POST /orders` answers `422 RX_IMAGE_REQUIRED`.
- Customer offer cards show the medicine photo when present, resolved through `SignedImage`; any signed-in user can read `stock-photos`.
- The reminder medicine field is a dropdown of the customer's order medicines with a free-text "Other" fallback.
- The customer order strip keeps the order/patient selector compact; status, medicine, and delivery PIN follow the selected order. Order references are shortened for display, while the full server value remains intact.
- Delivery completes only with the customer's PIN. The driver's Active trip view has an **Ask customer to have pickup PIN ready** button that sends a preset chat message (`buildPinRequestMessage`) to the order's `driver_to_customer` thread with a 30-second per-order cooldown. The customer sees the PIN on the active-order card and in the Rider Chat header as a client-side display only, never as a chat message. PIN entry at step 4 remains the completion path and the server enforces its lockout. There is no customer confirmation card and no confirmation-driven order polling ([ADR-0014](../../adr/0014-pin-only-delivery-confirmation.md)). Driver and customer order chats remain separated by order and use server-backed data.
- Delivered orders show a **Completed** badge in the pharmacist Orders and Prescription review panels. Archived (soft-hidden) orders are removed from the pharmacist work lists; the `POST /orders/:id/archive` API and `archiveOrder` store action back this, keeping receipts and audit logs intact for RA 10173.
- Pharmacist quick-reply chips fill the message input box first; the message is sent only on the Send button or Enter. The verification button in Prescription review reads "Confirm and Log".
- The API is unavailable or not configured: lists stay empty and each role workspace shows an error with Retry. Offline mutations fail visibly and are not queued.
- The app has no `localStorage` business-data persistence or `BroadcastChannel` sync. Open chats, pings, and orders update live; stock, medicines, and reminders appear on the next refresh.
- Customer, pharmacist, and driver role screens live in `src/features/{customer,pharmacist,driver}/`. Shared UI lives in `src/features/shared/`.

## Connected to

- **owns:** role presentation, in-memory API response state, request status, install and offline UI.
- **owned-by:** roles from `GET /api/me`, records from the API, and payloads from `packages/shared`.
- **joins:** [`api.md`](./api.md), [`supabase-data.md`](./supabase-data.md), and [ADR-0010](../../adr/0010-api-single-store.md).
- **looks-like-but-is-not:** a setup screen is not a role session, and in-memory render state is not a second persistent store.

## Surfaces

| Surface | Role |
|---|---|
| Customer, pharmacist, and driver PWAs | Read and write through authenticated API routes |
| Missing Supabase configuration | Shows setup instructions and no role workspace |
| Separate tabs and devices | Share persisted state through the API; chat, pings, and orders update live |
| Service worker | Caches the PWA shell; it does not queue writes or schedule reminders |

## If you change this

Follow contract, migration, API, web, and verification order. Update the owning map cards, workflow, API references, and tracker. Keep the `useMedisina()` interface stable where practical.

## See

- Source: [`apps/web/src/App.tsx`](../../../apps/web/src/App.tsx), [`apps/web/src/auth/AuthProvider.tsx`](../../../apps/web/src/auth/AuthProvider.tsx), [`apps/web/src/store/medisinaStore.tsx`](../../../apps/web/src/store/medisinaStore.tsx), [`apps/web/src/store/mappers.ts`](../../../apps/web/src/store/mappers.ts)
- Status: [`Project Tracker.md`](../../../Project%20Tracker.md)
- Data boundary: [ADR-0010](../../adr/0010-api-single-store.md)
