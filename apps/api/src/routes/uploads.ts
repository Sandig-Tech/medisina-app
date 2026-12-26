import { Hono } from 'hono';
import { requireAuth } from '../middleware/auth';
import { requireSupabase } from '../lib/supabase';
import { dbError, fail } from '../lib/http';
import { isPharmacyStaff } from '../lib/access';
import { log } from '../lib/logger';

/**
 * Image uploads (reseta photos, shelf photos). Everything is written to the
 * private `medisina-uploads` bucket by the service role and read back as a
 * short-lived signed URL, so prescription images are never public — see
 * GET /uploads for the access rules (RA 10173).
 */
const BUCKET = 'medisina-uploads';
const KINDS = new Set(['reseta', 'stock-photos']);
const MAX_BYTES = 5 * 1024 * 1024;
const URL_TTL_SECONDS = 3600;

/** Content sniffed from the file, not the client-supplied filename. */
function extForMime(type: string): string | null {
  switch (type) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/heic':
      return 'heic';
    default:
      return null;
  }
}

export const uploadRouter = new Hono()
  .use('*', requireAuth)

  /**
   * POST /uploads — multipart form: `file` plus `kind` (reseta | stock-photos).
   * Reseta uploads are keyed to the caller's own id; stock photos to their
   * botica. Returns the storage path to store on the order/inventory row.
   */
  .post('/', async (c) => {
    const auth = c.get('auth');
    const form = await c.req.formData().catch(() => null);
    const file = form?.get('file');
    const kind = String(form?.get('kind') ?? '');

    if (!(file instanceof File)) return fail(c, 400, 'VALIDATION', 'A file field is required');
    if (!KINDS.has(kind)) return fail(c, 400, 'VALIDATION', 'kind must be reseta or stock-photos');
    if (kind === 'stock-photos' && auth.role !== 'pharmacist' && auth.role !== 'admin') {
      return fail(c, 403, 'FORBIDDEN', 'Only pharmacists publish shelf photos');
    }
    if (file.size > MAX_BYTES) return fail(c, 413, 'TOO_LARGE', 'Images must be 5 MB or smaller');
    const ext = extForMime(file.type);
    if (!ext) return fail(c, 415, 'UNSUPPORTED_TYPE', 'Only JPEG, PNG, WebP or HEIC images are accepted');

    // Stock photos belong to the pharmacist's own botica; reseta photos to the patient.
    const owner = kind === 'reseta' ? auth.userId : auth.pharmacyId ?? auth.userId;
    const path = `${kind}/${owner}/${crypto.randomUUID()}.${ext}`;

    const sb = requireSupabase();
    const buffer = new Uint8Array(await file.arrayBuffer());
    const { error } = await sb.storage.from(BUCKET).upload(path, buffer, { contentType: file.type, upsert: false });
    if (error) return dbError(c, error.message);

    log.verbose('image uploaded', { path, kind, user: auth.userId, bytes: file.size });
    c.set('auditRecordId', path);
    return c.json({ path }, 201);
  })

  /**
   * GET /uploads?path= — signed URL (1 h) for a stored image.
   * stock-photos: any signed-in user (product photos are catalog data).
   * reseta: the patient who uploaded it, staff of the ordering botica, or the
   * assigned rider; once attached to an order. Before attachment only the
   * uploader can resolve it.
   */
  .get('/', async (c) => {
    const auth = c.get('auth');
    const path = c.req.query('path') ?? '';
    const [kind] = path.split('/');
    if (!KINDS.has(kind ?? '')) return fail(c, 400, 'VALIDATION', 'Unknown image path');

    const sb = requireSupabase();

    if (kind === 'reseta') {
      const { data: order, error } = await sb
        .from('orders_reservations')
        .select('id, user_id, pharmacy_id, driver_id')
        .eq('rx_image_url', path)
        .maybeSingle();
      if (error) return dbError(c, error.message);
      const uploaderId = path.split('/')[1];
      const allowed =
        auth.userId === uploaderId || // pre-attachment preview by the patient
        auth.role === 'admin' ||
        (order !== null &&
          (order.user_id === auth.userId ||
            (auth.role === 'pharmacist' && isPharmacyStaff(auth, order.pharmacy_id)) ||
            (auth.role === 'driver' && order.driver_id === auth.userId)));
      if (!allowed) return fail(c, 403, 'FORBIDDEN', 'Forbidden');
    }

    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, URL_TTL_SECONDS);
    if (error || !data) return dbError(c, error?.message ?? 'Could not sign image URL');
    return c.json({ url: data.signedUrl, expires_in: URL_TTL_SECONDS });
  });
