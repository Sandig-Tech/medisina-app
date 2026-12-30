-- Live order updates (see 0011). Adds one shared topic for the open rider queue:
--   live:drivers

create or replace function public.broadcast_order_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  before public.orders_reservations%rowtype;
  after public.orders_reservations%rowtype;
  topic text;
begin
  if tg_op <> 'INSERT' then before := old; end if;
  if tg_op <> 'DELETE' then after := new; end if;

  for topic in
    select distinct t from unnest(array[
      'live:user:' || coalesce(after.user_id, before.user_id),
      'live:pharmacy:' || coalesce(after.pharmacy_id, before.pharmacy_id),
      -- Both riders, so a released run also leaves the old rider's screen.
      'live:user:' || before.driver_id,
      'live:user:' || after.driver_id,
      -- The order is entering, leaving or changing in the open queue.
      case when (before.status::text = 'verified' and before.driver_id is null)
             or (after.status::text = 'verified' and after.driver_id is null)
           then 'live:drivers' end
    ]) as t
    where t is not null
  loop
    perform realtime.send(jsonb_build_object('resource', 'orders'), 'changed', topic, true);
  end loop;
  return null;
end;
$$;

create trigger orders_live
  after insert or update or delete on public.orders_reservations
  for each row execute function public.broadcast_order_change();

create or replace function public.can_use_live_topic(topic text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    topic = 'live:user:' || auth.uid()
    or exists (
      select 1 from public.users u
        join public.pharmacies p on p.id = u.pharmacy_id
       where u.id = auth.uid() and u.role::text = 'pharmacist' and p.is_verified
         and topic = 'live:pharmacy:' || p.id
    )
    or (topic = 'live:drivers' and exists (
      select 1 from public.users u where u.id = auth.uid() and u.role::text = 'driver'
    )),
    false
  );
$$;
