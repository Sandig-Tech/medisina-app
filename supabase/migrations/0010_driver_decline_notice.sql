-- Atomically pass an open queue ticket and notify the customer and pharmacy.
-- The shared pharmacist_to_customer thread is visible to both order parties.
create or replace function public.decline_driver_order_with_notice(
  p_order_id uuid,
  p_driver_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_row public.orders_reservations%rowtype;
  declined_ids uuid[];
begin
  select * into order_row
    from public.orders_reservations
   where id = p_order_id
   for update;

  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  if order_row.status <> 'verified' or order_row.driver_id is not null then
    return jsonb_build_object('status', 'bad_state');
  end if;

  declined_ids := coalesce(order_row.declined_driver_ids, '{}'::uuid[]);
  if p_driver_id = any(declined_ids) then
    return jsonb_build_object('status', 'already_declined', 'order', jsonb_build_object('id', p_order_id));
  end if;

  update public.orders_reservations
     set declined_driver_ids = array_append(declined_ids, p_driver_id)
   where id = p_order_id;

  insert into public.chat_messages (order_id, sender_id, channel, message)
  values (
    p_order_id,
    p_driver_id,
    'pharmacist_to_customer',
    'A rider passed on this delivery. Your order remains open while another rider is sought.'
  );

  return jsonb_build_object('status', 'ok', 'order', jsonb_build_object('id', p_order_id));
end;
$$;

revoke all on function public.decline_driver_order_with_notice(uuid, uuid) from public, anon, authenticated;
grant execute on function public.decline_driver_order_with_notice(uuid, uuid) to service_role;
