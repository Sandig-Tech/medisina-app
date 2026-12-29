import { useEffect, useRef } from 'react';
import type { Profile } from '../auth/AuthProvider';
import { supabase } from '../lib/supabase';

/** Groups a burst of changes into one refetch. */
const SETTLE_MS = 300;

/**
 * Listens for "something changed" signals for the signed-in viewer. Each
 * successful (re)subscribe also reloads, to cover anything missed.
 */
export function useLiveData(profile: Profile | null, reloadPings: () => Promise<void>) {
  const reload = useRef(reloadPings);
  reload.current = reloadPings;

  const topic =
    profile?.role === 'customer'
      ? `live:user:${profile.id}`
      : profile?.role === 'pharmacist' && profile.pharmacy
        ? `live:pharmacy:${profile.pharmacy.id}`
        : null;

  useEffect(() => {
    const client = supabase;
    if (!client || !topic) return;
    let cancelled = false;
    let timer: number | undefined;
    let channel: ReturnType<typeof client.channel> | undefined;

    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void reload.current(), SETTLE_MS);
    };

    void (async () => {
      await client.realtime.setAuth();
      if (cancelled) return;
      channel = client
        .channel(topic, { config: { private: true } })
        .on('broadcast', { event: 'changed' }, schedule)
        .subscribe((status, error) => {
          if (status === 'SUBSCRIBED') schedule();
          else if (error) console.warn('live data:', status, error.message);
        });
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (channel) void client.removeChannel(channel);
    };
  }, [topic]);
}
