# Medisina — Project Context

Medisina is a healthcare-access PWA for patients, independent pharmacies (*boticas*), and delivery riders along the Sayre Highway corridor in Bukidnon. The product goal and regulatory scope live in [`Medisina concept note.md`](./Medisina%20concept%20note.md); do not treat the product brief as proof that a feature is implemented.

## Source of truth

| Question | Read |
|---|---|
| What is the product, who is it for, and what rules constrain it? | [`Medisina concept note.md`](./Medisina%20concept%20note.md), especially product scope and hard rules |
| What is implemented, partial, or missing? | [`Project Tracker.md`](./Project%20Tracker.md), then confirm code for the task |
| Which code areas and flows does a change touch? | [`docs/system-map/AGENTS.md`](./docs/system-map/AGENTS.md), then only the relevant cards |
| What is the target system shape and why? | [`docs/architecture.md`](./docs/architecture.md) and [`docs/adr/`](./docs/adr/) |
| How do I run or change the app? | [`docs/workflows/run-the-app.md`](./docs/workflows/run-the-app.md) and [`docs/workflows/add-a-feature.md`](./docs/workflows/add-a-feature.md) |
| What do domain terms mean? | [`docs/glossary.md`](./docs/glossary.md) |
| How do sign-in, roles, role requests, API ownership rules, logging, the single-store rule, and delivery confirmation work, and why? | [`docs/adr/0005`](./docs/adr/0005-supabase-auth-server-decides-role.md) to [`0010`](./docs/adr/0010-api-single-store.md), [`ADR-0014`](./docs/adr/0014-pin-only-delivery-confirmation.md) (supersedes [`ADR-0013`](./docs/adr/0013-two-method-delivery-confirmation.md)), and the [sign-in card](./docs/system-map/processes/sign-in-and-role.md) |
| How do I run the authenticated cross-role walkthrough? | [`docs/sandbox-demo.md`](./docs/sandbox-demo.md) and [`docs/workflows/run-the-app.md`](./docs/workflows/run-the-app.md). |

## Context loading

Read the system-map effect index for the change you are making. Open only the referenced cards and their source files; do not load the whole map or all project docs by default. The map is a catalog of code and flows, not a second specification. If a card conflicts with source code, trust the code and update the card after verifying the new behavior.

The repo uses a monorepo boundary: `apps/web` owns the three role PWAs, `apps/api` owns server auth, validation, and write handling, `packages/shared` owns the Zod request/data contract, and `supabase/migrations` owns SQL schema and RLS. The current implementation state and known gaps are tracked separately; the target architecture diagram is not a claim that every integration is live.

For feature work, follow the existing contract → migration → API → web → verify sequence in `docs/workflows/add-a-feature.md`. Keep product/privacy rules in the concept note, technical invariants in the architecture docs, and live status in the tracker. Update the owning source once, then link to it instead of copying the fact elsewhere.

## Agent compatibility

`AGENTS.md` is the canonical entry file. `CLAUDE.md` and `GEMINI.md` are thin imports; GitHub Copilot points here from `.github/copilot-instructions.md`. Other agents should read this file and then follow the same task routes. If Pstack skills are unavailable, the plain Markdown workflow and project docs remain sufficient to work in the repo.
