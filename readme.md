# Medisina

## Quick start

```bash
npm install          # root, uses workspaces
npm run dev:web      # → http://localhost:3000
npm run dev:api      # → :8787 (boots without Supabase; /health reports state; reads apps/api/.env)
npm run lint         # tsc across workspaces — run before finishing
```

### Modifying environment variables for local testing

```sh
$ ALLOWED_ORIGINS=<your_domain_url> npm run dev:api # point url to front-end url to allow CORS.
$ LOG_LEVEL=<info|debug> npm run dev:api # helpful for figuring out errors
$ ALLOWED_HOSTS=<your_domain_url> npm run dev:web # point url to front-end url to prevent site from being blocked.
```
```
```

---

# What is Medisina?

Web-based healthcare access platform (PWA) for the Sayre Highway corridor in Bukidnon, Philippines — connecting patients, FDA-licensed independent *boticas*, delivery riders, and hospitals.

**Product goal:** reduce fragmented medicine stock visibility ("pharmacy hopping") and post-purchase dosing confusion through real-time stock checks, pre-ordering, Picture-to-Stock inventory entry, role-separated chats, and offline pill reminders.

**Current build:** the web PWA reads and writes only through the Hono API ([ADR-0010](./docs/adr/0010-api-single-store.md)) — there is no local demo state and no client seed data. The API and SQL migrations are checked in, and the web signs users in through Supabase Auth, but a live project has not been provisioned yet, so end-to-end behavior is unverified. Use the tracker and system map for as-built status.

## Structure

| Path | What |
| :-- | :-- |
| [`AGENTS.md`](./AGENTS.md) | Entry point for AI agents — read this first |
| [`CONTEXT.md`](./CONTEXT.md) | Cross-agent context router and sources of truth |
| [`Medisina concept note.md`](./Medisina%20concept%20note.md) | Product context hub: goal, scope, roadmap, rules |
| [`Project Tracker.md`](./Project%20Tracker.md) | Live phase/feature status |
| [`docs/system-map/`](./docs/system-map/AGENTS.md) | ICM system map: code areas, real flows, and change impact |
| [`.agents/skills/pstack/`](./.agents/skills/pstack/SKILL.md) | Pstack engineering workflows for supported agents |
| [`docs/`](./docs/) | Architecture, glossary, ADRs, workflows |
| [`apps/web/`](./apps/web/) | React + TS + Vite PWA (customer / pharmacist / driver) |
| [`apps/api/`](./apps/api/) | Hono thin API (auth, validation, audit, business rules) |
| [`packages/shared/`](./packages/shared/) | Zod schemas — the client ⇄ API contract |
| [`supabase/migrations/`](./supabase/migrations/) | SQL schema + RLS |

The app requires an authenticated Supabase account to open a role workspace. Without Supabase configuration, it shows setup instructions. To run it with real data, create a Supabase project, apply `supabase/migrations/` in order (`0001`–`0013`), and configure the API (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`, optional `LOG_LEVEL`) and web (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) environment files. The app creates no sample records. See [`docs/workflows/run-the-app.md`](./docs/workflows/run-the-app.md) for setup, an authenticated walkthrough, deployment notes, and troubleshooting.

## Docs

- [Architecture](./docs/architecture.md) — system design, diagrams, request lifecycle
- [Glossary](./docs/glossary.md) — domain terms (*botica*, *reseta*, PNDF, …)
- [ADRs](./docs/adr/) — why the system is shaped this way (auth, role requests, API ownership rules, logging, authenticated workspaces, API as the single store: 0005–0010), live chat delivery: 0015, live ping and order updates: 0017
- [Workflows](./docs/workflows/) — how to run the app and how to add a feature
- [Agent context](./CONTEXT.md) — task-based reading routes for different AI tools
- [1.2 Pharmacist Interface REST API Specification](./docs/pharmacist-api-spec.md) — language-agnostic REST contract & attributes
