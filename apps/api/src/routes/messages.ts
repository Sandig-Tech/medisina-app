import type { Context } from 'hono';
import { Hono } from 'hono';
import { ChatChannel, CloseThreadRequest, ListMessagesQuery, SendMessageRequest } from '@medisina/shared';
import { requireAuth } from '../middleware/auth';
import { requireSupabase } from '../lib/supabase';
import { dbError, fail, readBody } from '../lib/http';
import { canUseThread, canUsePingThread, type OrderRef } from '../lib/access';

/**
 * Chat. Two isolated channels per order (pharmacist_to_customer,
 * driver_to_customer) plus one pharmacist_to_customer thread per stock ping,
 * so a customer can talk to a botica before any order exists. Realtime
 * delivery (B10) comes later; this is the persistence + access-control
 * half, so clients poll until then.
 */

type ThreadTarget =
  | { kind: 'order'; order: OrderRef; orderId: string; closedAt: string | null }
  | { kind: 'ping'; pingId: string; closedAt: string | null };

/** Loads the thread's owning row and checks the caller may use it. */
async function loadThread(
  c: Context,
  target: { order_id?: string; ping_id?: string },
  channel: ChatChannel
): Promise<{ ok: true; target: ThreadTarget } | { ok: false; res: Response }> {
  const auth = c.get('auth');
  const sb = requireSupabase();

  if (target.order_id) {
    const { data: order, error } = await sb
      .from('orders_reservations')
      .select('user_id, pharmacy_id, driver_id, pharmacist_chat_closed_at, driver_chat_closed_at')
      .eq('id', target.order_id)
      .maybeSingle();
    if (error) return { ok: false, res: dbError(c, error.message) };
    if (!order) return { ok: false, res: fail(c, 404, 'NOT_FOUND', 'Order not found') };
    if (!canUseThread(auth, order, channel)) return { ok: false, res: fail(c, 403, 'FORBIDDEN', 'Forbidden') };
    const closedAt =
      channel === 'pharmacist_to_customer'
        ? ((order.pharmacist_chat_closed_at as string | null) ?? null)
        : ((order.driver_chat_closed_at as string | null) ?? null);
    return { ok: true, target: { kind: 'order', order, orderId: target.order_id, closedAt } };
  }

  // Ping threads exist only on the pharmacist channel.
  if (channel !== 'pharmacist_to_customer') {
    return { ok: false, res: fail(c, 400, 'VALIDATION', 'Ping threads use the pharmacist channel') };
  }
  const { data: ping, error } = await sb
    .from('stock_pings')
    .select('id, user_id, chat_closed_at, store_inventory(pharmacy_id)')
    .eq('id', target.ping_id!)
    .maybeSingle();
  if (error) return { ok: false, res: dbError(c, error.message) };
  if (!ping) return { ok: false, res: fail(c, 404, 'NOT_FOUND', 'Ping not found') };
  // supabase-js types the FK embed as an array even though it is many-to-one.
  const inventory = Array.isArray(ping.store_inventory) ? ping.store_inventory[0] : ping.store_inventory;
  if (!canUsePingThread(auth, { user_id: ping.user_id as string | null, store_inventory: inventory ?? null })) {
    return { ok: false, res: fail(c, 403, 'FORBIDDEN', 'Forbidden') };
  }
  return {
    ok: true,
    target: {
      kind: 'ping',
      pingId: ping.id as string,
      closedAt: (ping.chat_closed_at as string | null) ?? null,
    },
  };
}

