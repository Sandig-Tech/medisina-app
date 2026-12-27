import { Hono } from 'hono';
import { PublishStockRequest, StockSearchQuery, UpdateStockRequest } from '@medisina/shared';
import { requireAuth, requirePharmacy, requireRole } from '../middleware/auth';
import { requireSupabase } from '../lib/supabase';
import { dbError, fail, readBody } from '../lib/http';
import { isPharmacyStaff } from '../lib/access';

/**
 * Stock read + pharmacist Picture-to-Stock publish.
 * Reference route for the pattern every other route should copy:
 *   validate with shared zod schema → authorize via requireRole → act → audit.
 */
export const stockRouter = new Hono()
  .use('*', requireAuth)

  /** GET /stock?q=amlodipine — role-scoped inventory search. */
  .get('/', requireRole('customer', 'pharmacist', 'admin'), async (c) => {
    const auth = c.get('auth');
    const pharmacistPharmacyId = auth.role === 'pharmacist' ? auth.pharmacyId : null;
    const parsedQuery = StockSearchQuery.safeParse({ q: c.req.query('q') });
    if (!parsedQuery.success) {
      return fail(c, 400, 'VALIDATION', parsedQuery.error.issues[0]?.message ?? 'Invalid search');
    }
    if (auth.role === 'pharmacist' && !pharmacistPharmacyId) {
      return fail(c, 403, 'NO_PHARMACY', 'No verified pharmacy linked to this account');
    }

    const sb = requireSupabase();
    let query = sb
      .from('store_inventory')
      .select('*, pharmacies!inner(name, address, lat, lng, is_verified), medicines!inner(*)')
      .order('confirmed_at', { ascending: false });

    if (pharmacistPharmacyId) query = query.eq('pharmacy_id', pharmacistPharmacyId);
    if (auth.role === 'customer') query = query.eq('pharmacies.is_verified', true);

    const search = parsedQuery.data.q;
    if (search) {
      const escaped = search.replace(/[\\%_"]/g, '\\$&');
      const pattern = `"%${escaped}%"`;
      query = query.or(
        `generic_name.ilike.${pattern},brand_name.ilike.${pattern}`,
        { foreignTable: 'medicines' }
      );
    }

    const { data, error } = await query;
    if (error) return dbError(c, error.message);
    return c.json({ items: data ?? [] });
  })

  /** POST /stock — pharmacist publishes shelf photo → editable inventory. */
  .post('/', requireRole('pharmacist', 'admin'), requirePharmacy, async (c) => {
    const auth = c.get('auth');
    const body = await readBody(c, PublishStockRequest);
    if ('res' in body) return body.res;
    const parsed = { data: body.data };

    // A pharmacist can only publish to their own botica.
    if (!isPharmacyStaff(auth, parsed.data.pharmacy_id)) {
      return fail(c, 403, 'FORBIDDEN', 'You can only publish stock to your own botica');
    }

    const sb = requireSupabase();

    // publish_stock resolves or creates the catalog row and upserts the shelf
    // row in one transaction, with an advisory lock on the medicine name so two
    // concurrent publishes cannot create duplicate catalog rows (migration 0007).
    const { data, error } = await sb.rpc('publish_stock', {
      p_pharmacy_id: parsed.data.pharmacy_id,
      p_med_name: parsed.data.med_name,
      p_stock_count: parsed.data.stock_count,
      p_unit_price: parsed.data.unit_price,
      p_dosage: parsed.data.dosage,
      p_photo_url: parsed.data.photo_url ?? null,
      p_generic_name: parsed.data.generic_name ?? null,
      p_brand_name: parsed.data.brand_name ?? null,
      p_dosage_form: parsed.data.dosage_form ?? null,
      p_packaging_unit: body.data.packaging_unit ?? null,
      p_rx_required: body.data.rx_required ?? null,
      p_expires_at: body.data.expires_at ?? null,
      p_batch_number: body.data.batch_number ?? null,
      p_reorder_threshold: body.data.reorder_threshold ?? null,
    });
    if (error) return c.json({ error: error.message, code: 'DB_ERROR' }, 500);
    if (!data) return dbError(c, 'Stock publication returned no row');

    // The RPC returns the raw shelf row; re-select with the embeds the client shape expects.
    const { data: publishedItem, error: publishedItemErr } = await sb
      .from('store_inventory')
      .select('*, pharmacies!inner(name, address, lat, lng, is_verified), medicines!inner(*)')
      .eq('id', (data as { id: string }).id)
      .single();
    if (publishedItemErr) return dbError(c, publishedItemErr.message);

    c.set('auditRecordId', publishedItem.id as string);
    return c.json({ item: publishedItem }, 201);
  })

  /**
   * PATCH /stock/:id — pharmacist adjusts count / price / dosage. Re-stamps freshness.
   * Count changes arrive as a delta and are applied by adjust_stock_count, so a
   * stale client row cannot overwrite a concurrent adjustment (migration 0007).
   */
  .patch('/:id', requireRole('pharmacist', 'admin'), requirePharmacy, async (c) => {
    const auth = c.get('auth');
    const id = c.req.param('id');
    const body = await readBody(c, UpdateStockRequest);
    if ('res' in body) return body.res;

    const sb = requireSupabase();
    const { data: item, error: loadErr } = await sb
      .from('store_inventory')
      .select('pharmacy_id')
      .eq('id', id)
      .maybeSingle();
    if (loadErr) return dbError(c, loadErr.message);
    if (!item) return fail(c, 404, 'NOT_FOUND', 'Stock item not found');
    if (!isPharmacyStaff(auth, item.pharmacy_id as string)) {
      return fail(c, 403, 'FORBIDDEN', 'This item belongs to another botica');
    }

    const { stock_delta, ...scalarFields } = body.data;
    let updated: Record<string, unknown> | null = null;

    if (stock_delta !== undefined) {
      const { data, error } = await sb.rpc('adjust_stock_count', { p_id: id, p_delta: stock_delta });
      if (error) return dbError(c, error.message);
      updated = data as Record<string, unknown> | null;
      if (!updated) return fail(c, 404, 'NOT_FOUND', 'Stock item not found');
    }

    if (Object.keys(scalarFields).length > 0) {
      const { data, error } = await sb
        .from('store_inventory')
        .update({ ...scalarFields, confirmed_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) return dbError(c, error.message);
      updated = data;
    }

    if (!updated) return fail(c, 400, 'VALIDATION', 'Nothing to update');
    c.set('auditRecordId', id);
    return c.json({ item: updated });
  });
