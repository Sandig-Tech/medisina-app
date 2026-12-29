import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import {
  AdvanceDeliveryRequest,
  CreateOrderRequest,
  DELIVERY_CONFIRMATION_TTL_MS,
  OrderStatus,
  VerifyOrderRequest,
  WithdrawDriverRunRequest,
} from '@medisina/shared';
import { requireAuth, requirePharmacy, requireRole } from '../middleware/auth';
import { requireSupabase } from '../lib/supabase';
import { dbError, fail, readBody } from '../lib/http';
import { isPharmacyStaff } from '../lib/access';
import { log } from '../lib/logger';

/** Delivery step that needs the customer's PIN — the door confirmation (see AdvanceDeliveryRequest). */
const PIN_STEP = 4;
const MAX_PIN_ATTEMPTS = 5;
const PIN_LOCK_MS = 30_000;

/** The pickup PIN is a secret between customer and botica — riders never see it. */
function forDriver<T extends Record<string, unknown>>(row: T): Omit<T, 'pickup_pin' | 'pin_attempts' | 'pin_locked_until'> {
  const { pickup_pin: _pin, pin_attempts: _a, pin_locked_until: _l, ...rest } = row;
  return rest;
}

/**
 * Pre-orders & reseta verification. Prescription (Rx) items MUST pass through
 * pharmacist verification before dispatch — enforced here, not in the UI
 * (FDA Advisory 2019-154: online ordering is an extension of a licensed botica).
 *
 * Lifecycle: pending_verification -> verified -> dispatched (driver accepts
 * at step 1) -> step 2 (pickup) -> step 3 (in transit) -> step 4 (PIN handoff).
 */
