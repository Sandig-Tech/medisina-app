import { Hono } from 'hono';
import { UpdateProfileRequest } from '@medisina/shared';
import { requireAuth } from '../middleware/auth';
import { requireSupabase } from '../lib/supabase';
import { dbError, fail, readBody } from '../lib/http';

const PROFILE_COLUMNS = 'id, name, email, role, requested_role, phone, address, caregiver_name, pharmacies(id, name, is_verified)';

/**
 * GET /me — who the signed-in user is, per the server. The web app uses this
 * (not anything in the JWT or the browser) to decide which workspace to open,
 * so the role shown always matches what the API will enforce.
 * PATCH /me — the customer profile panel's editable fields.
 */
export const meRouter = new Hono()
  .use('*', requireAuth)

  .get('/', async (c) => {
    const { userId } = c.get('auth');
    const sb = requireSupabase();

    const { data, error } = await sb
      .from('users')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle();
    if (error) return dbError(c, error.message);

    // requireAuth silently treats a missing row as a customer; here we say so instead.
    if (!data) {
      return fail(c, 404, 'NO_PROFILE', 'Signed in, but no profile exists for this account (see 0002_auth_link.sql)');
    }

    const { pharmacies, ...user } = data;
    return c.json({ user: { ...user, pharmacy: pharmacies ?? null } });
  })

  .patch('/', async (c) => {
    const { userId } = c.get('auth');
    const body = await readBody(c, UpdateProfileRequest);
    if ('res' in body) return body.res;

    const sb = requireSupabase();
    const { data, error } = await sb
      .from('users')
      .update(body.data)
      .eq('id', userId)
      .select(PROFILE_COLUMNS)
      .maybeSingle();
    if (error) return dbError(c, error.message);
    if (!data) return fail(c, 404, 'NO_PROFILE', 'Signed in, but no profile exists for this account');

    const { pharmacies, ...user } = data;
    c.set('auditRecordId', userId);
    return c.json({ user: { ...user, pharmacy: pharmacies ?? null } });
  });
