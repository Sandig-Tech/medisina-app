-- 0008: allow the authenticated customer to confirm a delivery in the app.

alter table public.orders_reservations
  add column confirmation_requested_at timestamptz,
  add column confirmed_at timestamptz,
  add column confirmation_method text,
  add constraint orders_reservations_confirmation_method_check
    check (confirmation_method is null or confirmation_method in ('pin', 'app')),
  add constraint orders_reservations_confirmation_pair_check
    check ((confirmed_at is null) = (confirmation_method is null));

-- Recovery is deliberately a manual, audited database operation. It can only
-- return a step-3 run to the queue after staff have recovered and inspected it.
create or replace function public.staff_release_stuck_driver_order(
  p_order_id uuid,
  p_staff_id uuid,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_order public.orders_reservations%rowtype;
  released_order public.orders_reservations%rowtype;
begin
  if p_reason is null or char_length(trim(p_reason)) not between 1 and 300 then
    raise exception 'Release reason must contain 1 to 300 characters';
  end if;

  if not exists (
    select 1 from public.users as u where u.id = p_staff_id and u.role = 'admin'
  ) then
    raise exception 'Staff release requires an admin account';
  end if;

  select o.* into active_order
  from public.orders_reservations as o
  where o.id = p_order_id
  for update;

  if not found
    or active_order.status <> 'dispatched'
    or active_order.delivery_step <> 3
    or active_order.driver_id is null
    or active_order.confirmed_at is not null then
    return null;
  end if;

  update public.orders_reservations as o
  set driver_id = null,
      status = 'verified',
      delivery_step = 1,
      confirmation_requested_at = null,
      pin_attempts = 0,
      pin_locked_until = null,
      declined_driver_ids = case
        when active_order.driver_id = any(coalesce(o.declined_driver_ids, '{}'::uuid[]))
          then coalesce(o.declined_driver_ids, '{}'::uuid[])
        else array_append(coalesce(o.declined_driver_ids, '{}'::uuid[]), active_order.driver_id)
      end
  where o.id = p_order_id
  returning o.* into released_order;

  insert into public.audit_logs (user_id, action, record_id, timestamp)
  values (
    p_staff_id,
    'manual_stuck_delivery_release: ' || trim(p_reason),
    p_order_id::text,
    now()
  );

  return to_jsonb(released_order);
end;
$$;

revoke all on function public.staff_release_stuck_driver_order(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.staff_release_stuck_driver_order(uuid, uuid, text) to service_role;
