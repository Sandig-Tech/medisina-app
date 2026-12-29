-- Soft archive: hides a delivered order from the pharmacy work list.
-- The row is kept for receipts and audit.
alter table public.orders_reservations
  add column if not exists archived_at timestamptz;