export const messageRouter = new Hono()
  .use('*', requireAuth)

  /**
   * GET /messages?order_id=|ping_id=&channel= — oldest first, newest 200.
   * `oldest_reached` is false when older history exists beyond the page.
   */
  .get('/', async (c) => {
    const query = ListMessagesQuery.safeParse({
      order_id: c.req.query('order_id'),
      ping_id: c.req.query('ping_id'),
      channel: c.req.query('channel'),
    });
    if (!query.success) return fail(c, 400, 'VALIDATION', 'order_id or ping_id and channel are required');

    const loaded = await loadThread(c, query.data, query.data.channel);
    if (!loaded.ok) return loaded.res;

    const sb = requireSupabase();
    const byThread =
      loaded.target.kind === 'order'
        ? sb.from('chat_messages').select('*').eq('order_id', loaded.target.orderId)
        : sb.from('chat_messages').select('*').eq('ping_id', loaded.target.pingId);
    // Newest 200 first, then reversed: a long thread loses its oldest rows,
    // never its latest messages. oldest_reached tells the client to page back.
    const { data, error } = await byThread
      .eq('channel', query.data.channel)
      .order('sent_at', { ascending: false })
      .limit(200);
    if (error) return dbError(c, error.message);
    const page = (data ?? []).slice().reverse();
    return c.json({
      messages: page,
      oldest_reached: (data?.length ?? 0) < 200,
      closed: Boolean(loaded.target.closedAt),
      closed_at: loaded.target.closedAt,
    });
  })

  /** POST /messages — sender is always the JWT user, never the body. */
  .post('/', async (c) => {
    const auth = c.get('auth');
    const body = await readBody(c, SendMessageRequest);
    if (!body.ok) return body.res;

    const loaded = await loadThread(c, body.data, body.data.channel);
    if (!loaded.ok) return loaded.res;
    if (loaded.target.closedAt) {
      return fail(c, 409, 'THREAD_CLOSED', 'This conversation has been closed.');
    }

    const sb = requireSupabase();
    const { data, error } = await sb
      .from('chat_messages')
      .insert({
        order_id: loaded.target.kind === 'order' ? loaded.target.orderId : null,
        ping_id: loaded.target.kind === 'ping' ? loaded.target.pingId : null,
        sender_id: auth.userId,
        channel: body.data.channel,
        message: body.data.message,
      })
      .select()
      .single();
    if (error) return dbError(c, error.message);
    c.set('auditRecordId', data.id as string);
    return c.json({ message: data }, 201);
  })

  /** POST /messages/close — pharmacist closes pharmacist chats; driver closes rider chats. */
  .post('/close', async (c) => {
    const auth = c.get('auth');
    const body = await readBody(c, CloseThreadRequest);
    if (!body.ok) return body.res;

    const { channel } = body.data;
    const canClose =
      auth.role === 'admin' ||
      (channel === 'pharmacist_to_customer' && auth.role === 'pharmacist') ||
      (channel === 'driver_to_customer' && auth.role === 'driver');
    if (!canClose) {
      return fail(c, 403, 'FORBIDDEN', 'Only the pharmacist or assigned rider can close this chat');
    }

    const loaded = await loadThread(c, body.data, channel);
    if (!loaded.ok) return loaded.res;

    const targetId = loaded.target.kind === 'order' ? loaded.target.orderId : loaded.target.pingId;
    if (loaded.target.closedAt) {
      c.set('auditRecordId', targetId);
      return c.json({ closed: true, closed_at: loaded.target.closedAt });
    }

    const closedAt = new Date().toISOString();
    const sb = requireSupabase();
    if (loaded.target.kind === 'order') {
      const patch =
        channel === 'pharmacist_to_customer'
          ? { pharmacist_chat_closed_at: closedAt }
          : { driver_chat_closed_at: closedAt };
      const { error } = await sb.from('orders_reservations').update(patch).eq('id', loaded.target.orderId);
      if (error) return dbError(c, error.message);
    } else {
      const { error } = await sb.from('stock_pings').update({ chat_closed_at: closedAt }).eq('id', loaded.target.pingId);
      if (error) return dbError(c, error.message);
    }

    c.set('auditRecordId', targetId);
    return c.json({ closed: true, closed_at: closedAt });
  });
