# ADR-0005: Supabase Auth for sign-in; the server decides the role

- **Status:** Proposed — implemented in code; pending team review
- **Date:** 2026-12-21

## Context
The web app opened a workspace from a demo role chooser with public placeholder credentials. Real sessions need email/password sign-in, and the role shown in the UI must match what the API enforces.

## Decision
- Sign-in and registration use Supabase Auth directly from the browser (`signInWithPassword`, `signUp`, anon key). The password goes to Supabase, which stores only a hash. No Medisina table, API route, or log receives or stores a password.
- A user's role and botica come from `public.users` (`role`, `pharmacy_id`). The web asks `GET /api/me` and opens the workspace for the returned role. It never takes the role from the form, browser storage, or JWT claims.
- `requireAuth` exposes `pharmacyId` only when the linked botica has `is_verified = true`. `requirePharmacy` gates pharmacist routes on it. Admin passes through, and handlers check ownership per row ([ADR-0007](./0007-api-ownership-and-order-rules.md)).
- A signed-in user with no `users` row is a setup error. `/api/me` returns `404 NO_PROFILE`; `requireAuth` still falls back to `customer` but logs a warning.

## Why
- One definition of "who is this" for UI and API, so a screen can never show a role the API would refuse.
- Supabase Auth already does password hashing, session refresh, and email confirmation. Re-implementing any of it would add risk and no value.
- Routing the role through the server keeps role changes (such as approvals, [ADR-0006](./0006-role-requests-approved-by-staff.md)) effective on the next sign-in with no client change.

## Consequences
- The browser session lives in `localStorage`, so every tab of one browser profile shares one user. Test multiple roles in separate browsers or browser profiles; do not switch the storage mode per tab.
- Supabase's email-confirmation setting changes the sign-up flow: with it on, the user must confirm before signing in. The default mail sender is heavily rate-limited, so turn it off for local testing.
- If Supabase is unreachable, `auth.getUser` fails and the API answers `401 Invalid token`. The cause is visible in the logs ([ADR-0008](./0008-request-logging-and-log-level.md)); a distinct 503 is not implemented.
- `admin` accounts can call the API but have no web workspace.
