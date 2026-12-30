# ADR-0017: Refresh pings and orders from change signals

## Status

Accepted. Live verification is still open.

## Context

Stock pings and orders appeared on other screens only after a refresh. Chat was already live ([ADR-0015](0015-realtime-chat-delivery.md)), but it broadcasts whole rows. An order row holds fields such as `pickup_pin` and patient details.

## Decision

- Database triggers (migrations `0011` and `0013`) broadcast only the name of the changed resource, `pings` or `orders`, on private topics.
- The web app then refetches that list through the API, which applies the role rules. `apps/api` stays the only write path.
- Topics are per viewer: `live:user:<user_id>`, `live:pharmacy:<pharmacy_id>` and, for the open rider queue, `live:drivers`.
- The web app subscribes for the whole signed-in session, groups bursts for 300 ms, and reloads after each subscribe to catch up.
- `can_use_live_topic` decides who may listen. Clients have no insert policy, so they cannot broadcast.

## Consequences

- One change can cause several API reads. Every online rider refetches when the open queue changes.
- Access rules in `can_use_live_topic` must stay in step with `apps/api`.
- Apply `0011` and `0013` before deploying the web app. Without them nothing updates live.
- Stock and medicine listings still need a refresh. Reminders are not covered.
- The customer's 10-second order refresh remains as a fallback.
