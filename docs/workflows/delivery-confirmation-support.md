# Delivery confirmation support

## Normal handoff

At delivery step 3, a driver can ask the customer to confirm receipt in the app. That request expires after 15 minutes. The customer must be signed in as the order owner and must confirm only after the medicine is physically handed over. The driver can instead enter the four-digit PIN the customer sees in the app. Both successful methods complete the order; the driver never receives the stored PIN.

The app confirmation appears when the customer opens or refreshes the app. There is no SMS, push notification, or Realtime delivery. The API writes a message to the order's driver chat as a nudge. If the request expires, the driver can request again.

## Neither confirmation method is available

Leave the order dispatched at step 3. Do not mark it delivered, use another customer's code, or bypass confirmation. Contact the customer and botica through the approved support channel. If the customer confirms possession outside the app but cannot use the app or provide the PIN, escalate for an authorized staff decision; the current completion methods cannot verify that handoff.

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
