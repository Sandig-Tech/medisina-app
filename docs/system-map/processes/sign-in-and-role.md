---
type: process
universe: live
review: inspected
reviewed-on: 2026-12-21
revision: 0b35b0f+uncommitted
implementation: Connected in code (web sign-in, register, /api/me, role gating, role requests). Browser flow not exercised against a live Supabase project; the Supabase client calls were tested against a fake server.
consumes:
  - ../objects/web-pwa.md
  - ../objects/api.md
  - ../objects/supabase-data.md
produces:
  - ../objects/web-pwa.md
---

# Sign In, Register, and Role Resolution

A user signs in or registers through Supabase Auth, then the app asks the API who they are and opens the matching workspace.

## Input → Movement → Output

Input: an email and password (and, when registering, a name and an account type). Movement: Supabase Auth creates or validates the session, the database trigger mirrors new users into `public.users`, and the web app loads the profile from `GET /api/me`. Output: a role workspace, a "pending approval" or botica banner, or an error screen.

## Why this shape

The role comes from the server so the screen can never show a role the API would refuse ([ADR-0005](../../adr/0005-supabase-auth-server-decides-role.md)). Pharmacist and driver sign-ups are requests, not roles ([ADR-0006](../../adr/0006-role-requests-approved-by-staff.md)). The password goes only to Supabase.

## Steps

1. `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are required. Without them, the app shows setup instructions and does not open a role workspace ([ADR-0009](../../adr/0009-authenticated-workspaces.md)).
2. `AuthProvider` subscribes to Supabase auth events. `INITIAL_SESSION` restores a stored session on reload; the handler defers its work a tick because calling supabase-js inside the callback can deadlock (`apps/web/src/auth/AuthProvider.tsx:74-89`).
3. Sign-in uses `signInWithPassword`; registration uses `signUp` with the name and, for pharmacist or driver, `requested_role` in the metadata (`apps/web/src/auth/AuthProvider.tsx:91-112`). With email confirmation on, the user must confirm before signing in; with it off they are signed in immediately.
4. A new `auth.users` row fires `handle_new_user`, which creates the `users` row as a `customer` and stores `requested_role` only if it is `pharmacist` or `driver` (`supabase/migrations/0004_requested_role.sql:16`).
5. `loadProfile` calls `GET /api/me` with the session token. The API verifies the token, then returns the user's role, requested role, and botica (`apps/web/src/auth/AuthProvider.tsx:53`, `apps/api/src/routes/me.ts:14`). A 401 signs the user out; a missing profile returns `404 NO_PROFILE`; an unreachable API shows an error screen with "Try again".
6. `App.tsx` opens the workspace for `profile.role`, or the admin or error screen, and adds a banner for an unverified botica or a pending role request (`apps/web/src/App.tsx:36-86`).
7. Staff approve a request by SQL (`supabase/migrations/0004_requested_role.sql:1-10`); the new role takes effect at the user's next `/api/me` load.

## If you change this

- **Hits:** the signup trigger, `/api/me`, `Profile` in the web, `requireAuth`/`requirePharmacy`, Supabase Auth dashboard settings (email confirmation, redirect URLs), and the register form.
- **Does not hit:** any unauthenticated role selection; the app has no role chooser.

## Surfaces

| Surface | Role |
|---|---|
| Any visitor | Signs in or registers; self-signup is always a customer |
| Pharmacist / driver applicant | Requests the role; waits for approval |
| Staff operator | Approves requests in the SQL editor |
| Supabase Auth | Owns passwords, sessions, and confirmation email |

## See

- Objects: [`web-pwa.md`](../objects/web-pwa.md), [`api.md`](../objects/api.md), [`supabase-data.md`](../objects/supabase-data.md)
- Source: [`apps/web/src/auth/AuthProvider.tsx`](../../../apps/web/src/auth/AuthProvider.tsx), [`apps/api/src/routes/me.ts`](../../../apps/api/src/routes/me.ts), [`supabase/migrations/0004_requested_role.sql`](../../../supabase/migrations/0004_requested_role.sql)
- Setup: [`docs/workflows/run-the-app.md`](../../workflows/run-the-app.md)
