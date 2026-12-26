# ADR-0014: The pickup PIN is the only delivery completion method

- **Status:** Accepted, implemented in code; supersedes [ADR-0013](0013-two-method-delivery-confirmation.md)
- **Date:** 2026-12-26

## Context

ADR-0013 added customer app confirmation as a second delivery-completion method beside the pickup PIN. The web client shipped a customer "Confirm delivery" card, a driver confirmation-request action, a 15-minute request expiry, and a 10-second driver order poll while a request was pending. That flow duplicated the PIN path, added expiry and polling state the workspaces did not need, and gave two ways for the same handoff to complete. The customer already sees the four-digit PIN in the app, so the PIN alone verifies the handoff at the door.

## Decision

- The driver completes delivery only by submitting the customer's four-digit PIN through `POST /orders/:id/step` with `step: 4`. That path stamps `confirmed_at` and `confirmation_method = 'pin'`; the five-attempt, 30-second server lockout is unchanged.
- The app-confirmation client UI is removed. There is no customer "Confirm delivery" card, no driver confirmation-request action, no 15-minute expiry handling, and no confirmation-driven 10-second order polling in the web client.
- `POST /orders/:id/request-confirmation` and `POST /orders/:id/confirm`, migration `0008_delivery_confirmation.sql`, and `apps/api/src/routes/delivery-confirmation.test.ts` remain in the repository as legacy compatibility surface. No web client calls the endpoints; the docs describe them with a legacy note instead of deleting them.
- The Active trip view offers a button "Ask customer to have pickup PIN ready". It sends the preset message from `buildPinRequestMessage` in `apps/web/src/features/driver/constants.ts` to the order's `driver_to_customer` thread and enforces a 30-second per-order cooldown (`PIN_REQUEST_COOLDOWN_SECONDS`). The message asks the customer to have the PIN ready at handoff and not to send it in chat.
- The customer sees the PIN on the active-order card and in the Rider Chat header while a driver is assigned. This is a client-side display of the order's `pickup_pin` only; the PIN is never posted as a chat message.
- Drivers still never receive `pickup_pin`, `pin_attempts`, or `pin_locked_until` in API responses. Releasing a stuck step-3 run keeps the audited manual SQL path.

## Consequences

- One completion path removes the confirmation card, request expiry, and driver polling from the client. Remaining order and thread refreshes serve ordinary data freshness, not confirmation convergence.
- The legacy endpoints and migration columns stay deployed, so the server contract in `docs/driver-api-spec.md` remains accurate, but the shipped web app no longer exercises them. Removing them later requires an explicit migration and contract change.
- If the customer cannot provide the PIN, the order stays at step 3. Staff must not record delivery without it; the runbook release path still requires physical recovery, pharmacist inspection, and an audited admin operation.
- [ADR-0013](0013-two-method-delivery-confirmation.md) is superseded: its two-method decision no longer describes the shipped client.
