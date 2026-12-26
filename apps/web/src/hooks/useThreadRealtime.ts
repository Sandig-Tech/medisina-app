import { useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { threadKey, useMedisina } from '../store/medisinaStore';
import type { MessageRow } from '../store/mappers';
import type { ThreadTarget } from '../store/types';

/**
 * Listens for new messages on the open thread. Pass null when no chat is shown.
 * Each successful (re)subscribe refetches the thread to cover anything missed.
 */
export function useThreadRealtime(target: ThreadTarget | null) {
  const { loadThread, receiveThreadMessage } = useMedisina();
  const latest = useRef({ target, loadThread, receiveThreadMessage });
  latest.current = { target, loadThread, receiveThreadMessage };

  // Keyed on a string so a re-created target object does not resubscribe.
  const topic = target
    ? `chat:${threadKey(target)}${target.kind === 'ping' ? ':pharmacist_to_customer' : ''}`
    : null;

  useEffect(() => {
    const client = supabase;
    const current = latest.current.target;
    if (!client || !topic || !current) return;
    let cancelled = false;
    let channel: ReturnType<typeof client.channel> | undefined;

    void (async () => {
      await client.realtime.setAuth();
      if (cancelled) return;
      channel = client
        .channel(topic, { config: { private: true } })
        .on('broadcast', { event: 'message_created' }, ({ payload }) => {
          latest.current.receiveThreadMessage(current, payload as MessageRow);
        })
        .subscribe((status, error) => {
          if (status === 'SUBSCRIBED') void latest.current.loadThread(current);
          else if (error) console.warn('chat realtime:', status, error.message);
        });
    })();

    return () => {
      cancelled = true;
      if (channel) void client.removeChannel(channel);
    };
  }, [topic]);
}
