# Backend waiting quality plan

## Goal

Keep the customer, pharmacist, and driver workflows clear and safe while the live Supabase project is unavailable. Fix local behavior that can be proved now, and keep database-dependent work behind explicit migration and live verification gates.

## Phase 1: Finish local workflow quality

- [x] Keep role identity and inventory server-backed. Do not add runtime sample data or a local persistence path.
- [x] Handle unexpected stock publish exceptions inside the modal so the user sees an actionable error and the modal stays open.
- [x] Give empty inventory and failed search distinct pharmacist states. Keep customer empty-catalog and no-search-results states distinct.
- [x] Use collision-resistant order numbers.
- [x] Stack stock form fields on narrow screens. Required fields and loading states already have visible labels and feedback.
- [ ] Verify the role flows, retry behavior, and narrow-screen layout in the browser.
- [ ] Measure the 620 kB JavaScript bundle and review PWA precaching before changing code splitting. The service worker currently precaches JavaScript assets, so lazy role chunks alone may not reduce first-visit downloads.

## Phase 2: Make database mutations atomic

- [ ] Reserve stock at checkout. Lock and decrement available stock in the same database transaction that inserts the pending order. This prevents two customers from buying the same remaining units while the pharmacist reviews the request.
- [ ] Release the reserved quantity in the same transaction that rejects a pending order. Guard the transition so a retry cannot release the same quantity twice.
- [ ] Make stock publication atomic so medicine catalog changes cannot remain after inventory publication fails.
- [ ] Make stock count adjustments atomic or reject stale writes with a version check.
- [ ] Add API behavior tests for concurrent orders, failed publication side effects, and concurrent stock adjustments.

## Phase 3: Verify with a real development project

- [ ] Apply migrations to a blank Supabase project and confirm the schema and RPC permissions.
- [ ] Register real customer, pharmacist, and driver accounts. Approve and link the pharmacy through the documented staff flow.
- [ ] Walk through search, stock publish, checkout, pharmacist review, driver acceptance, decline, and PIN delivery across separate sessions.
- [ ] Confirm private image access and ensure logs do not expose search terms, tokens, PINs, or patient details.
- [ ] Record the live result and remaining gaps in the tracker.

## Completion rule

Phase 1 can be completed locally. Phase 2 needs migration and API tests. Phase 3 stays open until a provisioned development project is available. A local build does not count as live database verification.

## Current status

The initial API-backed flows and role-scoped search are implemented. Local lint, build, web tests, and the focused API test pass after the first quality pass. The production build still reports a large JavaScript chunk warning. The live project is not configured. Remaining local browser checks and database consistency work are tracked above.
