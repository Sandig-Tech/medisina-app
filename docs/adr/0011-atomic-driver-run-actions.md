# ADR-0011: Make driver run acceptance and withdrawal atomic

## Status

Accepted

## Context

Accepting a run also needs to create its initial rider chat message. With two independent API writes, the order could be claimed while the greeting failed. Withdrawing a run must release the order and retain the driver's required reason together. A driver can withdraw only before pickup, and another driver must not claim the same order during the state transition.

## Decision

Use PostgreSQL functions called by the authenticated API for accept and withdraw. Each function performs its related state and history/message writes in one transaction. The API passes the authenticated driver's ID, removes PIN fields from returned order data, and continues to enforce role and request validation.

Withdrawal is allowed only for the assigned driver when the order is `dispatched` at delivery step 1. It clears the assignment, returns the order to `verified`, excludes the withdrawing driver from its queue, and stores the reason in `driver_run_withdrawals`.

## Consequences

- A failed initial message insert rolls back acceptance instead of leaving a partially completed action.
- A failed withdrawal history insert rolls back the release, preserving an auditable reason for each successful withdrawal.
- Driver queue and active-run screens remain projections of API order data; they do not create a second persistent client store.
- Local API tests can verify routing and response shaping, but the SQL functions require a provisioned Supabase project for live verification.

## See

- [Driver API specification](../driver-api-spec.md)
- [Order lifecycle](../system-map/processes/order-create-verify.md)
- [Migration 0006](../../supabase/migrations/0006_driver_run_withdrawals.sql)
