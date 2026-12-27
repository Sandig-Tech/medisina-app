import { Hono } from 'hono';
import { UpdatePharmacyRequest } from '@medisina/shared';
import { requireAuth, requirePharmacy, requireRole } from '../middleware/auth';
import { requireSupabase } from '../lib/supabase';
import { dbError, readBody } from '../lib/http';

const PROFILE_COLUMNS =
  'id, name, address, lat, lng, fda_lto_number, pharmacist_prc_id, is_verified, sms_fallback_active';

/** The signed-in pharmacist's own botica (profile + SMS fallback toggle). */
export const pharmacyRouter = new Hono()
  .use('*', requireAuth)

  /** GET /pharmacies/me */
  .get('/me', requireRole('pharmacist'), requirePharmacy, async (c) => {
    const { pharmacyId } = c.get('auth');
    const sb = requireSupabase();
    const { data, error } = await sb.from('pharmacies').select(PROFILE_COLUMNS).eq('id', pharmacyId!).single();
    if (error) return dbError(c, error.message);
    return c.json({ pharmacy: data });
  })

  /** PATCH /pharmacies/me — toggle low-signal SMS fallback. */
  .patch('/me', requireRole('pharmacist'), requirePharmacy, async (c) => {
    const { pharmacyId } = c.get('auth');
    const body = await readBody(c, UpdatePharmacyRequest);
    if ('res' in body) return body.res;

    const sb = requireSupabase();
    const { data, error } = await sb
      .from('pharmacies')
      .update({ sms_fallback_active: body.data.sms_fallback_active })
      .eq('id', pharmacyId!)
      .select(PROFILE_COLUMNS)
      .single();
    if (error) return dbError(c, error.message);
    c.set('auditRecordId', pharmacyId!);
    return c.json({ pharmacy: data });
  });
