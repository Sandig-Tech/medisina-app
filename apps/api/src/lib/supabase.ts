import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { log, redactJson } from './logger';

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/**
 * Wraps fetch so every PostgREST/GoTrue call is visible in the logs:
 * verbose = target, status, duration; debug = + filters and request body;
 * failures (non-2xx, network) are logged at warn/error at any level.
 */
const loggedFetch: typeof fetch = async (input, init) => {
  const started = performance.now();
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const method = (init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase();
  const u = new URL(rawUrl);
  const target = u.pathname.replace('/v1/', '/'); // e.g. /rest/users, /auth/user

  if (log.enabled('debug')) {
    log.debug(`db → ${method} ${target}`, {
      query: u.search ? safeDecode(u.search) : undefined,
      body: typeof init?.body === 'string' ? redactJson(init.body, 500) : undefined,
    });
  }

  try {
    const res = await fetch(input, init);
    const ms = Math.round(performance.now() - started);
    if (res.ok) {
      log.verbose(`db ${method} ${target} ${res.status} ${ms}ms`);
    } else {
      const pg = await res.clone().json().catch(() => null);
      // A rejected/expired user token is routine (auth middleware logs it); anything else is a problem.
      const routine = target.startsWith('/auth/') && res.status < 500;
      log[routine ? 'verbose' : 'warn'](`db ${method} ${target} ${res.status} ${ms}ms`, {
        pg: pg && { code: pg.code, message: pg.message, hint: pg.hint },
      });
    }
    return res;
  } catch (err) {
    // The stack is all library internals; the cause (ECONNREFUSED, ENOTFOUND, ...) is what helps.
    const cause = (err as { cause?: { code?: string; message?: string } }).cause;
    log.error(`db ${method} ${target} network failure`, {
      reason: (err as Error).message,
      cause: cause?.code ?? cause?.message,
    });
    throw err;
  }
};

/**
 * Server-side Supabase client (service role). Used only inside the API —
 * never shipped to the browser. RLS still applies as defence-in-depth, but
 * business rules are enforced here (see docs/architecture.md).
 *
 * Throws when no project is provisioned yet so routes fail loudly with a
 * clear message rather than silently null-dereferencing. `/health` reports
 * provisioning state without calling this.
 */
const url = process.env.SUPABASE_URL ?? '';
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { global: { fetch: loggedFetch } }) : null;

/** Returns a configured client or throws (index.ts error handler answers 500 INTERNAL). */
export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see apps/api/.env.example).'
    );
  }
  return supabase;
}
