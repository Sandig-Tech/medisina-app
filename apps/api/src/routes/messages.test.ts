import assert from 'node:assert/strict';
import { test } from 'node:test';

const customerId = '10000000-0000-4000-8000-000000000001';
const pharmacistId = '10000000-0000-4000-8000-000000000002';
const driverId = '10000000-0000-4000-8000-000000000003';
const pharmacyId = '20000000-0000-4000-8000-000000000001';
const orderId = '50000000-0000-4000-8000-000000000001';

test('messages close enforces role ownership and blocks writes on closed threads', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousFetch = globalThis.fetch;
  process.env.SUPABASE_URL = 'https://medisina-messages-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  let role: 'customer' | 'pharmacist' | 'driver' = 'customer';
  let pharmacistClosedAt: string | null = null;
  let driverClosedAt: string | null = null;

  globalThis.fetch = async (input, init) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(rawUrl);

    if (url.pathname.endsWith('/auth/v1/user')) {
      const id = role === 'customer' ? customerId : role === 'pharmacist' ? pharmacistId : driverId;
      return Response.json({ id });
    }
    if (url.pathname.endsWith('/rest/v1/users')) {
      return Response.json({
        role,
        pharmacy_id: role === 'pharmacist' ? pharmacyId : null,
        pharmacies: role === 'pharmacist' ? { is_verified: true } : null,
      });
    }
    if (url.pathname.endsWith('/rest/v1/orders_reservations')) {
      if ((init?.method ?? 'GET') === 'PATCH') {
        const body = JSON.parse(String(init?.body)) as Record<string, string>;
        if (body.pharmacist_chat_closed_at) pharmacistClosedAt = body.pharmacist_chat_closed_at;
        if (body.driver_chat_closed_at) driverClosedAt = body.driver_chat_closed_at;
        return new Response(null, { status: 204 });
      }
      return Response.json({
        user_id: customerId,
        pharmacy_id: pharmacyId,
        driver_id: driverId,
        pharmacist_chat_closed_at: pharmacistClosedAt,
        driver_chat_closed_at: driverClosedAt,
      });
    }
    if (url.pathname.endsWith('/rest/v1/audit_logs')) {
      return new Response(null, { status: 201 });
    }
    return Response.json({ message: `Unexpected test request: ${url.pathname}` }, { status: 500 });
  };

  try {
    const { default: app } = await import('../index');

    // Customer cannot close a pharmacist thread.
    role = 'customer';
    const customerClose = await app.request('/api/messages/close', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: orderId, channel: 'pharmacist_to_customer' }),
    });
    assert.equal(customerClose.status, 403);

    // Pharmacist closes pharmacist_to_customer thread.
    role = 'pharmacist';
    const pharmacistClose = await app.request('/api/messages/close', {
      method: 'POST',
      headers: { Authorization: 'Bearer pharmacist-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: orderId, channel: 'pharmacist_to_customer' }),
    });
    assert.equal(pharmacistClose.status, 200);
    const closedBody = (await pharmacistClose.json()) as { closed: boolean; closed_at: string };
    assert.equal(closedBody.closed, true);
    assert.ok(closedBody.closed_at);

    // Writing to the closed thread is rejected with 409 THREAD_CLOSED.
    role = 'customer';
    const writeClosed = await app.request('/api/messages', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: orderId,
        channel: 'pharmacist_to_customer',
        message: 'Can I still send?',
      }),
    });
    assert.equal(writeClosed.status, 409);
    const errBody = (await writeClosed.json()) as { code: string };
    assert.equal(errBody.code, 'THREAD_CLOSED');

    // Driver closes driver_to_customer thread.
    role = 'driver';
    const driverClose = await app.request('/api/messages/close', {
      method: 'POST',
      headers: { Authorization: 'Bearer driver-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: orderId, channel: 'driver_to_customer' }),
    });
    assert.equal(driverClose.status, 200);
    const driverClosedBody = (await driverClose.json()) as { closed: boolean; closed_at: string };
    assert.equal(driverClosedBody.closed, true);
    assert.ok(driverClosedBody.closed_at);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});
