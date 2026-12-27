import { Hono } from 'hono';
import { CreateReminderRequest, ReminderActionRequest } from '@medisina/shared';
import { requireAuth, requireRole } from '../middleware/auth';
import { requireSupabase } from '../lib/supabase';
import { dbError, fail, readBody } from '../lib/http';

/**
 * Pill reminders (medication_schedules). Scheduling/firing offline (B14) is a
 * client + service-worker concern; this is the persisted state.
 */
export const reminderRouter = new Hono()
  .use('*', requireAuth)

  /** GET /reminders — the caller's own active reminders. */
  .get('/', async (c) => {
    const auth = c.get('auth');
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('medication_schedules')
      .select('*')
      .eq('user_id', auth.userId)
      .eq('is_active', true)
      .order('start_time', { ascending: true });
    if (error) return dbError(c, error.message);
    return c.json({ reminders: data ?? [] });
  })

  /**
   * POST /reminders — customer creates their own; a pharmacist attaches one
   * to a patient (P3) and is recorded in `verified_by`.
   */
  .post('/', requireRole('customer', 'pharmacist'), async (c) => {
    const auth = c.get('auth');
    const body = await readBody(c, CreateReminderRequest);
    if ('res' in body) return body.res;

    const sb = requireSupabase();
    let userId = auth.userId;
    let verifiedBy: string | null = null;

    if (auth.role === 'pharmacist') {
      if (!auth.pharmacyId) return fail(c, 403, 'NO_PHARMACY', 'No verified pharmacy linked to this account');
      if (!body.data.user_id) return fail(c, 400, 'VALIDATION', 'user_id is required when a pharmacist attaches a reminder');
      userId = body.data.user_id;

      // RA 10173: only patients this botica actually serves.
      const { count, error: relErr } = await sb
        .from('orders_reservations')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('pharmacy_id', auth.pharmacyId);
      if (relErr) return dbError(c, relErr.message);
      if (!count) return fail(c, 403, 'FORBIDDEN', 'This patient has no orders with your botica');

      const { data: pharmacy } = await sb.from('pharmacies').select('name').eq('id', auth.pharmacyId).single();
      verifiedBy = (pharmacy?.name as string | undefined) ?? 'Pharmacist';
    }

    const { data, error } = await sb
      .from('medication_schedules')
      .insert({
        user_id: userId,
        medicine_name: body.data.medicine_name,
        dosage: body.data.dosage,
        interval_hours: body.data.interval_hours,
        start_time: body.data.start_time ?? new Date().toISOString(),
        end_date: body.data.end_date ?? null,
        verified_by: verifiedBy,
        status: 'pending',
      })
      .select()
      .single();
    if (error) return dbError(c, error.message);
    c.set('auditRecordId', data.id as string);
    return c.json({ reminder: data }, 201);
  })

  /** POST /reminders/:id/toggle — Taken / Snooze (default 10 min). Owner only. */
  .post('/:id/toggle', requireRole('customer'), async (c) => {
    const auth = c.get('auth');
    const id = c.req.param('id');
    const body = await readBody(c, ReminderActionRequest);
    if ('res' in body) return body.res;

    const patch =
      body.data.action === 'taken'
        ? { status: 'taken', snoozed_until: null, taken_at: new Date().toISOString() }
        : {
            status: 'snoozed',
            snoozed_until: new Date(Date.now() + (body.data.snooze_minutes ?? 10) * 60_000).toISOString(),
            taken_at: null,
          };

    const sb = requireSupabase();
    const { data, error } = await sb
      .from('medication_schedules')
      .update(patch)
      .eq('id', id)
      .eq('user_id', auth.userId) // someone else's id looks identical to "not found"
      .select()
      .maybeSingle();
    if (error) return dbError(c, error.message);
    if (!data) return fail(c, 404, 'NOT_FOUND', 'Reminder not found');
    c.set('auditRecordId', id);
    return c.json({ reminder: data });
  });
