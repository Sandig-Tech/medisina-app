import assert from 'node:assert/strict';
import { test } from 'node:test';

const customerId = '10000000-0000-4000-8000-000000000001';
const driverId = '10000000-0000-4000-8000-000000000003';
const pharmacistId = '10000000-0000-4000-8000-000000000002';
const pharmacyId = '20000000-0000-4000-8000-000000000001';
const orderId = '50000000-0000-4000-8000-000000000009';

const orderRow = {
  id: orderId,
  user_id: customerId,
  pharmacy_id: pharmacyId,
  driver_id: driverId,
};

test('the rider thread stays out of the pharmacy: pharmacist access to driver_to_customer is 403', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousFetch = globalThis.fetch;
  process.env.SUPABASE_URL = 'https://medisina-messages-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  let actorId = pharmacistId;
  globalThis.fetch = async (input) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(rawUrl);
    if (url.pathname.endsWith('/auth/v1/user')) return Response.json({ id: actorId });
    if (url.pathname.endsWith('/rest/v1/users')) {
      return Response.json(
        actorId === pharmacistId
          ? { role: 'pharmacist', pharmacy_id: pharmacyId, pharmacies: { is_verified: true } }
          : { role: 'customer', pharmacy_id: null, pharmacies: null }
      );
    }
    if (url.pathname.endsWith('/rest/v1/orders_reservations')) return Response.json(orderRow);
    if (url.pathname.endsWith('/rest/v1/chat_messages')) return Response.json([]);
    return Response.json({ message: `Unexpected test request: ${url.pathname}` }, { status: 500 });
  };

  try {
    const { default: app } = await import('../index');
    const target = `/api/messages?order_id=${orderId}&channel=driver_to_customer`;

    // Pharmacy staff may not read the rider-customer thread.
    const pharmacistRead = await app.request(target, {
      headers: { Authorization: 'Bearer pharmacist-token' },
    });
    assert.equal(pharmacistRead.status, 403);
    assert.equal((await pharmacistRead.json() as { code: string }).code, 'FORBIDDEN');

    // The customer still reads their own rider thread.
    actorId = customerId;
    const customerRead = await app.request(target, {
      headers: { Authorization: 'Bearer customer-token' },
    });
    assert.equal(customerRead.status, 200);
    const body = await customerRead.json() as { messages: unknown[] };
    assert.deepEqual(body.messages, []);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});
