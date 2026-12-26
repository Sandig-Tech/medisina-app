-- 0007: make stock writes atomic. Same pattern as 0006 — security-definer
-- functions called only by the API (service role), so the check, the write,
-- and the side effects commit or roll back together.
--
-- - Order creation reserves units: the shelf count is decremented under a row
--   lock, so two concurrent checkouts cannot both pass the stock check.
-- - Rejecting a reseta releases the reservation in the same transaction as the
--   status change.
-- - Quantity steppers send a delta; the server applies it (clamped at zero)
--   instead of trusting an absolute count read from a stale client row.
-- - Publication resolves or creates the catalog row and upserts the shelf row
--   in one transaction, with an advisory lock so two publishes of the same
--   medicine name cannot create duplicate catalog rows.

-- The reservation aggregate in create_order_with_stock filters on these columns.
create index if not exists orders_reservations_inventory_status_idx
  on orders_reservations (inventory_id, status);

-- ── create an order and reserve its units ──────────────────────────────
-- Returns {"status": "ok", "order": {...}} or a failure status the API maps
-- to 404 / 400 / 409. The row lock serializes concurrent checkouts: the
-- second caller waits, then sees the first order's decrement.
create or replace function public.create_order_with_stock(
  p_order_number text,
  p_user_id uuid,
  p_pharmacy_id uuid,
  p_inventory_id uuid,
  p_quantity int,
  p_senior_discount boolean,
  p_rx_image_url text,
  p_patient_name text,
  p_caregiver_name text,
  p_contact_phone text,
  p_dropoff_address text,
  p_payment_note text,
  p_pickup_pin text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.store_inventory%rowtype;
  v_order public.orders_reservations%rowtype;
  v_total numeric(10,2);
begin
  if p_quantity is null or p_quantity < 1 then
    return jsonb_build_object('status', 'invalid_quantity');
  end if;

  select * into v_item from public.store_inventory where id = p_inventory_id for update;
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  if v_item.pharmacy_id <> p_pharmacy_id then
    return jsonb_build_object('status', 'pharmacy_mismatch');
  end if;
  if v_item.stock_count < p_quantity then
    return jsonb_build_object('status', 'insufficient_stock');
  end if;

  -- 20% Senior/PWD is an estimate only — the pharmacist verifies eligibility.
  v_total := round(v_item.unit_price * p_quantity * case when p_senior_discount then 0.8 else 1 end, 2);

  insert into public.orders_reservations (
    order_number, user_id, pharmacy_id, inventory_id, quantity, senior_discount,
    total_price, rx_image_url, patient_name, caregiver_name, contact_phone,
    dropoff_address, payment_note, status, delivery_step, pickup_pin
  ) values (
    p_order_number, p_user_id, p_pharmacy_id, p_inventory_id, p_quantity, p_senior_discount,
    v_total, p_rx_image_url, p_patient_name, p_caregiver_name, p_contact_phone,
    p_dropoff_address, p_payment_note, 'pending_verification', 1, p_pickup_pin
  )
  returning * into v_order;

  update public.store_inventory
     set stock_count = stock_count - p_quantity
   where id = p_inventory_id;

  return jsonb_build_object('status', 'ok', 'order', to_jsonb(v_order));
end;
$$;

-- ── reject a reseta and release its reservation ────────────────────────
-- Returns the cancelled order, or null when the order is not awaiting
-- verification (the API maps that to 409 BAD_STATE).
create or replace function public.reject_order_with_restock(
  p_order_id uuid,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders_reservations%rowtype;
begin
  update public.orders_reservations
     set status = 'cancelled',
         reject_reason = p_reason
   where id = p_order_id
     and status = 'pending_verification'
  returning * into v_order;

  if not found then
    return null;
  end if;

  if v_order.inventory_id is not null then
    update public.store_inventory
       set stock_count = stock_count + v_order.quantity
     where id = v_order.inventory_id;
  end if;

  return to_jsonb(v_order);
end;
$$;

-- ── apply a quantity delta from the pharmacist's steppers ──────────────
-- Returns the updated row, or null when the item does not exist. The UPDATE
-- itself is the critical section: two staff sessions cannot overwrite each
-- other's presses the way an absolute count from a cached client row could.
create or replace function public.adjust_stock_count(
  p_id uuid,
  p_delta int
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.store_inventory%rowtype;
begin
  update public.store_inventory
     set stock_count = greatest(0, stock_count + p_delta),
         confirmed_at = now()
   where id = p_id
  returning * into v_item;

  return to_jsonb(v_item);
end;
$$;

-- ── publish shelf stock in one transaction ─────────────────────────────
-- Returns the inventory row (without the pharmacies/medicines embeds; the
-- API re-selects those). Republishing an item updates its row instead of
-- failing on the (pharmacy_id, medicine_id) unique constraint.
create or replace function public.publish_stock(
  p_pharmacy_id uuid,
  p_med_name text,
  p_stock_count int,
  p_unit_price numeric,
  p_dosage text,
  p_photo_url text,
  p_generic_name text,
  p_brand_name text,
  p_dosage_form text,
  p_packaging_unit text,
  p_rx_required boolean,
  p_expires_at timestamptz,
  p_batch_number text,
  p_reorder_threshold int
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_med_id uuid;
  v_item public.store_inventory%rowtype;
  v_code text;
  v_attempt int;
begin
  -- Serialize lookup-or-create per medicine name: a concurrent publish of the
  -- same name must see the row this transaction creates, not insert its own.
  perform pg_advisory_xact_lock(hashtextextended('publish_stock:' || lower(trim(p_med_name)), 0));

  select id into v_med_id
    from public.medicines
   where lower(generic_name) = lower(trim(p_med_name))
   limit 1;

  if v_med_id is null then
    insert into public.medicines (generic_name, brand_name, form, is_rx_required)
    values (
      coalesce(nullif(trim(p_generic_name), ''), p_med_name),
      p_brand_name,
      p_dosage_form,
      coalesce(p_rx_required, true)
    )
    returning id into v_med_id;
  else
    update public.medicines
       set brand_name = coalesce(p_brand_name, brand_name),
           form = coalesce(p_dosage_form, form),
           is_rx_required = coalesce(p_rx_required, is_rx_required)
     where id = v_med_id;
  end if;

  insert into public.store_inventory (
    pharmacy_id, medicine_id, stock_count, unit_price, recommended_dosage,
    photo_url, packaging_unit, batch_number, expires_at, reorder_threshold, confirmed_at
  ) values (
    p_pharmacy_id, v_med_id, p_stock_count, p_unit_price, p_dosage,
    p_photo_url, p_packaging_unit, p_batch_number, p_expires_at,
    coalesce(p_reorder_threshold, 10), now()
  )
  on conflict (pharmacy_id, medicine_id) do update set
    stock_count = excluded.stock_count,
    unit_price = excluded.unit_price,
    recommended_dosage = excluded.recommended_dosage,
    photo_url = excluded.photo_url,
    packaging_unit = excluded.packaging_unit,
    batch_number = excluded.batch_number,
    expires_at = excluded.expires_at,
    reorder_threshold = excluded.reorder_threshold,
    confirmed_at = excluded.confirmed_at
  returning * into v_item;

  -- First publish of this item gets its shelf code (STK-XXXX). The row lock
  -- from the upsert is held to commit, so only a collision with another
  -- item's code can fail here; retry with a fresh number.
  if v_item.stock_code is null then
    for v_attempt in 1..10 loop
      begin
        v_code := 'STK-' || (1000 + floor(random() * 9000))::int::text;
        update public.store_inventory
           set stock_code = v_code
         where id = v_item.id
           and stock_code is null
        returning * into v_item;
        exit when v_item.stock_code is not null;
      exception when unique_violation then
        null; -- another item holds this code; loop for a new one
      end;
    end loop;
    if v_item.stock_code is null then
      raise exception 'Could not assign a stock code to this inventory item';
    end if;
  end if;

  return to_jsonb(v_item);
end;
$$;

revoke all on function public.create_order_with_stock(text, uuid, uuid, uuid, int, boolean, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.reject_order_with_restock(uuid, text) from public, anon, authenticated;
revoke all on function public.adjust_stock_count(uuid, int) from public, anon, authenticated;
revoke all on function public.publish_stock(uuid, text, int, numeric, text, text, text, text, text, text, boolean, timestamptz, text, int) from public, anon, authenticated;

grant execute on function public.create_order_with_stock(text, uuid, uuid, uuid, int, boolean, text, text, text, text, text, text, text) to service_role;
grant execute on function public.reject_order_with_restock(uuid, text) to service_role;
grant execute on function public.adjust_stock_count(uuid, int) to service_role;
grant execute on function public.publish_stock(uuid, text, int, numeric, text, text, text, text, text, text, boolean, timestamptz, text, int) to service_role;
