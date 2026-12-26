# ADR-0009: One web build with authenticated workspaces

- **Status:** Accepted, amended by [ADR-0010](0010-api-single-store.md)
- **Date:** 2026-12-21

## Context
The app must not open a customer, pharmacist, or driver workspace without an authenticated server profile. A local role chooser bypasses that boundary and makes empty or unauthenticated sessions look like real accounts.

## Decision
- If `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, the app enables Supabase sign-in and loads the role from `GET /api/me`.
- If either value is missing, the app shows setup instructions. It does not show a role workspace.
- The same web build supports local development and deployment. No mode or demo-account flag is required.
- In local development Vite proxies `/api` to the API, so the browser calls it same-origin and CORS is not involved. In production, `VITE_API_URL` is the API's origin.

## Why
Every role workspace now represents a real authenticated account. Missing configuration is explicit instead of looking like a working session.

## Consequences
- A configured Supabase project and API are required to use role workspaces.
- New accounts start as customers. Staff approve pharmacist and driver requests ([ADR-0006](0006-role-requests-approved-by-staff.md)).
- Env changes need a Vite restart (and a new deployment on Vercel).
