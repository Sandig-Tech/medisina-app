# Authenticated cross-role walkthrough

This walkthrough uses a blank development database, real Supabase accounts, and a real staff-verified pharmacy. The app has no role chooser, sample accounts, or database seed data.

## Current state

The customer, pharmacist, and driver workspaces use the API for business data. Customer stock search spans verified boticas. Pharmacist stock search is scoped to the signed-in pharmacist's verified botica. Pharmacist verification gates the driver queue. Delivery is completed by the assigned driver entering the customer's PIN.

No Supabase project is provisioned in this workspace. The API route tests use isolated synthetic responses; they do not prove the live database, storage, or full cross-device flow.

## Prepare a development project

Follow [`workflows/run-the-app.md`](./workflows/run-the-app.md) to apply migrations, configure Supabase, register accounts, and have staff approve the pharmacist and driver. Do not copy production data into the development project.

Use a separate browser or browser profile for each role. Supabase shares a session across tabs in the same browser profile; do not enable per-tab session storage.

The walkthrough needs:

- One registered customer.
- One registered pharmacist linked to a staff-verified pharmacy.
- One registered driver approved by staff.
- `0001` through `0010` applied in order. `0007_stock_reservation.sql` covers atomic stock reservation and publication; `0008_delivery_confirmation.sql` adds the legacy confirmation fields and the audited staff release operation. `0009_chat_realtime.sql` adds live chat delivery. `0010_driver_decline_notice.sql` atomically records driver passes and inserts an in-app notice.

## Run the flow

1. Sign in as the pharmacist and publish a medicine with a real name, positive quantity, and positive price.
2. Sign in as the customer and search by the medicine's generic or brand name.
3. Place an order from the returned inventory item.
4. Sign in as the pharmacist and verify the order.
5. Sign in as the driver, accept the verified order, and advance delivery.
6. At delivery step 3, use **Ask customer to have pickup PIN ready** in the Active trip view and verify the preset message appears in the order's driver chat; a second attempt within 30 seconds is disabled and shows the retry countdown.
7. Complete delivery with the PIN shown to the customer and verify the completion method is `pin`.
8. Match each request to its `x-request-id` and API log entry. Search terms are redacted from API request logs.

## Limits

This is not an isolated sandbox. The PIN-ready request is an ordinary chat message, not a push notification; an open driver chat receives it live, otherwise the customer sees it when the thread loads. Offline reminder alarms are not part of this walkthrough. Confirm the full flow against a configured development project before calling it live-verified. See the [delivery confirmation support runbook](./workflows/delivery-confirmation-support.md) for unresolved handoffs.
