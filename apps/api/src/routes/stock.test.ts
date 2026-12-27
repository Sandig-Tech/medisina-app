import assert from 'node:assert/strict';
import { test } from 'node:test';

const userIds = {
  customer: '10000000-0000-4000-8000-000000000001',
  pharmacist: '10000000-0000-4000-8000-000000000002',
  driver: '10000000-0000-4000-8000-000000000003',
} as const;
const pharmacyId = '20000000-0000-4000-8000-000000000001';
const stockRows = [
  {
    id: '30000000-0000-4000-8000-000000000001',
    pharmacy_id: pharmacyId,
    medicine_id: '40000000-0000-4000-8000-000000000001',
    stock_code: 'STK-1001',
    stock_count: 12,
    unit_price: 4.5,
    recommended_dosage: 'Use as directed',
    photo_url: null,
    packaging_unit: 'Per Tab/Cap',
    batch_number: null,
    reorder_threshold: 10,
    expires_at: null,
    confirmed_at: '2026-12-23T12:00:00.000Z',
    pharmacies: { name: 'Pharmacy One', address: 'Address One', lat: 0, lng: 0, is_verified: true },
    medicines: {
      generic_name: 'Metformin',
      brand_name: 'Glucophage',
      dosage_strength: '500mg',
      form: 'Tablet',
      is_rx_required: true,
    },
  },
  {
    id: '30000000-0000-4000-8000-000000000002',
    pharmacy_id: '20000000-0000-4000-8000-000000000002',
    medicine_id: '40000000-0000-4000-8000-000000000002',
    stock_code: 'STK-1002',
    stock_count: 8,
    unit_price: 5,
    recommended_dosage: 'Use as directed',
    photo_url: null,
    packaging_unit: 'Per Tab/Cap',
    batch_number: null,
    reorder_threshold: 10,
    expires_at: null,
    confirmed_at: '2026-12-23T12:00:00.000Z',
    pharmacies: { name: 'Pharmacy Two', address: 'Address Two', lat: 0, lng: 0, is_verified: true },
    medicines: {
      generic_name: 'Metformin',
      brand_name: 'Generic Brand',
      dosage_strength: '500mg',
      form: 'Tablet',
      is_rx_required: true,
    },
  },
];
const verifiedOrder = {
  id: '50000000-0000-4000-8000-000000000001',
  order_number: '#MDS-10001',
  user_id: userIds.customer,
  pharmacy_id: pharmacyId,
  driver_id: null,
  inventory_id: stockRows[0]!.id,
  quantity: 1,
  senior_discount: false,
  reject_reason: null,
  rx_image_url: null,
  patient_name: 'Test Patient',
  caregiver_name: null,
  contact_phone: '0000000000',
  dropoff_address: 'Test Address',
  payment_note: null,
  status: 'verified',
  delivery_step: 1,
  pickup_pin: '1234',
  total_price: 4.5,
  created_at: '2026-12-23T12:00:00.000Z',
  pharmacies: { name: 'Pharmacy One', address: 'Address One' },
  users: { name: 'Test Patient' },
  store_inventory: { unit_price: 4.5, medicines: { generic_name: 'Metformin' } },
};

