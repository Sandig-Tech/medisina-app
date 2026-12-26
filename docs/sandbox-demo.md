# Authenticated cross-role walkthrough

This walkthrough uses a blank development database, real Supabase accounts, and a real staff-verified pharmacy. The app has no role chooser, sample accounts, or database seed data.

## Current state

The customer, pharmacist, and driver workspaces use the API for business data. Customer stock search spans verified boticas. Pharmacist stock search is scoped to the signed-in pharmacist's verified botica. Pharmacist verification gates the driver queue. Delivery can be confirmed by the customer in app or by the assigned driver entering the customer's PIN.

No Supabase project is provisioned in this workspace. The API route tests use isolated synthetic responses; they do not prove the live database, storage, or full cross-device flow.

## Prepare a development project

Follow [`workflows/run-the-app.md`](./workflows/run-the-app.md) to apply migrations, configure Supabase, register accounts, and have staff approve the pharmacist and driver. Do not copy production data into the development project.

Use a separate browser or browser profile for each role. Supabase shares a session across tabs in the same browser profile; do not enable per-tab session storage.

The walkthrough needs:

- One registered customer.
- One registered pharmacist linked to a staff-verified pharmacy.
- One registered driver approved by staff.
- `0001` through `0008` applied in order. `0007_stock_reservation.sql` covers atomic stock reservation and publication; `0008_delivery_confirmation.sql` adds app confirmation and the audited staff release operation.

## Run the flow

1. Sign in as the pharmacist and publish a medicine with a real name, positive quantity, and positive price.
2. Sign in as the customer and search by the medicine's generic or brand name.
3. Place an order from the returned inventory item.
4. Sign in as the pharmacist and verify the order.
5. Sign in as the driver, accept the verified order, and advance delivery.
6. At delivery step 3, request app confirmation. In the customer browser, open or refresh the order, confirm only after receiving the medicine, and verify the driver sees the completion after polling.
7. On a separate order, complete delivery with the PIN shown to the customer and verify the completion method is `pin`.
8. Match each request to its `x-request-id` and API log entry. Search terms are redacted from API request logs.

## Limits

This is not an isolated sandbox. Customer confirmation is visible after app open/refresh, not through push or Realtime; driver convergence uses 10-second polling. Offline reminder alarms are not part of this walkthrough. Confirm the full flow against a configured development project before calling it live-verified. See the [delivery confirmation support runbook](./workflows/delivery-confirmation-support.md) for unresolved handoffs.
