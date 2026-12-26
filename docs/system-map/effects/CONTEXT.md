# Change Impact — Start Here

Use this table to select cards before editing. It records first-order impact only; each card names adjacent areas that do not change automatically.

| If you are changing… | Read these cards and sources |
|---|---|
| Customer/pharmacist/driver UI, mobile layout, offline behavior | [`web-pwa.md`](../objects/web-pwa.md), [`feature-change.md`](../processes/feature-change.md), `apps/web/readme.md` |
| A request payload, role, enum, or shared record | [`shared-contract.md`](../objects/shared-contract.md), then [`api.md`](../objects/api.md) and [`supabase-data.md`](../objects/supabase-data.md) if persisted |
| Stock search, publish, freshness, or ping | [`stock-publish.md`](../processes/stock-publish.md), [`web-pwa.md`](../objects/web-pwa.md), [`shared-contract.md`](../objects/shared-contract.md), [`supabase-data.md`](../objects/supabase-data.md) |
| Image upload or signed image access | [`api.md`](../objects/api.md), [`web-pwa.md`](../objects/web-pwa.md), [`supabase-data.md`](../objects/supabase-data.md), `apps/api/src/routes/uploads.ts` |
| Pre-order, prescription verification, or dispatch | [`order-create-verify.md`](../processes/order-create-verify.md), [`api.md`](../objects/api.md), [`supabase-data.md`](../objects/supabase-data.md), product safety rules in `Medisina concept note.md` |
| Sign-in, registration, roles, or role requests | [`sign-in-and-role.md`](../processes/sign-in-and-role.md), [`web-pwa.md`](../objects/web-pwa.md), [`api.md`](../objects/api.md), [`supabase-data.md`](../objects/supabase-data.md), `docs/adr/0005-supabase-auth-server-decides-role.md`, `docs/adr/0006-role-requests-approved-by-staff.md` |
| Authorization, ownership checks, audit, or sensitive data access | [`api.md`](../objects/api.md), [`supabase-data.md`](../objects/supabase-data.md), `docs/adr/0001-thin-api-layer.md`, `docs/adr/0003-supabase.md`, `docs/adr/0007-api-ownership-and-order-rules.md` |
| API logging, `LOG_LEVEL`, or request ids | [`api.md`](../objects/api.md), `apps/api/src/lib/logger.ts`, `docs/adr/0008-request-logging-and-log-level.md` |
| SQL tables, constraints, or RLS | [`supabase-data.md`](../objects/supabase-data.md), [`shared-contract.md`](../objects/shared-contract.md), `docs/adr/0003-supabase.md` |
| A new product requirement or compliance rule | `Medisina concept note.md`, [`feature-change.md`](../processes/feature-change.md), relevant object cards, then `Project Tracker.md` |
| Repo/agent instructions or a new top-level module | This map's [`AGENTS.md`](../AGENTS.md), [`schema.md`](../_meta/schema.md), `docs/adr/0004-agent-context-map.md`, root `AGENTS.md` and provider pointers |

Do not assume a live integration has been verified just because the web app calls an API route. The web store now reads and writes business data through the API, but the migrations and routes still need verification against a provisioned Supabase project.
