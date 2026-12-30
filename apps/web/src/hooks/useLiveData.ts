import { useEffect, useRef } from 'react';
import type { Profile } from '../auth/AuthProvider';
import { supabase } from '../lib/supabase';

/** Groups a burst of changes into one refetch. */
const SETTLE_MS = 300;

type Resource = 'pings' | 'orders';
export type LiveReloaders = Record<Resource, () => Promise<void>>;

function topicsFor(profile: Profile | null): string[] {
  if (profile?.role === 'customer') return [`live:user:${profile.id}`];
  if (profile?.role === 'pharmacist' && profile.pharmacy) return [`live:pharmacy:${profile.pharmacy.id}`];
  if (profile?.role === 'driver') return [`live:user:${profile.id}`, 'live:drivers'];
  return [];
}

/**
 * Listens for "something changed" signals for the signed-in viewer. Each
 * successful (re)subscribe also reloads, to cover anything missed.
 */
export function useLiveData(profile: Profile | null, reloaders: LiveReloaders) {
  const reload = useRef(reloaders);
  reload.current = reloaders;

  const topics = topicsFor(profile).join(' ');
  const hasPings = profile?.role !== 'driver';

  useEffect(() => {
    const client = supabase;
    if (!client || !topics) return;
    let cancelled = false;
    const timers: Partial<Record<Resource, number>> = {};
    const channels: ReturnType<typeof client.channel>[] = [];

    const schedule = (resource: Resource) => {
      window.clearTimeout(timers[resource]);
      timers[resource] = window.setTimeout(() => void reload.current[resource](), SETTLE_MS);
    };

    void (async () => {
      await client.realtime.setAuth();
      if (cancelled) return;
      for (const topic of topics.split(' ')) {
        channels.push(
          client
            .channel(topic, { config: { private: true } })
            .on('broadcast', { event: 'changed' }, ({ payload }) => {
              if (payload?.resource === 'pings' || payload?.resource === 'orders') schedule(payload.resource);
            })
            .subscribe((status, error) => {
              if (status === 'SUBSCRIBED') {
                schedule('orders');
                if (hasPings) schedule('pings');
              } else if (error) console.warn('live data:', topic, status, error.message);
            })
        );
      }
    })();

    return () => {
      cancelled = true;
      Object.values(timers).forEach((timer) => window.clearTimeout(timer));
      channels.forEach((channel) => void client.removeChannel(channel));
    };
  }, [topics, hasPings]);
}
