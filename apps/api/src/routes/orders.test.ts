import assert from 'node:assert/strict';
import { test } from 'node:test';

const driverId = '10000000-0000-4000-8000-000000000003';
const customerId = '10000000-0000-4000-8000-000000000001';
const orderId = '50000000-0000-4000-8000-000000000001';

const orderRow = {
  id: orderId,
  order_number: '#MDS-TEST-001',
  user_id: customerId,
  pharmacy_id: '20000000-0000-4000-8000-000000000001',
  driver_id: driverId,
  status: 'dispatched',
  delivery_step: 1,
  pickup_pin: '7315',
  pin_attempts: 0,
  pin_locked_until: null,
  declined_driver_ids: [],
};

test('driver accept and pre-pickup withdrawal use atomic RPCs and hide customer PIN data', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousFetch = globalThis.fetch;
  process.env.SUPABASE_URL = 'https://medisina-orders-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  const rpcCalls: Array<{ name: string; body: Record<string, unknown> }> = [];
  const chatInserts: Array<Record<string, unknown>> = [];
  let role: 'driver' | 'customer' = 'driver';
  globalThis.fetch = async (input, init) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(rawUrl);
    if (url.pathname.endsWith('/auth/v1/user')) {
      return Response.json({ id: role === 'driver' ? driverId : customerId });
    }
    if (url.pathname.endsWith('/rest/v1/users')) {
      return Response.json({ role, pharmacy_id: null, pharmacies: null });
    }
    if (url.pathname.endsWith('/rest/v1/rpc/accept_driver_order')) {
      rpcCalls.push({ name: 'accept_driver_order', body: JSON.parse(String(init?.body)) });
      return Response.json(orderRow);
    }
    if (url.pathname.endsWith('/rest/v1/rpc/withdraw_driver_order')) {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      rpcCalls.push({ name: 'withdraw_driver_order', body });
      return Response.json(body.p_order_id === 'cannot-withdraw' ? null : { ...orderRow, status: 'verified', driver_id: null });
    }
    if (url.pathname.endsWith('/rest/v1/chat_messages')) {
      chatInserts.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return new Response(null, { status: 201 });
    }
    if (url.pathname.endsWith('/rest/v1/audit_logs')) {
      return new Response(null, { status: 201 });
    }
    return Response.json({ message: `Unexpected test request: ${url.pathname}` }, { status: 500 });
  };

  try {
    const { default: app } = await import('../index');

    const acceptResponse = await app.request(`/api/orders/${orderId}/accept`, {
      method: 'POST',
      headers: { Authorization: 'Bearer driver-token' },
    });
    assert.equal(acceptResponse.status, 200);
    assert.equal(acceptResponse.headers.get('Cache-Control'), 'private, no-store');
    const accepted = await acceptResponse.json() as { order: Record<string, unknown> };
    assert.equal(accepted.order.status, 'dispatched');
    assert.equal('pickup_pin' in accepted.order, false);
    assert.deepEqual(rpcCalls[0], {
      name: 'accept_driver_order',
      body: { p_order_id: orderId, p_driver_id: driverId },
    });

    const withdrawResponse = await app.request(`/api/orders/${orderId}/withdraw`, {
      method: 'POST',
      headers: { Authorization: 'Bearer driver-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Vehicle issue' }),
    });
    assert.equal(withdrawResponse.status, 200);
    assert.deepEqual(rpcCalls[1], {
      name: 'withdraw_driver_order',
      body: { p_order_id: orderId, p_driver_id: driverId, p_reason: 'Vehicle issue' },
    });
    assert.equal(chatInserts.length, 1);
    assert.equal(chatInserts[0]?.channel, 'pharmacist_to_customer');
    assert.equal(chatInserts[0]?.order_id, orderId);
    assert.match(String(chatInserts[0]?.message), /withdrew from order #MDS-TEST-001/i);

    const blockedResponse = await app.request('/api/orders/cannot-withdraw/withdraw', {
      method: 'POST',
      headers: { Authorization: 'Bearer driver-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Other: cannot continue' }),
    });
    assert.equal(blockedResponse.status, 409);
    assert.equal((await blockedResponse.json() as { code: string }).code, 'WITHDRAW_NOT_ALLOWED');

    role = 'customer';
    const wrongRoleResponse = await app.request(`/api/orders/${orderId}/withdraw`, {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Vehicle issue' }),
    });
    assert.equal(wrongRoleResponse.status, 403);
    assert.equal(rpcCalls.length, 3);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});

test('rx-required orders are rejected at the API without a prescription photo', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousFetch = globalThis.fetch;
  process.env.SUPABASE_URL = 'https://medisina-orders-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  let rxRequired = true;
  let rpcCalled = false;
  globalThis.fetch = async (input, init) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(rawUrl);
    if (url.pathname.endsWith('/auth/v1/user')) {
      return Response.json({ id: customerId });
    }
    if (url.pathname.endsWith('/rest/v1/users')) {
      return Response.json({ role: 'customer', pharmacy_id: null, pharmacies: null });
    }
    if (url.pathname.endsWith('/rest/v1/store_inventory')) {
      return Response.json([{ medicines: { is_rx_required: rxRequired } }]);
    }
    if (url.pathname.endsWith('/rest/v1/rpc/create_order_with_stock')) {
      rpcCalled = true;
      return Response.json({ status: 'ok', order: { id: orderId, order_number: '#MDS-TEST-002', total_price: 120 } });
    }
    if (url.pathname.endsWith('/rest/v1/audit_logs')) {
      return new Response(null, { status: 201 });
    }
    return Response.json({ message: `Unexpected test request: ${url.pathname}` }, { status: 500 });
  };

  const body = JSON.stringify({
    inventory_id: '30000000-0000-4000-8000-000000000001',
    pharmacy_id: '20000000-0000-4000-8000-000000000001',
    quantity: 10,
    senior_discount: false,
    patient_name: 'Maria Santos',
    contact_phone: '09171234567',
    dropoff_address: '12 Mabini St',
  });

  try {
    const { default: app } = await import('../index');

    const blocked = await app.request('/api/orders', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token', 'Content-Type': 'application/json' },
      body,
    });
    assert.equal(blocked.status, 422);
    assert.equal((await blocked.json() as { code: string }).code, 'RX_IMAGE_REQUIRED');
    assert.equal(rpcCalled, false);

    const allowed = await app.request('/api/orders', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...JSON.parse(body), rx_image_url: 'reseta/abc.jpg' }),
    });
    assert.equal(allowed.status, 201);
    assert.equal(rpcCalled, true);

    rxRequired = false;
    const otc = await app.request('/api/orders', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token', 'Content-Type': 'application/json' },
      body,
    });
    assert.equal(otc.status, 201);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});
