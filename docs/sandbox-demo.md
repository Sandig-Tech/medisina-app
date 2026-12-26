# Authenticated cross-role walkthrough

This walkthrough uses a blank development database, real Supabase accounts, and a real staff-verified pharmacy. The app has no role chooser, sample accounts, or database seed data.

## Current state

The customer, pharmacist, and driver workspaces use the API for business data. Customer stock search spans verified boticas. Pharmacist stock search is scoped to the signed-in pharmacist's verified botica. Pharmacist verification gates the driver queue, and the server checks the customer's PIN at delivery step 4.

No Supabase project is provisioned in this workspace. The API route tests use isolated synthetic responses; they do not prove the live database, storage, or full cross-device flow.

## Prepare a development project

Follow [`workflows/run-the-app.md`](./workflows/run-the-app.md) to apply migrations, configure Supabase, register accounts, and have staff approve the pharmacist and driver. Do not copy production data into the development project.

The walkthrough needs:

- One registered customer.
- One registered pharmacist linked to a staff-verified pharmacy.
- One registered driver approved by staff.
- `0001` through `0007` applied in order. `0007_stock_reservation.sql` covers atomic stock reservation and publication.

## Run the flow

1. Sign in as the pharmacist and publish a medicine with a real name, positive quantity, and positive price.
2. Sign in as the customer and search by the medicine's generic or brand name.
3. Place an order from the returned inventory item.
4. Sign in as the pharmacist and verify the order.
5. Sign in as the driver, accept the verified order, and advance delivery.
6. At delivery step 4, enter the PIN shown to the customer.
7. Match each request to its `x-request-id` and API log entry. Search terms are redacted from API request logs.

## Limits

This is not an isolated sandbox. Realtime messages, push notifications, and offline reminder alarms are not part of this walkthrough. Confirm the full flow against a configured development project before calling it live-verified.
