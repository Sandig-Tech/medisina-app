import { Hono } from 'hono';
import { PingRequest, PingStatus, RespondPingRequest } from '@medisina/shared';
import { requireAuth, requirePharmacy, requireRole } from '../middleware/auth';
import { requireSupabase } from '../lib/supabase';
import { dbError, fail, readBody } from '../lib/http';
import { isPharmacyStaff } from '../lib/access';
import { log } from '../lib/logger';

/**
 * Stock pings — a patient asks a botica to confirm live stock (<5 min SLA);
 * the pharmacist answers Confirm / Pass.
 */
export const pingRouter = new Hono()
  .use('*', requireAuth)

  /** POST /pings — patient pings a botica about one inventory row. */
  .post('/', requireRole('customer'), async (c) => {
    const auth = c.get('auth');
    const body = await readBody(c, PingRequest);
    if ('res' in body) return body.res;

    const sb = requireSupabase();

    // One open ping per patient per item — stops tap-spam flooding the botica.
    const { data: open, error: openErr } = await sb
      .from('stock_pings')
      .select('id')
      .eq('inventory_id', body.data.inventory_id)
      .eq('user_id', auth.userId)
      .eq('status', 'pending')
      .limit(1)
      .maybeSingle();
    if (openErr) return dbError(c, openErr.message);
    if (open) return fail(c, 409, 'PING_PENDING', 'You already have a pending ping for this item');

    const { data, error } = await sb
      .from('stock_pings')
      .insert({ inventory_id: body.data.inventory_id, user_id: auth.userId, status: 'pending' })
      .select()
      .single();
    if (error) return dbError(c, error.message); // FK failure = unknown inventory_id
    c.set('auditRecordId', data.id as string);
    return c.json({ ping: data }, 201);
  })

  /**
   * GET /pings?status=pending — pharmacist: pings for their botica.
   * Customer: their own pings. Newest first.
   */
  .get('/', async (c) => {
    const auth = c.get('auth');
    const sb = requireSupabase();
    const status = PingStatus.safeParse(c.req.query('status'));

    let query = sb
      .from('stock_pings')
      .select(
        '*, users(name, address), store_inventory!inner(pharmacy_id, stock_count, unit_price, medicines(generic_name, brand_name, dosage_strength, form))'
      )
      .order('created_at', { ascending: false });
    if (status.success) query = query.eq('status', status.data);

    if (auth.role === 'customer') {
      query = query.eq('user_id', auth.userId);
    } else if (auth.role === 'pharmacist') {
      if (!auth.pharmacyId) return fail(c, 403, 'NO_PHARMACY', 'No verified pharmacy linked to this account');
      query = query.eq('store_inventory.pharmacy_id', auth.pharmacyId);
    } else if (auth.role !== 'admin') {
      return fail(c, 403, 'FORBIDDEN', 'Forbidden');
    }

    const { data, error } = await query;
    if (error) return dbError(c, error.message);
    return c.json({ pings: data ?? [] });
  })

  /** POST /pings/:id/respond — pharmacist confirms or passes. Sets answered_at. */
  .post('/:id/respond', requireRole('pharmacist', 'admin'), requirePharmacy, async (c) => {
    const auth = c.get('auth');
    const id = c.req.param('id');
    const body = await readBody(c, RespondPingRequest);
    if ('res' in body) return body.res;

    const sb = requireSupabase();
    const { data: ping, error: loadErr } = await sb
      .from('stock_pings')
      .select('id, inventory_id, status, store_inventory(pharmacy_id)')
      .eq('id', id)
      .maybeSingle();
    if (loadErr) return dbError(c, loadErr.message);
    if (!ping) return fail(c, 404, 'NOT_FOUND', 'Ping not found');

    const inv = ping.store_inventory as unknown as { pharmacy_id: string } | null;
    if (!inv || !isPharmacyStaff(auth, inv.pharmacy_id)) {
      return fail(c, 403, 'FORBIDDEN', 'This ping belongs to another botica');
    }

    // Conditional update: two staff answering at once -> the second gets 409.
    const now = new Date().toISOString();
    const { data, error } = await sb
      .from('stock_pings')
      .update({ status: body.data.status, answered_at: now })
      .eq('id', id)
      .eq('status', 'pending')
      .select()
      .maybeSingle();
    if (error) return dbError(c, error.message);
    if (!data) return fail(c, 409, 'ALREADY_ANSWERED', 'This ping was already answered');

    // Confirming re-stamps freshness ("Confirmed just now").
    if (body.data.status === 'confirmed') {
      const { error: freshErr } = await sb
        .from('store_inventory')
        .update({ confirmed_at: now })
        .eq('id', ping.inventory_id);
      if (freshErr) log.warn('ping confirmed but freshness update failed', { ping: id, reason: freshErr.message });
    }

    log.verbose('ping answered', { ping: id, status: body.data.status, by: auth.userId });
    c.set('auditRecordId', id);
    return c.json({ ping: data });
  });
