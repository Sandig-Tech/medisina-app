# Run the app

The app opens a role workspace only after Supabase signs in the user and `GET /api/me` supplies the profile. Without Supabase configuration, the web app shows setup instructions. A new database starts without sample accounts or business records.

## Prerequisites

- Node.js 20.6 or later.
- A Supabase project for the authenticated walkthrough.

## Start without a backend

From the repository root, install dependencies and start the web app:

```powershell
npm.cmd install
npm.cmd run dev:web
```

Open `http://localhost:3000`. The app shows setup instructions and does not open a role workspace until Supabase is configured.

To start the API in a second terminal, run `npm.cmd run dev:api`. Check `http://localhost:8787/api/health`. The response reports `supabase: not_configured` until the API environment is set.

## Connect a Supabase project

1. Create a development project in Supabase.
2. Apply `0001_init.sql` through `0010_driver_decline_notice.sql` in order. Use the SQL editor or `supabase db push`.
3. Copy `apps/api/.env.example` to `apps/api/.env`. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from Supabase Project Settings. Keep the service-role key on the server. Set `ALLOWED_ORIGINS` to a comma-separated list of browser origins. For local Vite proxy use, leave it empty.
4. Copy `apps/web/.env.example` to `apps/web/.env`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Use only the anon key in the web app. Leave `VITE_API_URL` empty locally because Vite proxies `/api` to `localhost:8787`.
5. In Supabase Authentication settings, add `http://localhost:3000` to Redirect URLs. For a development project, configure email confirmation to match your test process.
6. Start the API and web app in separate terminals. Restart both after changing environment files.

## Walk through the stock-to-delivery flow

Use a blank development database and accounts registered through the app. Do not insert sample accounts or business rows.

1. Register a customer, a pharmacist, and a driver through the web app. Confirm each email if Supabase requires it.
2. Have authorized staff verify a real botica and create its `public.pharmacies` record with its actual FDA LTO, pharmacist PRC details, and address.
3. Have staff approve and link the pharmacist, then approve the driver. Replace the placeholders below with the registered email addresses and verified pharmacy UUID:

   ```sql
   update public.users
   set role = 'pharmacist',
       pharmacy_id = '<verified-pharmacy-uuid>',
       requested_role = null
   where email = '<pharmacist-email>'
     and requested_role = 'pharmacist';

   update public.users
   set role = 'driver',
       requested_role = null
   where email = '<driver-email>'
     and requested_role = 'driver';
   ```

4. Sign in as the pharmacist. Publish an item with a real medicine name, quantity, and unit price. Use the returned shelf code as evidence that the API saved it.
5. Sign in as the customer. Search for that generic or brand name. Confirm the result shows the published price and pharmacy.
6. Place an order. Sign back in as the pharmacist and verify it.
7. Sign in as the driver. Confirm the verified order appears in the queue, accept it, and advance through the delivery steps. At step 3, use **Ask customer to have pickup PIN ready** and verify the preset message lands in the order's driver chat. Complete the delivery with the PIN shown to the customer, and verify the order is delivered with completion method `pin`. Repeat with a separate order if desired; there is no in-app confirmation step.
8. Match each browser action to its API request ID. `LOG_LEVEL=verbose` logs the route, role, status, and request ID without logging the search term.

Pharmacist and driver role requests stay pending until staff approve them ([ADR-0006](../adr/0006-role-requests-approved-by-staff.md)). Verify all pharmacy credentials outside the app before linking the account.

## Deploy to Vercel

Create two Vercel projects from the repository. Set the root directory for each project:

| Project | Root directory | Framework | Environment variables |
|---|---|---|---|
| API | `apps/api` | Hono, detected from the default export in `src/index.ts` | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`, `LOG_LEVEL` |
| Web | `apps/web` | Vite | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL` |

Hono's Vercel guide supports zero-configuration setup when `src/index.ts` exports the Hono app as the default export. `apps/api/src/index.ts` already does this, so no API `vercel.json` is required. In the API project settings, enable **Include source files outside of the Root Directory** so the build can read the root npm workspace and `packages/shared` ([Vercel monorepo docs](https://vercel.com/docs/monorepos/monorepo-faq#are-shared-packages-supported)). Set `VITE_API_URL` to the API project's origin, without a trailing `/api`. Set `ALLOWED_ORIGINS` to the web project's full origin, such as `https://medisina-web.vercel.app`.

Apply migrations `0001` through `0013` to the production Supabase project. Add the web origin to Supabase Authentication Redirect URLs. Redeploy after changing Vercel environment values. See the [Hono Vercel deployment guide](https://hono.dev/docs/getting-started/vercel).

Vercel and live Supabase behavior have not been verified in this workspace because no Supabase project is provisioned.

For an exceptional stuck delivery at step 3, follow the [delivery confirmation support runbook](./delivery-confirmation-support.md). The runbook's manual release requires physical recovery and pharmacist inspection of the medicine.

## Verify the setup

- Open `http://localhost:8787/api/health`; a configured API reports `supabase: configured`. This checks environment presence, not database connectivity.
- Register and sign in through the web app. Confirm that the API logs `GET /api/me` with status `200`.
- Search for a medicine. Confirm that the browser sends `GET /api/stock?q=...` and the API returns inventory from the database.
- Sign in as a pharmacist and search inventory. Confirm the API limits the response to the linked verified pharmacy.
- Open chat threads receive new messages live over Supabase Realtime (migration `0009`). If they do not, check the browser console for `chat realtime:` warnings.
- Pings and orders update without a refresh (migrations `0011` and `0013`). If they do not, check the console for `live data:` warnings.
- In the browser console, call an authenticated route with the API client:

```js
const { api } = await import('/src/lib/api.ts');
await api('/pharmacies/me');
```

## Logging

Set `LOG_LEVEL` in `apps/api/.env` to `error`, `warn`, `info`, `verbose`, or `debug`. `debug` logs request and response bodies, which can contain personal data. Use it only for local development. Every response includes an `x-request-id` header that matches the API log entry.

## Troubleshoot

| Symptom | Likely cause |
|---|---|
| `/api/health` reports `not_configured` | The API did not load `apps/api/.env`, or a required Supabase value is empty. Start it with `npm run dev:api`. |
| Web shows setup instructions | `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is missing, or Vite needs a restart. |
| "Backend not configured" | The API environment has no Supabase URL or service-role key. |
| "Can't reach the Medisina server" | The API is not running, or its port differs from the Vite proxy target. |
| Browser reports a CORS error after deployment | Add the exact web origin to the API's `ALLOWED_ORIGINS`. |
| `401 Invalid token` | Web and API use different Supabase projects, or the project is unreachable. |
| `403 NO_PHARMACY` | The account has no `pharmacy_id`, or its botica is not verified. |
| `404 NO_PROFILE` | Migration `0002_auth_link.sql` was not applied before the account was created. |
| `500 DB_ERROR` names a missing column or relation | Apply the missing migration. |
| PIN completion reports that `confirmation_method` is missing from the schema cache | Apply `0008_delivery_confirmation.sql`, then run `NOTIFY pgrst, 'reload schema';` in the Supabase SQL editor if PostgREST still reports the cached schema. |

## Run the project gates

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd test --workspace=@medisina/web
npm.cmd run test:api
```
