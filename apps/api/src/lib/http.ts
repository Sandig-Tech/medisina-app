import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** Uniform error body `{ error, code }` — matches `ApiError` in @medisina/shared. */
export function fail(c: Context, status: ContentfulStatusCode, code: string, error: string) {
  return c.json({ error, code }, status);
}

export const dbError = (c: Context, message: string) => fail(c, 500, 'DB_ERROR', message);

/** Parse a JSON body with a shared zod schema; returns the 400 response on failure. */
export async function readBody<T>(
  c: Context,
  schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string }[] } } }
): Promise<{ ok: true; data: T } | { ok: false; res: Response }> {
  const body = await c.req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if ('error' in parsed) {
    return { ok: false, res: fail(c, 400, 'VALIDATION', parsed.error.issues[0]?.message ?? 'Invalid body') };
  }
  return { ok: true, data: parsed.data };
}
