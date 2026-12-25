-- Track closed state independently for pharmacist and rider chat channels.
alter table public.orders_reservations
  add column if not exists pharmacist_chat_closed_at timestamptz,
  add column if not exists driver_chat_closed_at timestamptz;

alter table public.stock_pings
  add column if not exists chat_closed_at timestamptz;
