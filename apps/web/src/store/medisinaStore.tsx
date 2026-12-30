import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import { useAuth, type Profile } from '../auth/AuthProvider';
import { useLiveData } from '../hooks/useLiveData';
import { ApiRequestError, api } from '../lib/api';
import { isLive } from '../lib/supabase';
import { INITIAL_STATE } from './initialState';
import * as mappers from './mappers';
import type {
  CheckoutDetails,
  ChatMessage,
  CustomerProfile,
  MedisinaContextValue,
  MedisinaState,
  PublishStockResult,
  ResetaOrder,
  StockItem,
  ThreadTarget,
} from './types';
import type {
  InventoryRow,
  MessageRow,
  OrderRow,
  PingRow,
  ReminderRow,
} from './mappers';

// Re-export every public type so existing imports from this module keep working.
export type {
  StockItem,
  StockPing,
  ResetaOrder,
  DriverQueueTicket,
  PillReminder,
  ChatMessage,
  MedisinaState,
  MedisinaContextValue,
  CustomerProfile,
  CheckoutDetails,
  ThreadTarget,
  PublishStockResult,
} from './types';
export { threadKey } from './mappers';

const MedisinaContext = createContext<MedisinaContextValue | null>(null);

/** One human-readable line for the error banner, from any thrown value. */
function messageOf(err: unknown): string {
  if (err instanceof ApiRequestError) {
    return err.code === 'NOT_LIVE'
      ? 'Backend not configured — set VITE_API_URL and Supabase env vars (see apps/web/.env.example).'
      : err.message;
  }
  return err instanceof Error ? err.message : "Can't reach the Medisina server.";
}

/**
 * The single data store for all three PWAs. The API (and Supabase behind it)
 * is the only persistence: every list is read in `refresh()`, every mutation
 * is an API call followed by a local update. There is no localStorage and no
 * cross-tab BroadcastChannel sync (ADR-0010) — two tabs of the same account
 * converge on their next refresh instead.
 */
