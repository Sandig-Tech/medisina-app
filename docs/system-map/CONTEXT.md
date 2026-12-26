# System Map — Scope and Status

This is the ICM **System Map** for the Medisina monorepo. It indexes the nouns (code areas), the real flows (processes), and first-order change impact. It never replaces code, schemas, SQL, the product brief, or the tracker.

## Read path

1. Start with `effects/CONTEXT.md` for the task's likely impact.
2. Open only the linked object and process cards.
3. Follow each card's `See` link to the owning code or canonical document.
4. If source code disagrees with a card, source wins. Recheck the card and update it with the code change.

## Card vocabulary

- `universe: live` means the source path is part of the current system; it does not mean a feature is complete or deployed.
- `universe: leftover` means code remains but is no longer the main path.
- `universe: ghost` means a name, plan, or type exists without a wired path.
- `implementation` records whether the behavior is demo-only, scaffolded, connected, or missing.
- `review: inspected` means the cited files were read in this workspace snapshot; `stale` means recheck before relying on the card; `stub` means only the card shell exists.

## Revision note

Reviewed on 2026-12-23 against source changes for ADR-0010. The API, shared-contract, Supabase data, web, stock, and order cards now describe the API-backed store, private uploads, ping threads, driver declines, and step-4 PIN check. The live database and Vercel deployment remain unverified. Recheck every load-bearing claim against source before a change.

## Ownership

One fact has one owner: product and compliance intent → `Medisina concept note.md`; current milestone state → `Project Tracker.md`; runtime behavior → code; intended system boundaries → `docs/architecture.md` and ADRs. This map only summarizes enough to route a reader.
