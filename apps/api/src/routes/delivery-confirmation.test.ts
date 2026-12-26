import assert from 'node:assert/strict';
import { test } from 'node:test';

const driverId = '10000000-0000-4000-8000-000000000003';
const customerId = '10000000-0000-4000-8000-000000000001';
const otherCustomerId = '10000000-0000-4000-8000-000000000004';
const orderId = '50000000-0000-4000-8000-000000000008';

test('driver request and customer app confirmation are owned, expiring, idempotent, and PIN-safe', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previousFetch = globalThis.fetch;
  process.env.SUPABASE_URL = 'https://medisina-confirm-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  let actorId = driverId;
  const chats: Record<string, unknown>[] = [];
  const updateUrls: string[] = [];
  let order: Record<string, unknown> = {
    id: orderId,
    order_number: '#MDS-CONFIRM-008',
    user_id: customerId,
    driver_id: driverId,
    status: 'dispatched',
    delivery_step: 3,
    confirmation_requested_at: null,
    confirmed_at: null,
    confirmation_method: null,
    pickup_pin: '7315',
    pin_attempts: 0,
    pin_locked_until: null,
  };

  globalThis.fetch = async (input, init) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(rawUrl);
    const method = init?.method ?? 'GET';
    if (url.pathname.endsWith('/auth/v1/user')) return Response.json({ id: actorId });
    if (url.pathname.endsWith('/rest/v1/users')) {
      return Response.json({ role: actorId === driverId ? 'driver' : 'customer', pharmacy_id: null, pharmacies: null });
    }
    if (url.pathname.endsWith('/rest/v1/orders_reservations')) {
      if (method === 'GET') return Response.json(order);
      if (method === 'PATCH') {
        updateUrls.push(url.href);
        const matches = (key: string, expected: string) => url.searchParams.get(key) === expected;
        const matchesNull = (key: string) => url.searchParams.get(key) === 'is.null';
        const matchesDate = url.searchParams.get('confirmation_requested_at');
        const matchesRow =
          (!url.searchParams.has('id') || matches('id', `eq.${orderId}`)) &&
          (!url.searchParams.has('user_id') || matches('user_id', `eq.${actorId}`)) &&
          (!url.searchParams.has('driver_id') || matches('driver_id', `eq.${actorId}`)) &&
          (!url.searchParams.has('status') || matches('status', `eq.${order.status}`)) &&
          (!url.searchParams.has('delivery_step') || matches('delivery_step', `eq.${order.delivery_step}`)) &&
          (!url.searchParams.has('confirmed_at') || matchesNull('confirmed_at') && order.confirmed_at === null) &&
          (!matchesDate ||
            matchesDate === 'is.null' && order.confirmation_requested_at === null ||
            matchesDate.startsWith('eq.') && matchesDate.slice(3) === order.confirmation_requested_at ||
            matchesDate.startsWith('gte.') && Date.parse(String(order.confirmation_requested_at)) >= Date.parse(matchesDate.slice(4)));
        if (!matchesRow) return Response.json(null);
        order = { ...order, ...JSON.parse(String(init?.body)) };
        const selected = url.searchParams.get('select') ?? '*';
        const responseOrder = selected === '*'
          ? order
          : Object.fromEntries(selected.split(',').map((field) => [field, order[field]]));
        return Response.json(responseOrder);
      }
    }
    if (url.pathname.endsWith('/rest/v1/chat_messages') && method === 'POST') {
      chats.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return new Response(null, { status: 201 });
    }
    if (url.pathname.endsWith('/rest/v1/audit_logs') && method === 'POST') {
      return new Response(null, { status: 201 });
    }
    return Response.json({ message: `Unexpected test request: ${url.pathname} ${method}` }, { status: 500 });
  };

  try {
    const { default: app } = await import('../index');
    const driverHeaders = { Authorization: 'Bearer driver-token' };
    const customerHeaders = { Authorization: 'Bearer customer-token' };

    actorId = customerId;
    const notRequested = await app.request(`/api/orders/${orderId}/confirm`, {
      method: 'POST',
      headers: customerHeaders,
    });
    assert.equal(notRequested.status, 409);
    assert.equal((await notRequested.json() as { code: string }).code, 'CONFIRMATION_NOT_REQUESTED');

    actorId = driverId;
    order = { ...order, delivery_step: 2 };
    const wrongStep = await app.request(`/api/orders/${orderId}/request-confirmation`, {
      method: 'POST',
      headers: driverHeaders,
    });
    assert.equal(wrongStep.status, 409);
    assert.equal((await wrongStep.json() as { code: string }).code, 'BAD_STATE');
    order = { ...order, delivery_step: 3 };
    const requested = await app.request(`/api/orders/${orderId}/request-confirmation`, {
      method: 'POST',
      headers: driverHeaders,
    });
    assert.equal(requested.status, 200);
    const requestedBody = await requested.json() as { order: Record<string, unknown> };
    assert.ok(requestedBody.order.confirmation_requested_at);
    assert.equal('pickup_pin' in requestedBody.order, false);
    assert.equal(chats.length, 1);
    const chat = chats[0];
    assert.ok(chat);
    assert.equal(chat.channel, 'driver_to_customer');
    assert.match(String(chat.message), /confirm delivery for order .* in the Medisina app/);

    const retried = await app.request(`/api/orders/${orderId}/request-confirmation`, {
      method: 'POST',
      headers: driverHeaders,
    });
    assert.equal(retried.status, 200);
    assert.equal(chats.length, 1, 'retrying an active request does not duplicate the chat nudge');

    order = { ...order, confirmation_requested_at: new Date(Date.now() - 15 * 60_000 - 1).toISOString() };
    const reRequested = await app.request(`/api/orders/${orderId}/request-confirmation`, {
      method: 'POST',
      headers: driverHeaders,
    });
    assert.equal(reRequested.status, 200);
    assert.equal(chats.length, 2, 'a fresh request after expiry sends a new chat nudge');

    actorId = otherCustomerId;
    const wrongOwner = await app.request(`/api/orders/${orderId}/confirm`, {
      method: 'POST',
      headers: { Authorization: 'Bearer other-customer-token' },
    });
    assert.equal(wrongOwner.status, 404);

    actorId = customerId;
    order = { ...order, confirmation_requested_at: new Date(Date.now() - 15 * 60_000 - 1).toISOString() };
    const expired = await app.request(`/api/orders/${orderId}/confirm`, {
      method: 'POST',
      headers: customerHeaders,
    });
    assert.equal(expired.status, 409);
    assert.equal((await expired.json() as { code: string }).code, 'CONFIRMATION_EXPIRED');

    order = { ...order, confirmation_requested_at: new Date().toISOString() };
    const confirmed = await app.request(`/api/orders/${orderId}/confirm`, {
      method: 'POST',
      headers: customerHeaders,
    });
    assert.equal(confirmed.status, 200);
    const confirmedBody = await confirmed.json() as { order: Record<string, unknown> };
    assert.equal(confirmedBody.order.status, 'delivered');
    assert.equal(confirmedBody.order.delivery_step, 4);
    assert.equal(confirmedBody.order.confirmation_method, 'app');
    assert.ok(confirmedBody.order.confirmed_at);
    assert.equal('pickup_pin' in confirmedBody.order, false);
    const customerUpdateUrl = updateUrls[updateUrls.length - 1] ?? '';
    assert.equal(customerUpdateUrl.includes('confirmation_requested_at=gte.'), true);

    const repeatedConfirm = await app.request(`/api/orders/${orderId}/confirm`, {
      method: 'POST',
      headers: customerHeaders,
    });
    assert.equal(repeatedConfirm.status, 200);
    assert.equal((await repeatedConfirm.json() as { order: Record<string, unknown> }).order.confirmation_method, 'app');

    actorId = driverId;
    order = {
      ...order,
      status: 'dispatched',
      delivery_step: 3,
      confirmation_requested_at: null,
      confirmed_at: null,
      confirmation_method: null,
    };
    const pinCompleted = await app.request(`/api/orders/${orderId}/step`, {
      method: 'POST',
      headers: { ...driverHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ step: 4, pin: '7315' }),
    });
    assert.equal(pinCompleted.status, 200);
    const pinBody = await pinCompleted.json() as { order: Record<string, unknown> };
    assert.equal(pinBody.order.status, 'delivered');
    assert.equal(pinBody.order.delivery_step, 4);
    assert.equal(pinBody.order.confirmation_method, 'pin');
    assert.ok(pinBody.order.confirmed_at);
    assert.equal('pickup_pin' in pinBody.order, false);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});
