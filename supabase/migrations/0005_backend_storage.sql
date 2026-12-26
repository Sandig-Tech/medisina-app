-- 0005: fields the UI collects that had nowhere to live, plus ping chat
-- threads and driver declines. Apply after 0001-0004. Additive only.

-- ── users → customer profile ──────────────────────────────────────────
-- The profile panel and checkout prefill; null until the user saves them.
alter table users
  add column phone text,
  add column address text,
  add column caregiver_name text;

-- ── store_inventory → Picture-to-Stock details ────────────────────────
-- shelf code shown in the pharmacist inventory, FEFO batch, low-stock alert.
alter table store_inventory
  add column stock_code text unique,
  add column packaging_unit text,
  add column batch_number text,
  add column reorder_threshold int not null default 10 check (reorder_threshold >= 0);

-- ── orders → checkout details ─────────────────────────────────────────
-- Patient, contact, drop-off and payment captured at pre-order; the rider
-- and the botica both need them. declined_driver_ids records riders who
-- passed on a queue ticket so it stops reappearing for them.
alter table orders_reservations
  add column patient_name text,
  add column caregiver_name text,
  add column contact_phone text,
  add column dropoff_address text,
  add column payment_note text,
  add column declined_driver_ids uuid[] not null default '{}';

-- ── medication_schedules → taken timestamp ────────────────────────────
-- The "Taken 7:34 PM" badge reads this instead of a client-side label.
alter table medication_schedules
  add column taken_at timestamptz;

-- ── chat → ping threads ───────────────────────────────────────────────
-- A stock request (ping) gets its own thread before any order exists.
-- Exactly one thread identifier must be set on every message.
alter table chat_messages
  alter column order_id drop not null,
  add column ping_id uuid references stock_pings(id) on delete cascade,
  add constraint chat_messages_thread_check check (num_nonnulls(order_id, ping_id) = 1);
create index chat_ping_sent_idx on chat_messages (ping_id, sent_at);

-- ── storage → private uploads bucket ──────────────────────────────────
-- Reseta photos and shelf photos are written by the API (service role) and
-- read back through signed URLs (GET /uploads). Never public.
insert into storage.buckets (id, name, public)
values ('medisina-uploads', 'medisina-uploads', false)
on conflict (id) do nothing;