export const MedisinaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const auth = useAuth();
  const profile = auth.state.status === 'signedIn' ? auth.state.profile : null;

  // Refs keep every context action referentially stable (safe in effect deps)
  // while still reading the latest profile/state.
  const viewerRef = useRef<Profile | null>(profile);
  viewerRef.current = profile;
  const updateProfileRef = useRef(auth.updateProfile);
  updateProfileRef.current = auth.updateProfile;
  const stateRef = useRef<MedisinaState>(INITIAL_STATE);
  const searchRequestRef = useRef<AbortController | null>(null);
  const searchTimerRef = useRef<number | null>(null);
  const previousSearchRef = useRef<{ profileId: string; query: string } | null>(null);

  const [state, setState] = useState<MedisinaState>(() => ({ ...INITIAL_STATE, loading: isLive }));
  stateRef.current = state;

  /** Re-reads every list the signed-in role is allowed to see. */
  const refresh = useCallback(async () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    searchRequestRef.current?.abort();
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
    setState((prev) => ({ ...prev, loading: true }));
    try {
      const role = viewer.role;
      const query = stateRef.current.searchQuery.trim();
      const stockPath = query ? `/stock?q=${encodeURIComponent(query)}` : '/stock';
      const [stockRes, pingsRes, ordersRes, remindersRes] = await Promise.all([
        role === 'driver'
          ? Promise.resolve(null)
          : api<{ items: InventoryRow[] }>(stockPath),
        role === 'driver' ? Promise.resolve(null) : api<{ pings: PingRow[] }>('/pings'),
        api<{ orders: OrderRow[] }>('/orders'),
        role === 'customer' ? api<{ reminders: ReminderRow[] }>('/reminders') : Promise.resolve(null),
      ]);

      const stockItems = stockRes?.items.map(mappers.mapStockItem) ?? [];
      const pings = pingsRes?.pings.map(mappers.mapPing) ?? [];
      const orders = ordersRes.orders;
      const reminders = remindersRes?.reminders.map(mappers.mapReminder) ?? [];

      // A customer's open ping marks the matching shelf item as "pinged".
      const pending = new Set(pings.filter((p) => p.status === 'pending').map((p) => p.stockItemId));
      for (const item of stockItems) {
        if (pending.has(item.id)) item.pingSent = true;
      }

      setState((prev) => ({
        ...prev,
        loading: false,
        stockSearchLoading: false,
        error: null,
        customerProfile: {
          name: viewer.name,
          phone: viewer.phone ?? '',
          address: viewer.address ?? '',
          caregiverName: viewer.caregiver_name ?? '',
        },
        stockItems,
        pings,
        resetaOrders: orders.map((o) => mappers.mapOrder(o, { includePin: role !== 'driver' })),
        reminders,
        driverQueue: role === 'driver' ? mappers.mapDriverQueue(orders, viewer.id) : [],
        // The rider's active run is whichever dispatched order they own.
        activeOrderId:
          role === 'driver'
            ? (orders.find((o) => o.id === prev.activeOrderId && o.driver_id === viewer.id && o.status === 'dispatched')?.id ??
              orders.find((o) => o.driver_id === viewer.id && o.status === 'dispatched')?.id ?? '')
            : prev.activeOrderId,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loading: false,
        stockSearchLoading: false,
        error: messageOf(err),
      }));
    }
  }, []);

  useEffect(() => {
    if (!profile) {
      searchRequestRef.current?.abort();
      if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
      searchRequestRef.current = null;
      searchTimerRef.current = null;
      previousSearchRef.current = null;
      return;
    }
    if (profile.role === 'driver' || profile.role === 'admin' || state.loading) return;

    const query = state.searchQuery.trim();
    const previous = previousSearchRef.current;
    if (previous?.profileId === profile.id && previous.query === query) return;
    previousSearchRef.current = { profileId: profile.id, query };

    if (query === '' && previous === null) return;

    const controller = new AbortController();
    searchRequestRef.current?.abort();
    searchRequestRef.current = controller;
    setState((prev) => ({
      ...prev,
      stockItems: [],
      stockSearchLoading: true,
      error: null,
    }));

    searchTimerRef.current = window.setTimeout(() => {
      const path = query ? `/stock?q=${encodeURIComponent(query)}` : '/stock';
      void api<{ items: InventoryRow[] }>(path, { signal: controller.signal })
        .then(({ items }) => {
          if (controller.signal.aborted) return;
          setState((prev) => ({
            ...prev,
            stockItems: items.map(mappers.mapStockItem),
            stockSearchLoading: false,
            error: null,
          }));
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setState((prev) => ({
            ...prev,
            stockSearchLoading: false,
            error: messageOf(err),
          }));
        });
    }, 300);

    return () => {
      if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
      controller.abort();
    };
  }, [profile?.id, profile?.role, state.loading, state.searchQuery]);

  // Load when a session appears; clear everything when it goes away.
  useEffect(() => {
    if (profile) {
      void refresh();
    } else {
      setState({ ...INITIAL_STATE, loading: false });
    }
  }, [profile, refresh]);

  /** Runs a mutation: success clears the banner, failure sets it. */
  const run = useCallback(async (work: () => Promise<void>): Promise<boolean> => {
    try {
      await work();
      setState((prev) => ({ ...prev, error: null }));
      return true;
    } catch (err) {
      setState((prev) => ({ ...prev, error: messageOf(err) }));
      return false;
    }
  }, []);

  /**
   * Refetches orders without a spinner. `quiet` is for background signals: it
   * leaves the error banner alone, so a failed action stays visible.
   */
  const ordersRequestRef = useRef(0);
  const loadOrders = useCallback(async (quiet: boolean) => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const request = ++ordersRequestRef.current;
    try {
      const role = viewer.role;
      const { orders } = await api<{ orders: OrderRow[] }>('/orders');
      // Drop a response overtaken by a newer one or by an account switch.
      if (request !== ordersRequestRef.current || viewerRef.current?.id !== viewer.id) return;
      setState((prev) => ({
        ...prev,
        ...(quiet ? {} : { error: null }),
        resetaOrders: orders.map((order) => mappers.mapOrder(order, { includePin: role !== 'driver' })),
        ...(role === 'driver'
          ? {
              driverQueue: mappers.mapDriverQueue(orders, viewer.id),
              activeOrderId:
                orders.find((order) =>
                  order.id === prev.activeOrderId && order.driver_id === viewer.id && order.status === 'dispatched'
                )?.id ??
                orders.find((order) => order.driver_id === viewer.id && order.status === 'dispatched')?.id ??
                '',
            }
          : {}),
      }));
    } catch (err) {
      if (quiet) console.warn('live data: could not reload orders', err);
      else setState((prev) => ({ ...prev, error: messageOf(err) }));
    }
  }, []);
  const refreshOrders = useCallback(() => loadOrders(false), [loadOrders]);
  const reloadOrders = useCallback(() => loadOrders(true), [loadOrders]);

  // Stable identity: the PWAs list this in effect deps, and it sets state itself.
  const loadThread = useCallback(async (target: ThreadTarget) => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const key = mappers.threadKey(target);
    setState((prev) => ({
      ...prev,
      loadingThreads: prev.loadingThreads.includes(key) ? prev.loadingThreads : [...prev.loadingThreads, key],
    }));
    try {
      const { messages } = await api<{ messages: MessageRow[] }>(
        `/messages?${mappers.threadQuery(target)}`
      );
      setState((prev) => ({
        ...prev,
        error: null,
        threads: {
          ...prev.threads,
          [key]: mappers.mergeMessages(
            prev.threads[key] ?? [],
            messages.map((message) => mappers.mapMessage(message, viewer.id))
          ),
        },
      }));
    } catch (err) {
      setState((prev) => ({ ...prev, error: messageOf(err) }));
    } finally {
      setState((prev) => ({
        ...prev,
        loadingThreads: prev.loadingThreads.filter((loadingKey) => loadingKey !== key),
      }));
    }
  }, []);

  /** Background reload: no spinner, and the current search is left alone. */
  const pingsRequestRef = useRef(0);
  const reloadPings = useCallback(async () => {
    const viewerId = viewerRef.current?.id;
    if (!viewerId) return;
    const request = ++pingsRequestRef.current;
    try {
      const res = await api<{ pings: PingRow[] }>('/pings');
      // Drop a response overtaken by a newer one or by an account switch.
      if (request !== pingsRequestRef.current || viewerRef.current?.id !== viewerId) return;
      const pings = res.pings.map(mappers.mapPing);
      const pending = new Set(pings.filter((p) => p.status === 'pending').map((p) => p.stockItemId));
      setState((prev) => ({
        ...prev,
        pings,
        stockItems: prev.stockItems.map((item) => ({ ...item, pingSent: pending.has(item.id) })),
      }));
    } catch (err) {
      console.warn('live data: could not reload pings', err);
    }
  }, []);

  useLiveData(profile, { pings: reloadPings, orders: reloadOrders });

  const value: MedisinaContextValue = {
    ...state,
    refresh,

    setSeniorDiscount: (val) => setState((prev) => ({ ...prev, seniorDiscount: val })),
    setSearchQuery: (q) => setState((prev) => ({ ...prev, searchQuery: q })),

    updateCustomerProfile: async (profile) => {
      await run(async () => {
        const { user } = await api<{ user: Profile }>('/me', {
          method: 'PATCH',
          body: {
            name: profile.name,
            phone: profile.phone,
            address: profile.address,
            caregiver_name: profile.caregiverName,
          },
        });
        updateProfileRef.current({
          name: user.name,
          phone: user.phone,
          address: user.address,
          caregiver_name: user.caregiver_name,
        });
        setState((prev) => ({ ...prev, customerProfile: profile }));
      });
    },

    addReminder: async ({ medName, schedule }) => {
      await run(async () => {
        const { reminder } = await api<{ reminder: ReminderRow }>('/reminders', {
          body: {
            medicine_name: medName.trim(),
            dosage: schedule.trim(),
            interval_hours: 24,
          },
        });
        const mapped = mappers.mapReminder(reminder);
        setState((prev) => ({ ...prev, reminders: [mapped, ...prev.reminders] }));
      });
    },

    pingBotica: async (stockItemId) => {
      let pingId: string | null = null;
      await run(async () => {
        const viewer = viewerRef.current;
        const { ping } = await api<{ ping: PingRow }>('/pings', {
          body: { inventory_id: stockItemId },
        });
        const mapped = {
          ...mappers.mapPing(ping),
          customerName: viewer?.name ?? 'You',
          patientLocation: viewer?.address || 'Location not shared',
        };
        pingId = mapped.id;
        setState((prev) => ({
          ...prev,
          pings: [mapped, ...prev.pings],
          stockItems: prev.stockItems.map((item) =>
            item.id === stockItemId ? { ...item, pingSent: true } : item
          ),
        }));
      });
      return pingId;
    },

    createPreorder: async (stockItem, quantity, details) => {
      let created: ResetaOrder | null = null;
      await run(async () => {
        const current = stateRef.current;
        const base = current.customerProfile;
        const d: CheckoutDetails = details ?? {
          patientName: base.name,
          caregiverName: base.caregiverName,
          phone: base.phone,
          dropoffAddress: base.address,
          paymentNote: 'Cash on delivery',
        };
        const { order } = await api<{ order: OrderRow }>('/orders', {
          body: {
            inventory_id: stockItem.id,
            pharmacy_id: stockItem.boticaId,
            quantity,
            senior_discount: current.seniorDiscount,
            rx_image_url: d.rxImageUrl,
            patient_name: d.patientName,
            contact_phone: d.phone,
            dropoff_address: d.dropoffAddress,
            caregiver_name: d.caregiverName || undefined,
            payment_note: d.paymentNote || undefined,
          },
        });
        created = mappers.mapOrder(order, { includePin: true });
        const mapped = created;
        setState((prev) => ({ ...prev, resetaOrders: [mapped, ...prev.resetaOrders] }));
      });
      return created;
    },

    publishStock: async (input) => {
      try {
        const pharmacyId = viewerRef.current?.pharmacy?.id;
        if (!pharmacyId) throw new Error('No verified botica is linked to this account yet');
        const { item } = await api<{ item: InventoryRow }>('/stock', {
          body: {
            pharmacy_id: pharmacyId,
            med_name: input.medName,
            stock_count: input.stockCount,
            unit_price: input.unitPrice,
            dosage: input.dosage,
            attach_to_reminders: input.attachToReminders,
            photo_url: input.photoUrl,
            generic_name: input.genericName,
            brand_name: input.brandName,
            dosage_form: input.dosageForm,
            packaging_unit: input.packagingUnit,
            rx_required: input.rxRequired,
            expires_at: input.expiryDate ? new Date(input.expiryDate).toISOString() : undefined,
            batch_number: input.batchNumber,
            reorder_threshold: input.reorderThreshold,
          },
        });
        if (!item.stock_code) throw new Error('The server did not assign a stock code.');
        const mapped = mappers.mapStockItem(item);
        setState((prev) => ({
          ...prev,
          error: null,
          stockItems: [mapped, ...prev.stockItems.filter((stock) => stock.id !== mapped.id)],
        }));
        return { success: true, stockCode: item.stock_code };
      } catch (err) {
        const error = messageOf(err);
        setState((prev) => ({ ...prev, error }));
        return { success: false, error };
      }
    },

    updateStockCount: async (stockId, delta) => {
      await run(async () => {
        const current = stateRef.current.stockItems.find((item) => item.id === stockId);
        if (!current) return;
        if (delta === 0) return;
        // The server applies the delta to the stored row, so two staff sessions
        // pressing steppers at once cannot overwrite each other's counts.
        const { item } = await api<{ item: { stock_count: number } }>(`/stock/${stockId}`, {
          method: 'PATCH',
          body: { stock_delta: delta },
        });
        const next = item.stock_count;
        setState((prev) => ({
          ...prev,
          stockItems: prev.stockItems.map((row) =>
            row.id === stockId
              ? {
                  ...row,
                  stockCount: next,
                  status: next <= (row.reorderThreshold ?? 10) ? ('low' as const) : ('confirmed' as const),
                  statusLabel: 'Confirmed just now',
                }
              : row
          ),
        }));
      });
    },

    respondToPing: async (pingId, action) => {
      await run(async () => {
        const { ping } = await api<{ ping: PingRow }>(`/pings/${pingId}/respond`, {
          body: { status: action },
        });
        setState((prev) => ({
          ...prev,
          pings: prev.pings.map((item) => (item.id === pingId ? { ...item, status: ping.status } : item)),
          stockItems:
            action === 'confirmed'
              ? prev.stockItems.map((item) =>
                  item.id === ping.inventory_id
                    ? { ...item, statusLabel: 'Confirmed just now' }
                    : item
                )
              : prev.stockItems,
        }));
      });
    },

    verifyResetaOrder: async (orderId) => {
      await run(async () => {
        await api(`/orders/${orderId}/verify`, { method: 'POST', body: { verified: true } });
        setState((prev) => ({
          ...prev,
          resetaOrders: prev.resetaOrders.map((order) =>
            order.id === orderId ? { ...order, rxStatus: 'verified' as const } : order
          ),
        }));
      });
    },

    rejectResetaOrder: async (orderId, reason) => {
      await run(async () => {
        await api(`/orders/${orderId}/verify`, {
          method: 'POST',
          body: { verified: false, reason },
        });
        setState((prev) => ({
          ...prev,
          resetaOrders: prev.resetaOrders.map((order) =>
            order.id === orderId
              ? { ...order, rxStatus: 'rejected' as const, rejectionReason: reason }
              : order
          ),
          driverQueue: prev.driverQueue.filter((ticket) => ticket.id !== orderId),
        }));
      });
    },

    archiveOrder: async (orderId) => {
      await run(async () => {
        const { order } = await api<{ order: { archived_at?: string | null } }>(
          `/orders/${orderId}/archive`,
          { method: 'POST' }
        );
        const archivedAt = order.archived_at ? Date.parse(order.archived_at) : Date.now();
        setState((prev) => ({
          ...prev,
          resetaOrders: prev.resetaOrders.map((item) =>
            item.id === orderId ? { ...item, archivedAt } : item
          ),
        }));
      });
    },

    advanceDeliveryStep: async () => {
      const order = stateRef.current.resetaOrders.find((o) => o.id === stateRef.current.activeOrderId);
      if (!order || order.deliveryStep >= 4) return false;
      const next = (order.deliveryStep + 1) as 2 | 3 | 4;
      return run(async () => {
        await api(`/orders/${order.id}/step`, { method: 'POST', body: { step: next } });
        setState((prev) => ({
          ...prev,
          resetaOrders: prev.resetaOrders.map((o) =>
            o.id === order.id ? { ...o, deliveryStep: next } : o
          ),
        }));
      });
    },

    confirmDelivery: async (orderId, pin) =>
      run(async () => {
        await api(`/orders/${orderId}/step`, {
          method: 'POST',
          body: { step: 4, pin: pin.trim() },
        });
        setState((prev) => ({
          ...prev,
          resetaOrders: prev.resetaOrders.map((o) =>
            o.id === orderId ? { ...o, deliveryStep: 4 as const } : o
          ),
          driverQueue: prev.driverQueue.filter((ticket) => ticket.id !== orderId),
          activeOrderId:
            prev.activeOrderId === orderId
              ? prev.driverQueue.find((ticket) => ticket.accepted && ticket.id !== orderId)?.id ?? ''
              : prev.activeOrderId,
        }));
      }),

    refreshOrders,

    acceptQueueTicket: async (ticketId) => {
      try {
        await api(`/orders/${ticketId}/accept`, { method: 'POST' });
        await refresh(); // rebuilds the queue and points activeOrderId at the new run
        setState((prev) => ({ ...prev, error: null }));
        return true;
      } catch (err) {
        setState((prev) => ({ ...prev, error: messageOf(err) }));
        return false;
      }
    },

    declineQueueTicket: async (ticketId) => {
      return run(async () => {
        await api(`/orders/${ticketId}/decline`, { method: 'POST' });
        setState((prev) => ({
          ...prev,
          driverQueue: prev.driverQueue.filter((ticket) => ticket.id !== ticketId),
        }));
      });
    },

    withdrawActiveRun: async (orderId, reason) =>
      run(async () => {
        await api(`/orders/${orderId}/withdraw`, { method: 'POST', body: { reason } });
        setState((prev) => ({
          ...prev,
          driverQueue: prev.driverQueue.filter((ticket) => ticket.id !== orderId),
          activeOrderId:
            prev.activeOrderId === orderId
              ? prev.driverQueue.find((ticket) => ticket.accepted && ticket.id !== orderId)?.id ?? ''
              : prev.activeOrderId,
        }));
      }),

    activateQueueTicket: (ticketId) => setState((prev) => ({ ...prev, activeOrderId: ticketId })),

    markReminderTaken: async (reminderId) => {
      await run(async () => {
        await api(`/reminders/${reminderId}/toggle`, { method: 'POST', body: { action: 'taken' } });
        setState((prev) => ({
          ...prev,
          reminders: prev.reminders.map((reminder) =>
            reminder.id === reminderId
              ? {
                  ...reminder,
                  status: 'taken' as const,
                  statusBadge: `Taken ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`,
                }
              : reminder
          ),
        }));
      });
    },

    snoozeReminder: async (reminderId) => {
      await run(async () => {
        await api(`/reminders/${reminderId}/toggle`, {
          method: 'POST',
          body: { action: 'snoozed', snooze_minutes: 15 },
        });
        setState((prev) => ({
          ...prev,
          reminders: prev.reminders.map((reminder) =>
            reminder.id === reminderId
              ? { ...reminder, status: 'snoozed' as const, statusBadge: 'Snoozed' }
              : reminder
          ),
        }));
      });
    },

    loadThread,

    receiveThreadMessage: (target, row) => {
      const viewer = viewerRef.current;
      if (!viewer) return;
      const key = mappers.threadKey(target);
      const mapped = mappers.mapMessage(row, viewer.id);
      setState((prev) => ({
        ...prev,
        threads: { ...prev.threads, [key]: mappers.mergeMessages(prev.threads[key] ?? [], [mapped]) },
      }));
    },

    sendThreadMessage: async (target, text) => {
      const viewer = viewerRef.current;
      if (!viewer) return;
      try {
        const body =
          target.kind === 'order'
            ? { order_id: target.orderId, channel: target.channel, message: text }
            : { ping_id: target.pingId, channel: 'pharmacist_to_customer' as const, message: text };
        const { message } = await api<{ message: MessageRow }>('/messages', { body });
        const key = mappers.threadKey(target);
        const mapped: ChatMessage = mappers.mapMessage(message, viewer.id);
        setState((prev) => ({
          ...prev,
          error: null,
          threads: { ...prev.threads, [key]: mappers.mergeMessages(prev.threads[key] ?? [], [mapped]) },
        }));
      } catch (err) {
        setState((prev) => ({ ...prev, error: messageOf(err) }));
      }
    },
  };

  return <MedisinaContext.Provider value={value}>{children}</MedisinaContext.Provider>;
};

export function useMedisina() {
  const ctx = useContext(MedisinaContext);
  if (!ctx) {
    throw new Error('useMedisina must be used within a MedisinaProvider');
  }
  return ctx;
}
