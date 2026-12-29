import assert from 'node:assert/strict';
import { test } from 'node:test';

const staffId = '10000000-0000-4000-8000-000000000002';
const pharmacyId = '20000000-0000-4000-8000-000000000001';
const orderId = '50000000-0000-4000-8000-000000000012';
const archivedAt = '2026-12-30T00:00:00.000Z';

test('archive is limited to delivered orders of the same botica', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousFetch = globalThis.fetch;
  process.env.SUPABASE_URL = 'https://medisina-archive-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  let order = { id: orderId, pharmacy_id: pharmacyId, status: 'delivered', archived_at: null };
  let updates = 0;
  globalThis.fetch = async (input, init) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(rawUrl);
    if (url.pathname.endsWith('/auth/v1/user')) return Response.json({ id: staffId });
    if (url.pathname.endsWith('/rest/v1/users')) {
      return Response.json({ role: 'pharmacist', pharmacy_id: pharmacyId, pharmacies: { is_verified: true } });
    }
    if (url.pathname.endsWith('/rest/v1/orders_reservations')) {
      if (init?.method !== 'PATCH') return Response.json(order);
      updates += 1;
      return Response.json({ id: orderId, archived_at: archivedAt });
    }
    if (url.pathname.endsWith('/rest/v1/audit_logs')) return new Response(null, { status: 201 });
    return Response.json({ message: `Unexpected test request: ${url.pathname}` }, { status: 500 });
  };

  try {
    const { default: app } = await import('../index');
    const archive = () =>
      app.request(`/api/orders/${orderId}/archive`, {
        method: 'POST',
        headers: { Authorization: 'Bearer staff-token' },
      });

    const ok = await archive();
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), { order: { id: orderId, archived_at: archivedAt } });
    assert.equal(updates, 1);

    order = { ...order, status: 'dispatched' };
    assert.equal((await archive()).status, 409);

    order = { ...order, status: 'delivered', pharmacy_id: '20000000-0000-4000-8000-000000000099' };
    assert.equal((await archive()).status, 403);
    assert.equal(updates, 1);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});
