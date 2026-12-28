# ADR-0016: Host the web app on Vercel and the API on Render

## Status

Accepted.

## Context

This hosting is for development, testing and presentations, not production. The goal is a working demonstration that behaves consistently, as if it were serving real users live.

The API was moved off Vercel because Vercel's usage-based limits did not suit it.

## Decision

The web app is hosted on Vercel and the API on Render's free instance (0.1 CPU, 512 MB RAM). UptimeRobot pings the API so it does not spin down when idle.

Render (API):

- Root Directory: `apps/api/`
- Build Command: `npm install`
- Start Command: `npm run start`
- `ALLOWED_ORIGINS`: the web app's origin, such as `https://medisina-app.vercel.app`
- `SUPABASE_URL`: the Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: secret. Never commit it or set it in Vercel.

Vercel (web):

- `VITE_API_URL`: the API's URL, without a trailing slash
- `VITE_SUPABASE_URL`: the same Supabase project URL
- `VITE_SUPABASE_ANON_KEY`: the public anon key

Redeploy the web app after changing any `VITE_` variable.

Only humans change deployment and hosting settings, since they span several services and settings outside the repository.

## Consequences

- The small instance surfaces CPU and memory waste early. Splitting work across backends and databases is a later aim and is not tested by this setup.
- Instance hours, bandwidth and build minutes are limited each month. The API has no persistent disk and runs as one instance. Restarts can still happen. Render does not recommend free instances for production.
- The two origins need matching CORS settings. If the browser reports a CORS error, check that `ALLOWED_ORIGINS` exactly matches the web origin and that `VITE_API_URL` has no trailing slash.
- Before a presentation: freeze web, API and database changes from the day before; rehearse on the deployed links with the same accounts and data; run through the main flow 10 minutes early; check that the Supabase project is not paused; keep a screen recording or local copy as a fallback.
- Revisit when there is a budget. The worst-case fallback, not built yet, is to move between free services and assign users across several backend endpoints.
