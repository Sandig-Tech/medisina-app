# Workflow — Add a feature

Follow this order so the contract stays consistent and a fresh agent can trace the change end-to-end.

Before editing, use [`docs/system-map/effects/CONTEXT.md`](../system-map/effects/CONTEXT.md) to choose the relevant code cards. Read only those cards and their cited source paths; they distinguish implemented flows from target architecture.

## 1. Contract first (`packages/shared/src/schemas.ts`)
Define or extend the zod schema for the record and/or request payload. Export the inferred type.

## 2. Data (`supabase/migrations/`)
If the feature needs storage, add a new migration after the latest numbered migration. Never edit an applied migration. Add RLS policies as defense in depth. The API uses the service-role key, which bypasses RLS, so API routes must enforce ownership in step 3.

## 3. API (`apps/api/src/routes/`)
Add a route that:
1. `requireAuth` (all) + `requireRole(...)` if role-gated. Pharmacist routes also use `requirePharmacy`, which needs a linked, verified botica.
2. parses the body with `readBody(c, SharedSchema)` from `lib/http.ts` → 400 on failure
3. checks **ownership of the row** with `lib/access.ts` (for example `isPharmacyStaff`), or filters by `auth.userId`. Never trust ids from the body for identity, and never skip this: the service role sees everything.
4. acts via `requireSupabase()`; use a conditional update (`.eq('status', …)`) for state changes so concurrent calls return `409` instead of applying twice
5. returns errors with `fail(c, status, code, message)` or `dbError(...)`
6. `c.set('auditRecordId', row.id)` before returning
7. logs notable domain events with `log.verbose(...)` from `lib/logger.ts` (ids only; never passwords, tokens, or PINs)

Copy `routes/stock.ts` or `routes/orders.ts` as the reference pattern, and mount new routers in `src/index.ts`.

## 4. Web (`apps/web/src/features/<role>/`)
- Put UI in the owning feature folder. Don't cross-import between features — shared bits go in `features/shared/`.
- Fetch through the API with `api()` from `src/lib/api.ts` (it attaches the Supabase session token). The role and user come from `useAuth()` (`src/auth/AuthProvider.tsx`). Keep the `useMedisina()` surface stable where possible. The store has no local persistence or second data path ([ADR-0010](../adr/0010-api-single-store.md)).
- Require an authenticated profile before opening a role workspace. Do not add sample records to the client or database. Without Supabase configuration, show setup instructions ([ADR-0009](../adr/0009-authenticated-workspaces.md)). Keep synthetic records inside unit-test files only; runtime code must not import them.
- Use Tailwind M3 tokens only; Material Symbols for icons.

## 5. Verify
```bash
npm run lint && npm run build
```
Smoke the affected role PWA. For API changes, run with `LOG_LEVEL=verbose` and read the request lines and database calls for the route you touched.

## 6. Record status
- Update the feature's row in `Project Tracker.md`.
- If the change made a structural decision, add `docs/adr/00XX-*.md`.
- If it changed system shape, update `docs/architecture.md`.
- Update the affected system-map cards (`docs/system-map/`).
