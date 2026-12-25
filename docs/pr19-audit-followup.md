# PR #19 Follow-Up Comment — Remaining Non-UI Issues

Copy and paste the section below into PR #19 (`Sandig-Tech/medisina-app#19`) or the stacked PR targeting `The-Branch-of-the-Branch`.

---

## What This Stacked PR Fixes (`feat/pr19-mobile-ui-and-chats` → `The-Branch-of-the-Branch`)

- **P0 Request-loop fix**: Memoized all 22 actions and context `value` in `apps/web/src/store/medisinaStore.tsx`, plus added `refreshSeqRef`, per-thread `threadSeqRef`, and viewer-id guards (eliminates the infinite `GET /api/messages` loop).
- **Signed URLs & Auth cleanup**: Added 50-minute signed-URL cache, in-flight request deduplication, `AbortSignal`, and `errorFallback` in `SignedImage.tsx` / `lib/api.ts`; clears timer and cache on sign-out in `AuthProvider.tsx`.
- **Mobile (`390×844`) UI & Contrast Fixes**:
  - Shortened unbreakable `#MDS-<UUID>` IDs (`#MDS-7576…92D8`) and formatted ISO expiry dates (`Dec 2027`) via `apps/web/src/lib/format.ts`.
  - Fixed all 8 mobile overflow/clipping/contrast/touch-target bugs across Pharmacist, Customer, Driver, and Sign-In (including **0** remaining white-on-light-blue `hover:bg-primary-container` bugs).
  - Enforced `>=44px` touch targets, `Escape` modal dismissal, `role="log"` on chat lists, and `aria-label` on chat inputs.
- **Multi-Thread Collapsible & Closeable Chats**:
  - Replaced single-order chat views with reusable `ChatThreadList` (minimized accordion cards named by medicine/order, `All` / `Open` / `Closed` filter, `Most recent` / `Oldest` sort, `dedupeMessages` duplicate-key fix).
  - Added `CloseThreadRequest` (`packages/shared/src/schemas.ts`), migration `0008_chat_thread_close.sql`, `POST /api/messages/close`, and `409 THREAD_CLOSED` write guard (`apps/api/src/routes/messages.ts` + `messages.test.ts`).
- **Verification**: `npm run lint` (`0`), `npm test --workspace=@medisina/web` (`15/15`), `npm run test:api` (`3/3`), `npm run build` (`0`).

---

## Remaining Non-UI Issues to Fix Before Merging to `main`

### P0 — Blockers
- **PDEA S-2 / Schedule 2 exclusion missing**: Neither `packages/shared/src/schemas.ts`, `apps/api/src/routes/{stock,orders,pings}.ts`, nor migrations `0001`–`0008` block Schedule 2 controlled drugs (`422 PDEA_S2_RESTRICTED`).
- **`GET /api/uploads` (reseta image access) is unaudited (RA 10173)**: `apps/api/src/middleware/audit.ts:13` skips `GET`/`HEAD`, so viewing prescription photos writes 0 `audit_logs` rows. `apps/api/src/routes/uploads.ts:17` also uses a `3600s` signed URL TTL instead of the spec `300s`.
- **Driver PIN lockout TOCTOU race + weak RNG**: `apps/api/src/routes/orders.ts:292-312` reads/increments `pin_attempts` in JS (concurrent wrong guesses can bypass the 5-attempt/30s lockout). `orders.ts:105` uses `Math.random()` instead of `crypto.randomInt(1000, 10000)`.

### P1 — High
- **Driver withdrawal leaks prior rider's chat history**: `supabase/migrations/0006_driver_run_withdrawals.sql:65-80` clears `driver_id` without closing `driver_chat_closed_at` or scoping messages to the assignment — Driver B inherits Driver A's `driver_to_customer` chat.
- **Chat `"Most recent"` ranking ignores latest message time**: API does not return `last_message_at`, so threads rank only by `order.created_at` / `ping.created_at`.
- **`POST /api/messages` vs `/close` TOCTOU race**: `apps/api/src/routes/messages.ts` lacks a DB trigger/RPC guard preventing a racing message after `closed_at`, and `/close` lacks `.is(..., null)`.
- **Upload MIME spoofing + loose path parsing**: `apps/api/src/routes/uploads.ts:20,54,81-96` trusts client `Content-Type` instead of sniffing magic bytes and parses `path.split('/')[1]` without strict UUID/path validation.
- **Rx orders allowed without prescription image**: `apps/api/src/routes/orders.ts:91-106` and `supabase/migrations/0007_stock_reservation.sql:23-81` do not enforce `rx_image_url` when `medicines.is_rx_required = true`.
- **Audit log fails open + RLS defense-in-depth gaps**: `apps/api/src/middleware/audit.ts:22-36` swallows insert failures; `orders.ts:292` omits `auditRecordId` on `429`. RLS on public tables has SELECT-only policies (`public.users` has 0 policies; `chat_messages` checks `sender_id = auth.uid()` only).
- **Apply migration `0008_chat_thread_close.sql`**: Apply via `supabase db push` / SQL editor before running the updated API.

### P2 — Medium / Low
- **`publish_stock` upsert** (`supabase/migrations/0007_stock_reservation.sql:196-214`) overwrites concurrent order reservation decrements if submitted with a stale count.
- **Silent `'customer'` role fallback** when `public.users` row is missing (`apps/api/src/middleware/auth.ts:52-60`).
- **Debug/unprofessional logs in `apps/api/src/index.ts`**: Remove `console.log(allowed)` (`index.ts:36`) and unprofessional warning text (`index.ts:72`).
- **`Cache-Control` health path mismatch**: `apps/api/src/index.ts:42` checks `/health` instead of `/api/health`.
- **Build warnings**: `vite.config.ts:95:40` uses `__dirname` (prefer `import.meta.dirname`); main JS bundle is `597 kB` (`>500 kB`).