export const orderRouter = new Hono()
  .use('*', requireAuth)

  /**
   * GET /orders?status= — role-scoped list.
   * customer: own · pharmacist: their botica · driver: open queue + own runs · admin: all.
   */
  .get('/', async (c) => {
    const auth = c.get('auth');
    const sb = requireSupabase();
    const status = OrderStatus.safeParse(c.req.query('status'));

    let query = sb
      .from('orders_reservations')
      .select(
        '*, pharmacies(name, address), users!user_id(name), store_inventory(unit_price, medicines(generic_name, brand_name, dosage_strength, form))'
      )
      .order('created_at', { ascending: false });
    if (status.success) query = query.eq('status', status.data);

    switch (auth.role) {
      case 'customer':
        query = query.eq('user_id', auth.userId);
        break;
      case 'pharmacist':
        if (!auth.pharmacyId) return fail(c, 403, 'NO_PHARMACY', 'No verified pharmacy linked to this account');
        query = query.eq('pharmacy_id', auth.pharmacyId);
        break;
      case 'driver':
        query = query
          .or(`and(status.eq.verified,driver_id.is.null),driver_id.eq.${auth.userId}`)
          .not('declined_driver_ids', 'cs', `{${auth.userId}}`);
        break;
      case 'admin':
        break;
      default:
        return fail(c, 403, 'FORBIDDEN', 'Forbidden');
    }

    const { data, error } = await query;
    if (error) return dbError(c, error.message);
    const rows = data ?? [];
    return c.json({ orders: auth.role === 'driver' ? rows.map(forDriver) : rows });
  })

  /** POST /orders — customer places a pre-order. Price is computed here, never trusted from the client. */
  .post('/', requireRole('customer'), async (c) => {
    const auth = c.get('auth');
    const body = await readBody(c, CreateOrderRequest);
    if ('res' in body) return body.res;

    const sb = requireSupabase();
    const orderNumber = `#MDS-${randomUUID().replaceAll('-', '').toUpperCase()}`;

    // Rx gate at the API boundary: the client also blocks this, but the server
    // is the rule. An rx-required medicine needs a prescription photo.
    const { data: inventory, error: inventoryError } = await sb
      .from('store_inventory')
      .select('medicines!inner(is_rx_required)')
      .eq('id', body.data.inventory_id)
      .maybeSingle();
    if (inventoryError) return dbError(c, inventoryError.message);
    const medicine = Array.isArray(inventory) ? inventory[0] : inventory;
    if (medicine?.medicines?.is_rx_required && !body.data.rx_image_url) {
      return fail(c, 422, 'RX_IMAGE_REQUIRED', 'A prescription photo is required for this medicine');
    }

    // create_order_with_stock locks the shelf row, re-checks availability, and
    // inserts the order + decrements stock in one transaction (migration 0007),
    // so concurrent checkouts cannot both pass a read-then-write stock check.
    const { data, error } = await sb.rpc('create_order_with_stock', {
      p_order_number: orderNumber,
      p_user_id: auth.userId,
      p_pharmacy_id: body.data.pharmacy_id,
      p_inventory_id: body.data.inventory_id,
      p_quantity: body.data.quantity,
      p_senior_discount: body.data.senior_discount,
      p_rx_image_url: body.data.rx_image_url ?? null,
      p_patient_name: body.data.patient_name,
      p_caregiver_name: body.data.caregiver_name || null,
      p_contact_phone: body.data.contact_phone,
      p_dropoff_address: body.data.dropoff_address,
      p_payment_note: body.data.payment_note || null,
      p_pickup_pin: String(1000 + Math.floor(Math.random() * 9000)),
    });
    if (error) return dbError(c, error.message);

    const result = data as { status: string; order?: Record<string, unknown> };
    switch (result.status) {
      case 'not_found':
        return fail(c, 404, 'NOT_FOUND', 'Stock item not found');
      case 'pharmacy_mismatch':
        return fail(c, 400, 'VALIDATION', 'pharmacy_id does not match this stock item');
      case 'insufficient_stock':
        return fail(c, 409, 'INSUFFICIENT_STOCK', 'Not enough stock for that quantity');
      case 'invalid_quantity':
        return fail(c, 400, 'VALIDATION', 'quantity must be at least 1');
      case 'ok':
        break;
      default:
        return dbError(c, `Unexpected create_order_with_stock status: ${result.status}`);
    }

    const order = result.order as Record<string, unknown>;
    log.verbose('order created', { order: order.id, pharmacy: body.data.pharmacy_id, qty: body.data.quantity, total: order.total_price });
    c.set('auditRecordId', order.id as string);
    return c.json({ order }, 201);
  })

  /**
   * POST /orders/:id/verify — pharmacist verifies the reseta (-> verified, joins the
   * rider queue) or rejects it with a reason (-> cancelled, customer is told in chat).
   */
  .post('/:id/verify', requireRole('pharmacist', 'admin'), requirePharmacy, async (c) => {
    const auth = c.get('auth');
    const orderId = c.req.param('id');
    const body = await readBody(c, VerifyOrderRequest);
    if ('res' in body) return body.res;

    const sb = requireSupabase();
    const { data: order, error: loadErr } = await sb
      .from('orders_reservations')
      .select('id, order_number, pharmacy_id, user_id')
      .eq('id', orderId)
      .maybeSingle();
    if (loadErr) return dbError(c, loadErr.message);
    if (!order) return fail(c, 404, 'NOT_FOUND', 'Order not found');
    if (!isPharmacyStaff(auth, order.pharmacy_id as string)) {
      return fail(c, 403, 'FORBIDDEN', 'This order belongs to another botica');
    }

    const { verified, reason } = body.data;
    let data: Record<string, unknown> | null;
    if (verified) {
      const { data: verifiedRow, error } = await sb
        .from('orders_reservations')
        .update({ status: 'verified', reject_reason: null })
        .eq('id', orderId)
        .eq('status', 'pending_verification') // can't re-verify a rejected/dispatched order
        .select()
        .maybeSingle();
      if (error) return dbError(c, error.message);
      data = verifiedRow;
    } else {
      // reject_order_with_restock cancels the order and returns its reserved
      // units to the shelf in one transaction (migration 0007); null means the
      // order is no longer awaiting verification.
      const { data: rejected, error } = await sb.rpc('reject_order_with_restock', {
        p_order_id: orderId,
        p_reason: reason ?? null,
      });
      if (error) return dbError(c, error.message);
      data = (rejected as Record<string, unknown> | null) ?? null;
    }
    if (!data) return fail(c, 409, 'BAD_STATE', 'Order is no longer awaiting verification');

    if (!verified) {
      const { error: chatErr } = await sb.from('chat_messages').insert({
        order_id: orderId,
        sender_id: auth.userId,
        channel: 'pharmacist_to_customer',
        message: `Reseta ${order.order_number} flagged: ${reason}. Please reply here or visit the counter for assistance.`,
      });
      if (chatErr) log.warn('reject notice not delivered', { order: orderId, reason: chatErr.message });
    }

    log.verbose(verified ? 'reseta verified' : 'reseta rejected', { order: orderId, by: auth.userId, reason });
    c.set('auditRecordId', orderId);
    return c.json({ order: data });
  })

  /**
   * POST /orders/:id/archive — pharmacy staff hide a delivered order from the
   * work list. Soft archive only: the row stays for receipts and audit.
   */
  .post('/:id/archive', requireRole('pharmacist', 'admin'), requirePharmacy, async (c) => {
    const auth = c.get('auth');
    const orderId = c.req.param('id');
    const sb = requireSupabase();
    const { data: order, error: loadErr } = await sb
      .from('orders_reservations')
      .select('id, pharmacy_id, status, archived_at')
      .eq('id', orderId)
      .maybeSingle();
    if (loadErr) return dbError(c, loadErr.message);
    if (!order) return fail(c, 404, 'NOT_FOUND', 'Order not found');
    if (!isPharmacyStaff(auth, order.pharmacy_id as string)) {
      return fail(c, 403, 'FORBIDDEN', 'This order belongs to another botica');
    }
    if (order.status !== 'delivered') {
      return fail(c, 409, 'BAD_STATE', 'Only delivered orders can be archived');
    }
    // Already archived: succeed without moving the original timestamp.
    if (order.archived_at) return c.json({ order: { id: order.id, archived_at: order.archived_at } });

    const { data, error } = await sb
      .from('orders_reservations')
      .update({ archived_at: new Date().toISOString() })
      .eq('id', orderId)
      .is('archived_at', null)
      .select('id, archived_at')
      .maybeSingle();
    if (error) return dbError(c, error.message);
    if (!data) return fail(c, 409, 'BAD_STATE', 'Order changed; refresh and retry');

    log.verbose('order archived', { order: orderId, by: auth.userId });
    c.set('auditRecordId', orderId);
    return c.json({ order: data });
  })

  /** POST /orders/:id/accept — driver claims a verified order (-> dispatched, step 1). */
  .post('/:id/accept', requireRole('driver'), async (c) => {
    const auth = c.get('auth');
    const orderId = c.req.param('id');
    const sb = requireSupabase();

    // The RPC claims the order and inserts the first driver chat message in one transaction.
    const { data, error } = await sb.rpc('accept_driver_order', {
      p_order_id: orderId,
      p_driver_id: auth.userId,
    });
    if (error) return dbError(c, error.message);
    if (!data) return fail(c, 409, 'NOT_AVAILABLE', 'Order is not available for pickup');

    log.verbose('order accepted', { order: orderId, driver: auth.userId });
    c.set('auditRecordId', orderId);
    return c.json({ order: forDriver(data as Record<string, unknown>) });
  })

  /** POST /orders/:id/withdraw — release an assigned run before pickup. */
  .post('/:id/withdraw', requireRole('driver'), async (c) => {
    const auth = c.get('auth');
    const orderId = c.req.param('id');
    const body = await readBody(c, WithdrawDriverRunRequest);
    if ('res' in body) return body.res;

    const sb = requireSupabase();
    const { data, error } = await sb.rpc('withdraw_driver_order', {
      p_order_id: orderId,
      p_driver_id: auth.userId,
      p_reason: body.data.reason,
    });
    if (error) return dbError(c, error.message);
    if (!data) {
      return fail(c, 409, 'WITHDRAW_NOT_ALLOWED', 'This run can only be withdrawn before pickup');
    }

    log.verbose('driver withdrew run', { order: orderId, driver: auth.userId });
    c.set('auditRecordId', orderId);
    return c.json({ order: forDriver(data as Record<string, unknown>) });
  })

  /** POST /orders/:id/request-confirmation — ask the owning customer to confirm in app. */
  .post('/:id/request-confirmation', requireRole('driver'), async (c) => {
    const auth = c.get('auth');
    const orderId = c.req.param('id');
    const sb = requireSupabase();
    const { data: order, error: loadErr } = await sb
      .from('orders_reservations')
      .select('id, order_number, user_id, driver_id, status, delivery_step, confirmation_requested_at, confirmed_at')
      .eq('id', orderId)
      .maybeSingle();
    if (loadErr) return dbError(c, loadErr.message);
    if (!order || order.driver_id !== auth.userId) return fail(c, 404, 'NOT_FOUND', 'Order not found');
    if (order.status !== 'dispatched' || order.delivery_step !== 3 || order.confirmed_at) {
      return fail(c, 409, 'BAD_STATE', 'Customer confirmation can only be requested for an in-transit order');
    }

    const now = Date.now();
    const requestAt = order.confirmation_requested_at ? Date.parse(order.confirmation_requested_at as string) : 0;
    const isPending = requestAt > 0 && now - requestAt < DELIVERY_CONFIRMATION_TTL_MS;
    let updatedOrder = order;
    if (!isPending) {
      const requestedAt = new Date(now).toISOString();
      let updateRequest = sb
        .from('orders_reservations')
        .update({ confirmation_requested_at: requestedAt })
        .eq('id', orderId)
        .eq('driver_id', auth.userId)
        .eq('status', 'dispatched')
        .eq('delivery_step', 3)
        .is('confirmed_at', null);
      updateRequest = order.confirmation_requested_at
        ? updateRequest.eq('confirmation_requested_at', order.confirmation_requested_at)
        : updateRequest.is('confirmation_requested_at', null);
      const { data, error } = await updateRequest.select().maybeSingle();
      if (error) return dbError(c, error.message);
      if (!data) return fail(c, 409, 'BAD_STATE', 'Order changed; refresh and retry');
      updatedOrder = data;

      const { error: chatErr } = await sb.from('chat_messages').insert({
        order_id: orderId,
        sender_id: auth.userId,
        channel: 'driver_to_customer',
        message: `Please confirm delivery for order ${order.order_number} in the Medisina app. If the app is unavailable, you can give me the delivery PIN instead.`,
      });
      if (chatErr) log.warn('delivery confirmation chat notice not delivered', { order: orderId, reason: chatErr.message });
    }

    log.verbose('customer delivery confirmation requested', { order: orderId, driver: auth.userId });
    c.set('auditRecordId', orderId);
    return c.json({ order: forDriver(updatedOrder as Record<string, unknown>) });
  })

  /** POST /orders/:id/confirm — customer confirms their active delivery in app. */
  .post('/:id/confirm', requireRole('customer'), async (c) => {
    const auth = c.get('auth');
    const orderId = c.req.param('id');
    const sb = requireSupabase();
    const { data: order, error: loadErr } = await sb
      .from('orders_reservations')
      .select('id, user_id, status, delivery_step, confirmation_requested_at, confirmed_at, confirmation_method')
      .eq('id', orderId)
      .maybeSingle();
    if (loadErr) return dbError(c, loadErr.message);
    if (!order || order.user_id !== auth.userId) return fail(c, 404, 'NOT_FOUND', 'Order not found');
    if (order.confirmation_method === 'app' && order.confirmed_at) {
      return c.json({ order: { id: order.id, status: order.status, delivery_step: order.delivery_step, confirmed_at: order.confirmed_at, confirmation_method: 'app' } });
    }
    if (!order.confirmation_requested_at) {
      return fail(c, 409, 'CONFIRMATION_NOT_REQUESTED', 'The rider has not requested delivery confirmation');
    }
    if (Date.now() - Date.parse(order.confirmation_requested_at as string) >= DELIVERY_CONFIRMATION_TTL_MS) {
      return fail(c, 409, 'CONFIRMATION_EXPIRED', 'The confirmation request expired; ask the rider to request again');
    }
    if (order.status !== 'dispatched' || order.delivery_step !== 3) {
      return fail(c, 409, 'BAD_STATE', 'This order is no longer awaiting delivery confirmation');
    }

    const confirmedAt = new Date().toISOString();
    const cutoff = new Date(Date.now() - DELIVERY_CONFIRMATION_TTL_MS).toISOString();
    const { data, error } = await sb
      .from('orders_reservations')
      .update({
        delivery_step: 4,
        status: 'delivered',
        confirmed_at: confirmedAt,
        confirmation_method: 'app',
        pin_attempts: 0,
        pin_locked_until: null,
      })
      .eq('id', orderId)
      .eq('user_id', auth.userId)
      .eq('status', 'dispatched')
      .eq('delivery_step', 3)
      .is('confirmed_at', null)
      .gte('confirmation_requested_at', cutoff)
      .select('id, status, delivery_step, confirmed_at, confirmation_method')
      .maybeSingle();
    if (error) return dbError(c, error.message);
    if (!data) return fail(c, 409, 'BAD_STATE', 'Order changed; refresh and retry');

    log.verbose('customer confirmed delivery in app', { order: orderId, customer: auth.userId });
    c.set('auditRecordId', orderId);
    return c.json({ order: data });
  })

  /**
   * POST /orders/:id/decline — driver passes on a queue ticket. The order
   * returns to every other rider, and the customer and pharmacy get a chat notice.
   */
  .post('/:id/decline', requireRole('driver'), async (c) => {
    const auth = c.get('auth');
    const orderId = c.req.param('id');
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('decline_driver_order_with_notice', {
      p_order_id: orderId,
      p_driver_id: auth.userId,
    });
    if (error) return dbError(c, error.message);
    const result = data as { status: string; order?: { id: string } } | null;
    if (result?.status === 'not_found') return fail(c, 404, 'NOT_FOUND', 'Order not found');
    if (result?.status === 'bad_state') {
      return fail(c, 409, 'BAD_STATE', 'Order is no longer in the open queue');
    }
    if (result?.status !== 'ok' && result?.status !== 'already_declined') {
      return dbError(c, 'Unexpected decline_driver_order_with_notice status');
    }

    log.verbose('queue ticket declined', { order: orderId, driver: auth.userId });
    c.set('auditRecordId', orderId);
    return c.json({ order: result.order ?? { id: orderId } });
  })

  /**
   * POST /orders/:id/step — assigned driver advances delivery one step at a time.
   * Step 4 (delivered) needs the customer's PIN; 5 wrong PINs lock the order for 30 s.
   */
  .post('/:id/step', requireRole('driver'), async (c) => {
    const auth = c.get('auth');
    const orderId = c.req.param('id');
    const body = await readBody(c, AdvanceDeliveryRequest);
    if ('res' in body) return body.res;

    const sb = requireSupabase();
    const { data: order, error: loadErr } = await sb
      .from('orders_reservations')
      .select('id, driver_id, status, delivery_step, pickup_pin, pin_attempts, pin_locked_until')
      .eq('id', orderId)
      .maybeSingle();
    if (loadErr) return dbError(c, loadErr.message);
    if (!order || order.driver_id !== auth.userId) return fail(c, 404, 'NOT_FOUND', 'Order not found');
    if (order.status !== 'dispatched') return fail(c, 409, 'BAD_STATE', 'Order is not out for delivery');
    if (body.data.step !== (order.delivery_step as number) + 1) {
      return fail(c, 409, 'BAD_TRANSITION', `Order is at step ${order.delivery_step}; steps go one at a time`);
    }

    if (body.data.step === PIN_STEP) {
      const lockedUntil = order.pin_locked_until ? Date.parse(order.pin_locked_until as string) : 0;
      if (lockedUntil > Date.now()) {
        const secs = Math.ceil((lockedUntil - Date.now()) / 1000);
        log.warn('pickup PIN attempt while locked', { order: orderId, driver: auth.userId, secs });
        return fail(c, 429, 'PIN_LOCKED', `Too many wrong PINs. Try again in ${secs}s`);
      }
      if (!body.data.pin) return fail(c, 400, 'VALIDATION', 'PIN is required for this step');

      if (body.data.pin !== String(order.pickup_pin).trim()) {
        const attempts = (order.pin_attempts as number) + 1;
        const locked = attempts >= MAX_PIN_ATTEMPTS;
        await sb
          .from('orders_reservations')
          .update({
            pin_attempts: locked ? 0 : attempts,
            pin_locked_until: locked ? new Date(Date.now() + PIN_LOCK_MS).toISOString() : null,
          })
          .eq('id', orderId);
        log.warn('bad pickup PIN', { order: orderId, driver: auth.userId, attempts, locked }); // never log the PIN itself
        c.set('auditRecordId', orderId); // failed PIN attempts are auditable too
        return fail(c, 403, 'BAD_PIN', locked ? 'Wrong PIN. Order locked for 30s' : 'Wrong PIN');
      }
    }

    const { data, error } = await sb
      .from('orders_reservations')
      .update({
        delivery_step: body.data.step,
        status: body.data.step === 4 ? 'delivered' : 'dispatched',
        ...(body.data.step === 4
          ? { confirmed_at: new Date().toISOString(), confirmation_method: 'pin' }
          : {}),
        pin_attempts: 0,
        pin_locked_until: null,
      })
      .eq('id', orderId)
      .eq('status', 'dispatched')
      .eq('delivery_step', order.delivery_step) // guards double-submit
      .is('confirmed_at', null) // PIN and app confirmation race for the same completion
      .select()
      .maybeSingle();
    if (error) return dbError(c, error.message);
    if (!data) return fail(c, 409, 'BAD_TRANSITION', 'Order changed; refresh and retry');

    log.verbose('delivery step advanced', { order: orderId, step: body.data.step, driver: auth.userId });
    c.set('auditRecordId', orderId);
    return c.json({ order: forDriver(data) });
  });
