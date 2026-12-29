-- Live data: tell clients that something changed, never what changed. They
-- refetch through the API, which applies the role rules.
--   live:user:<user_id>
--   live:pharmacy:<pharmacy_id>

create or replace function public.broadcast_ping_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  ping public.stock_pings%rowtype;
  pharmacy uuid;
  body jsonb := jsonb_build_object('resource', 'pings');
begin
  if tg_op = 'DELETE' then ping := old; else ping := new; end if;

  select i.pharmacy_id into pharmacy
    from public.store_inventory i where i.id = ping.inventory_id;

  perform realtime.send(body, 'changed', 'live:user:' || ping.user_id, true);
  if pharmacy is not null then
    perform realtime.send(body, 'changed', 'live:pharmacy:' || pharmacy, true);
  end if;
  return null;
end;
$$;

create trigger stock_pings_live
  after insert or update or delete on public.stock_pings
  for each row execute function public.broadcast_ping_change();

create or replace function public.can_use_live_topic(topic text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    topic = 'live:user:' || auth.uid()
    or exists (
      select 1 from public.users u
        join public.pharmacies p on p.id = u.pharmacy_id
       where u.id = auth.uid() and u.role::text = 'pharmacist' and p.is_verified
         and topic = 'live:pharmacy:' || p.id
    ),
    false
  );
$$;

revoke all on function public.can_use_live_topic(text) from public, anon;
grant execute on function public.can_use_live_topic(text) to authenticated;

-- Receive only, like chat: clients cannot broadcast.
create policy "live data receive"
  on realtime.messages for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and public.can_use_live_topic((select realtime.topic()))
  );
