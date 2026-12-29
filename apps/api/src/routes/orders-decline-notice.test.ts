import assert from 'node:assert/strict';
import { test } from 'node:test';

const driverId = '10000000-0000-4000-8000-000000000003';
const orderId = '50000000-0000-4000-8000-000000000010';

test('driver decline creates one shared customer and pharmacy chat notice atomically', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousFetch = globalThis.fetch;
  process.env.SUPABASE_URL = 'https://medisina-decline-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  const calls: Array<{ functionName: string; body: Record<string, unknown> }> = [];
  globalThis.fetch = async (input, init) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(rawUrl);
    if (url.pathname.endsWith('/auth/v1/user')) return Response.json({ id: driverId });
    if (url.pathname.endsWith('/rest/v1/users')) {
      return Response.json({ role: 'driver', pharmacy_id: null, pharmacies: null });
    }
    if (url.pathname.endsWith('/rest/v1/rpc/decline_driver_order_with_notice')) {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      calls.push({ functionName: 'decline_driver_order_with_notice', body });
      return Response.json({ status: 'ok', order: { id: orderId } });
    }
    if (url.pathname.endsWith('/rest/v1/audit_logs')) return new Response(null, { status: 201 });
    return Response.json({ message: `Unexpected test request: ${url.pathname}` }, { status: 500 });
  };

  try {
    const { default: app } = await import('../index');
    const response = await app.request(`/api/orders/${orderId}/decline`, {
      method: 'POST',
      headers: { Authorization: 'Bearer driver-token' },
    });

    assert.equal(response.status, 200);
    assert.deepEqual(calls, [{
      functionName: 'decline_driver_order_with_notice',
      body: { p_order_id: orderId, p_driver_id: driverId },
    }]);
    assert.deepEqual(await response.json(), { order: { id: orderId } });
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});