test('authenticated stock search is role-scoped and verified orders reach the driver queue', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousFetch = globalThis.fetch;
  process.env.SUPABASE_URL = 'https://medisina-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  const requests: URL[] = [];
  const rpcCalls: Array<{ name: string; body: Record<string, unknown> }> = [];
  let activeUserId: string = userIds.customer;
  const profiles = new Map<string, { role: string; pharmacy_id: string | null; pharmacies: { is_verified: boolean } | null }>([
    [userIds.customer, { role: 'customer', pharmacy_id: null, pharmacies: null }],
    [userIds.pharmacist, { role: 'pharmacist', pharmacy_id: pharmacyId, pharmacies: { is_verified: true } }],
    [userIds.driver, { role: 'driver', pharmacy_id: null, pharmacies: null }],
  ]);
  const userByToken = new Map([
    ['customer-token', userIds.customer],
    ['pharmacist-token', userIds.pharmacist],
    ['driver-token', userIds.driver],
  ]);

  globalThis.fetch = async (input, init) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(rawUrl);
    requests.push(url);
    const headers = new Headers(init?.headers);
    const token = headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';

    if (url.pathname.endsWith('/auth/v1/user')) {
      const userId = userByToken.get(token);
      if (!userId) return Response.json({ message: 'Invalid token' }, { status: 401 });
      activeUserId = userId;
      return Response.json({ id: userId, email: `${userId}@test.invalid` });
    }

    if (url.pathname.endsWith('/rest/v1/users')) {
      const requestedId = url.searchParams.get('id')?.replace(/^eq\./, '') ?? activeUserId;
      const profile = profiles.get(requestedId);
      return Response.json(profile ?? null);
    }

    if (url.pathname.endsWith('/rest/v1/rpc/publish_stock')) {
      return Response.json(
        { code: '23514', message: 'Database rejected stock publication' },
        { status: 500 }
      );
    }

    if (url.pathname.endsWith('/rest/v1/rpc/adjust_stock_count')) {
      const body = JSON.parse(String(init?.body)) as { p_id: string; p_delta: number };
      rpcCalls.push({ name: 'adjust_stock_count', body });
      const row = stockRows.find((item) => item.id === body.p_id);
      if (!row) return Response.json(null);
      return Response.json({ ...row, stock_count: Math.max(0, row.stock_count + body.p_delta) });
    }

    if (url.pathname.endsWith('/rest/v1/store_inventory')) {
      const id = url.searchParams.get('id');
      if (id) {
        const row = stockRows.find((item) => item.id === id.replace(/^eq\./, ''));
        return Response.json(row ? [row] : []);
      }
      const scope = url.searchParams.get('pharmacy_id');
      const items = scope
        ? stockRows.filter((item) => item.pharmacy_id === scope.replace(/^eq\./, ''))
        : stockRows;
      return Response.json(items);
    }

    if (url.pathname.endsWith('/rest/v1/orders_reservations')) {
      return Response.json([verifiedOrder]);
    }

    if (url.pathname.endsWith('/rest/v1/audit_logs')) {
      return Response.json([]);
    }

    return Response.json({ message: `Unexpected test request: ${url.pathname}` }, { status: 500 });
  };

  try {
    const { default: app } = await import('../index');

    const customerResponse = await app.request('/api/stock?q=Glucophage', {
      headers: { Authorization: 'Bearer customer-token' },
    });
    assert.equal(customerResponse.status, 200);
    assert.ok(customerResponse.headers.get('x-request-id'));
    const customerItems = (await customerResponse.json() as { items: typeof stockRows }).items;
    assert.equal(customerItems.length, 2);
    const customerQuery = requests.find((url) => url.pathname.endsWith('/rest/v1/store_inventory'));
    assert.ok(customerQuery);
    assert.match(customerQuery.search, /brand_name|or=/);

    requests.length = 0;
    const pharmacistResponse = await app.request('/api/stock?q=Metformin', {
      headers: { Authorization: 'Bearer pharmacist-token' },
    });
    assert.equal(pharmacistResponse.status, 200);
    const pharmacistItems = (await pharmacistResponse.json() as { items: typeof stockRows }).items;
    assert.equal(pharmacistItems.length, 1);
    const pharmacistQuery = requests.find((url) => url.pathname.endsWith('/rest/v1/store_inventory'));
    assert.ok(pharmacistQuery);
    assert.equal(pharmacistQuery.searchParams.get('pharmacy_id'), `eq.${pharmacyId}`);
    assert.match(pharmacistQuery.search, /generic_name|or=/);

    requests.length = 0;
    const driverStockResponse = await app.request('/api/stock?q=Metformin', {
      headers: { Authorization: 'Bearer driver-token' },
    });
    assert.equal(driverStockResponse.status, 403);
    assert.equal(requests.some((url) => url.pathname.endsWith('/rest/v1/store_inventory')), false);

    const driverOrdersResponse = await app.request('/api/orders', {
      headers: { Authorization: 'Bearer driver-token' },
    });
    assert.equal(driverOrdersResponse.status, 200);
    const driverOrders = (await driverOrdersResponse.json() as { orders: { id: string }[] }).orders;
    assert.deepEqual(driverOrders.map((order) => order.id), [verifiedOrder.id]);
    assert.equal('pickup_pin' in driverOrders[0]!, false);

    requests.length = 0;
    const failedPublishResponse = await app.request('/api/stock', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer pharmacist-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        pharmacy_id: pharmacyId,
        med_name: 'Test medicine',
        stock_count: 5,
        unit_price: 10,
        dosage: 'Use as directed',
        attach_to_reminders: false,
      }),
    });
    assert.equal(failedPublishResponse.status, 500);
    const failedPublishBody = await failedPublishResponse.json() as { error: string; code: string };
    assert.equal(failedPublishBody.code, 'DB_ERROR');
    assert.match(failedPublishBody.error, /Database rejected stock publication/);
    assert.equal('item' in failedPublishBody, false);
    assert.ok(
      requests.some((url) => url.pathname.endsWith('/rest/v1/rpc/publish_stock')),
      'the failed publish should reach the atomic publish RPC'
    );

    // Quantity steppers send a delta; the server applies it to the stored row.
    requests.length = 0;
    rpcCalls.length = 0;
    const adjustResponse = await app.request(`/api/stock/${stockRows[0]!.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer pharmacist-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ stock_delta: -3 }),
    });
    assert.equal(adjustResponse.status, 200);
    const adjusted = await adjustResponse.json() as { item: { stock_count: number } };
    assert.equal(adjusted.item.stock_count, 9);
    assert.deepEqual(rpcCalls[0], {
      name: 'adjust_stock_count',
      body: { p_id: stockRows[0]!.id, p_delta: -3 },
    });
    assert.equal(
      requests.some((url) => url.pathname.endsWith('/rest/v1/rpc/adjust_stock_count')),
      true
    );

    // An absolute count is no longer part of the contract.
    const staleResponse = await app.request(`/api/stock/${stockRows[0]!.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer pharmacist-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ stock_count: 99 }),
    });
    assert.equal(staleResponse.status, 400);

    // Oversized unit_price and long generic names fail validation cleanly before Postgres.
    const overflowResponse = await app.request('/api/stock', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer pharmacist-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        pharmacy_id: pharmacyId,
        med_name: 'Amlodipine 5mg',
        stock_count: 5,
        unit_price: 9999999999,
        dosage: '1 tab daily',
        attach_to_reminders: false,
      }),
    });
    assert.equal(overflowResponse.status, 400);
    assert.equal((await overflowResponse.json() as { code: string }).code, 'VALIDATION');

    const longNameResponse = await app.request('/api/stock', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer pharmacist-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        pharmacy_id: pharmacyId,
        med_name: 'A'.repeat(120),
        stock_count: 5,
        unit_price: 10,
        dosage: '1 tab daily',
        attach_to_reminders: false,
      }),
    });
    assert.equal(longNameResponse.status, 400);
    assert.equal((await longNameResponse.json() as { code: string }).code, 'VALIDATION');
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});
