-- 0006: retain driver run withdrawal reasons and make accept/withdraw atomic.

create table driver_run_withdrawals (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references orders_reservations(id) on delete cascade,
  driver_id uuid not null references users(id),
  reason text not null check (char_length(trim(reason)) between 1 and 300),
  created_at timestamptz not null default now()
);

create index driver_run_withdrawals_order_created_idx
  on driver_run_withdrawals (order_id, created_at desc);

alter table driver_run_withdrawals enable row level security;

create policy "drivers read own run withdrawals"
  on driver_run_withdrawals for select using (auth.uid() = driver_id);

create or replace function public.accept_driver_order(
  p_order_id uuid,
  p_driver_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  accepted_order public.orders_reservations%rowtype;
begin
  update public.orders_reservations as o
  set driver_id = p_driver_id,
      status = 'dispatched',
      delivery_step = 1
  where o.id = p_order_id
    and o.status = 'verified'
    and o.driver_id is null
    and not (p_driver_id = any(o.declined_driver_ids))
  returning o.* into accepted_order;

  if not found then
    return null;
  end if;

  insert into public.chat_messages (order_id, sender_id, channel, message)
  values (
    p_order_id,
    p_driver_id,
    'driver_to_customer',
    'Hi, I have accepted your delivery. I will send you an update after I pick it up.'
  );

  return to_jsonb(accepted_order);
end;
$$;

create or replace function public.withdraw_driver_order(
  p_order_id uuid,
  p_driver_id uuid,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  withdrawn_order public.orders_reservations%rowtype;
begin
  if p_reason is null or char_length(trim(p_reason)) not between 1 and 300 then
    raise exception 'Withdrawal reason must contain 1 to 300 characters';
  end if;

  update public.orders_reservations as o
  set driver_id = null,
      status = 'verified',
      declined_driver_ids = array_append(o.declined_driver_ids, p_driver_id)
  where o.id = p_order_id
    and o.status = 'dispatched'
    and o.driver_id = p_driver_id
    and o.delivery_step = 1
  returning o.* into withdrawn_order;

  if not found then
    return null;
  end if;

  insert into public.driver_run_withdrawals (order_id, driver_id, reason)
  values (p_order_id, p_driver_id, trim(p_reason));

  return to_jsonb(withdrawn_order);
end;
$$;

revoke all on function public.accept_driver_order(uuid, uuid) from public, anon, authenticated;
revoke all on function public.withdraw_driver_order(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.accept_driver_order(uuid, uuid) to service_role;
grant execute on function public.withdraw_driver_order(uuid, uuid, text) to service_role;
