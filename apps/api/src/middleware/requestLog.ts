import { randomUUID } from 'node:crypto';
import { createMiddleware } from 'hono/factory';
import { log, redact, redactJson, requestContext, type LogLevel } from '../lib/logger';

type ErrorBody = { code?: string; error?: string };
const PRIVATE_QUERY_KEYS = new Set(['q', 'search', 'medicine', 'path']);

async function readErrorBody(res: Response): Promise<ErrorBody | null> {
  try {
    return (await res.clone().json()) as ErrorBody;
  } catch {
    return null;
  }
}

function safeQuery(url: URL): string | undefined {
  const query = new URLSearchParams();
  url.searchParams.forEach((value, key) => {
    query.append(key, PRIVATE_QUERY_KEYS.has(key) ? '[redacted]' : value);
  });
  const value = query.toString();
  return value ? `?${value}` : undefined;
}

/**
 * First middleware in the chain. Gives every request an id (echoed in the
 * `x-request-id` response header and on every log line it causes) and logs
 * one summary line when it finishes. See lib/logger.ts for what each level adds.
 */
export const requestLog = createMiddleware(async (c, next) => {
  const incoming = c.req.header('x-request-id');
  const reqId = incoming && /^[\w-]{1,64}$/.test(incoming) ? incoming : randomUUID().slice(0, 8);
  c.header('x-request-id', reqId);

  return requestContext.run({ reqId }, async () => {
    const started = performance.now();
    const method = c.req.method;
    const url = new URL(c.req.url);

    if (log.enabled('verbose')) {
      log.verbose(`→ ${method} ${url.pathname}`, { query: safeQuery(url), origin: c.req.header('origin') });
    }
    if (log.enabled('debug')) {
      log.debug('request headers', { headers: Object.fromEntries(c.req.raw.headers) });
      if (method !== 'GET' && method !== 'HEAD') {
        const text = await c.req.raw.clone().text().catch(() => '');
        if (text) log.debug('request body', { body: redactJson(text) });
      }
    }

    await next();

    const ms = Math.round(performance.now() - started);
    const status = c.res.status;
    const auth = c.get('auth') as { userId: string; role: string } | undefined;
    const failure = status >= 400 ? await readErrorBody(c.res) : null;

    // Uptime pings to /health would drown the log at info.
    const base: LogLevel = url.pathname === '/api/health' ? 'verbose' : 'info';
    log[status >= 500 ? 'error' : base](`${method} ${url.pathname} ${status} ${ms}ms`, {
      user: auth?.userId,
      role: auth?.role,
      code: failure?.code,
      reason: log.enabled('verbose') ? failure?.error : undefined,
    });

    if (log.enabled('debug')) {
      const text = await c.res.clone().text().catch(() => '');
      if (text) log.debug('response body', { body: redactJson(text) });
    }
  });
});
