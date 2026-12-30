# ADR-0015: Deliver chat messages with Supabase Realtime Broadcast

## Status

Accepted.

## Context

Participants did not see new messages until a thread was reloaded, and the customer chat polled every 10 seconds.

## Decision

- `apps/api` stays the only write path. `POST /api/messages` persists the message.
- A database trigger (migration `0009`) broadcasts each committed row on a private topic: `chat:order:<id>:<channel>` or `chat:ping:<id>:pharmacist_to_customer`.
- The web app subscribes while a chat is open, merges by message ID, and refetches the thread after each subscribe.
- A `select` policy on `realtime.messages` decides who may listen. Clients have no insert policy, so they cannot broadcast.

## Consequences

- The browser now receives chat data directly from Supabase. It still writes and reads history through the API ([ADR-0010](0010-api-single-store.md)).
- Access rules exist twice: `can_use_chat_topic` in SQL and `apps/api/src/lib/access.ts`. Change them together.
- Migration `0009` must be applied before the web app is deployed, because the customer chat no longer polls.
- Retry-safe sends (`client_message_id`), unread indicators, and live stock updates are not covered. Ping and order updates came later ([ADR-0017](0017-live-updates-by-change-signal.md)).
