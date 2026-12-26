-- Live chat: broadcast each committed message on a private per-thread topic.
--   chat:order:<order_id>:<channel>
--   chat:ping:<ping_id>:pharmacist_to_customer

create or replace function public.broadcast_chat_message()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(
    to_jsonb(new),
    'message_created',
    'chat:' || case when new.order_id is not null
                 then 'order:' || new.order_id
                 else 'ping:' || new.ping_id
               end || ':' || new.channel,
    true
  );
  return null;
end;
$$;

create trigger chat_messages_broadcast
  after insert on public.chat_messages
  for each row execute function public.broadcast_chat_message();

-- Who may listen. Mirrors canUseThread / canUsePingThread in
-- apps/api/src/lib/access.ts: change both together.
create or replace function public.can_use_chat_topic(topic text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  kind text := split_part(topic, ':', 2);
  thread_id text := split_part(topic, ':', 3);
  chan text := split_part(topic, ':', 4);
  my_role text;
  my_pharmacy uuid;
begin
  if me is null or split_part(topic, ':', 1) <> 'chat'
     or chan not in ('pharmacist_to_customer', 'driver_to_customer') then
    return false;
  end if;

  select u.role::text, case when p.is_verified then u.pharmacy_id end
    into my_role, my_pharmacy
    from public.users u
    left join public.pharmacies p on p.id = u.pharmacy_id
   where u.id = me;
  my_role := coalesce(my_role, 'customer');

  if kind = 'order' then
    return exists (
      select 1 from public.orders_reservations o
       where o.id::text = thread_id and (
         my_role = 'admin'
         or (my_role = 'customer' and o.user_id = me)
         or (my_role = 'pharmacist' and chan = 'pharmacist_to_customer' and o.pharmacy_id = my_pharmacy)
         or (my_role = 'driver' and chan = 'driver_to_customer' and o.driver_id = me)
       )
    );
  elsif kind = 'ping' and chan = 'pharmacist_to_customer' then
    return exists (
      select 1 from public.stock_pings s
        join public.store_inventory i on i.id = s.inventory_id
       where s.id::text = thread_id and (
         my_role = 'admin'
         or (my_role = 'customer' and s.user_id = me)
         or (my_role = 'pharmacist' and i.pharmacy_id = my_pharmacy)
       )
    );
  end if;
  return false;
end;
$$;

revoke all on function public.can_use_chat_topic(text) from public, anon;
grant execute on function public.can_use_chat_topic(text) to authenticated;

-- Receive only: there is no insert policy, so clients cannot broadcast.
create policy "chat participants receive broadcasts"
  on realtime.messages for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and public.can_use_chat_topic((select realtime.topic()))
  );
