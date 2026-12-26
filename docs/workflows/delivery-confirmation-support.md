# Delivery confirmation support

## Normal handoff

Delivery completes only when the driver submits the customer's four-digit PIN through `POST /orders/:id/step` with `step: 4`. The customer sees the PIN on the active-order card and in the Rider Chat header while a driver is assigned; it is a client-side display and is never posted as a chat message. The driver never receives the stored PIN.

At delivery step 3, the driver can use **Ask customer to have pickup PIN ready** in the Active trip view. It sends a preset chat message to the order's `driver_to_customer` thread asking the customer to have the PIN ready at handoff, with a 30-second per-order cooldown. The message is an ordinary chat message: there is no SMS, push notification, or Realtime delivery, so the customer sees it when the thread loads.

The two-method app-confirmation flow from [ADR-0013](../adr/0013-two-method-delivery-confirmation.md) is superseded by [ADR-0014](../adr/0014-pin-only-delivery-confirmation.md). The server routes `POST /orders/:id/request-confirmation` and `POST /orders/:id/confirm` and the confirmation columns from migration `0008` remain as legacy compatibility surface; no shipped client calls them.

## The PIN is unavailable

Leave the order dispatched at step 3. Do not mark it delivered, use another customer's code, or bypass confirmation. Contact the customer and botica through the approved support channel. If the customer confirms possession but cannot provide the PIN, escalate for an authorized staff decision; the current completion method cannot verify that handoff.

## Release a stuck run back to the queue

This is a manual database operation for an authorized platform operator. It is not exposed in the app or public API. Use it only after all of the following are true:

1. Staff have confirmed the customer did not receive the order.
2. The driver has returned the medicine to the botica.
3. A pharmacist has inspected the returned medicine and confirmed it can remain reserved for this order.
4. An admin account ID and a concise reason are available for the audit record.

Run the function in the Supabase SQL editor as an authorized database operator, replacing the placeholders with the order ID, an existing admin user's ID, and the incident reason:

```sql
select public.staff_release_stuck_driver_order(
  '<order-uuid>'::uuid,
  '<admin-user-uuid>'::uuid,
  'Driver returned the medicine; pharmacist inspected and approved the reserved stock.'
);
```

The operation locks the order and returns `null` unless it is still dispatched at step 3, assigned to a driver, and not confirmed. On success it clears the assignment and confirmation request, returns the order to verified step 1, excludes the former driver from the queue, resets the PIN lockout, and writes the admin and reason to `audit_logs`. The customer and pharmacy still need to be contacted through the approved support channel because this manual operation does not send a chat message.

Never use this function if the customer has the medicine. Never release the order while the driver still has it. If physical recovery or inspection cannot be confirmed, leave the order dispatched at step 3 and escalate without changing the database.
