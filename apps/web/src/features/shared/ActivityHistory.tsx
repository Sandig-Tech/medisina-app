import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileX2,
  History,
  MapPin,
  MessageSquareText,
  Receipt,
  Search,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import type { ResetaOrder, StockPing } from '../../store/types';
import { displayOrderNumber } from '../../store/mappers';
import { Dialog } from './Dialog';
import { EmptyState } from './EmptyState';
import { StatusBadge } from './StatusBadge';

export type HistoryRole = 'customer' | 'pharmacist' | 'driver';
type HistoryFilter = 'all' | 'completed' | 'rejected' | 'pings';

interface HistoryEvent {
  id: string;
  kind: 'completed' | 'rejected' | 'ping_confirmed' | 'ping_passed' | 'in_progress';
  timestamp: number;
  title: string;
  subtitle: string;
  meta: string;
  amount?: number;
  badgeLabel: string;
  badgeTone: 'success' | 'error' | 'warning' | 'primary' | 'neutral';
  order?: ResetaOrder;
}

interface ActivityHistoryProps {
  role: HistoryRole;
  orders: ResetaOrder[];
  pings?: StockPing[];
  onReorder?: (order: ResetaOrder) => void;
}

const formatGroupDate = (timestamp: number) => {
  const date = new Date(timestamp);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isToday) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatClock = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export const ActivityHistory: React.FC<ActivityHistoryProps> = ({
  role,
  orders,
  pings = [],
  onReorder,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [query, setQuery] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<ResetaOrder | null>(null);

  const events = useMemo<HistoryEvent[]>(() => {
    const items: HistoryEvent[] = [];

    for (const order of orders) {
      if (order.deliveryStep === 4 && order.rxStatus === 'verified') {
        const ts = order.confirmedAt ?? order.createdAt;
        items.push({
          id: `ord-done-${order.id}`,
          kind: 'completed',
          timestamp: ts,
          title:
            role === 'driver'
              ? `${displayOrderNumber(order.orderNumber)} · ${order.patientName}`
              : `${order.shortMed} · ${displayOrderNumber(order.orderNumber)}`,
          subtitle:
            role === 'driver'
              ? `${order.boticaName} → ${order.dropoffAddress}`
              : role === 'pharmacist'
                ? `${order.patientName} · ${order.medSummary}`
                : `${order.boticaName} · ${order.medSummary}`,
          meta:
            order.confirmationMethod === 'app'
              ? `Confirmed in app · ${formatClock(ts)}`
              : `PIN verified · ${formatClock(ts)}`,
          amount: order.totalPrice,
          badgeLabel: 'Completed',
          badgeTone: 'success',
          order,
        });
      } else if (role !== 'driver' && order.rxStatus === 'rejected') {
        items.push({
          id: `ord-rej-${order.id}`,
          kind: 'rejected',
          timestamp: order.createdAt,
          title: `${order.shortMed} · ${displayOrderNumber(order.orderNumber)}`,
          subtitle: order.rejectionReason
            ? `Reason: ${order.rejectionReason}`
            : 'Prescription could not be verified.',
          meta: `${role === 'pharmacist' ? order.patientName : order.boticaName} · ${formatClock(order.createdAt)}`,
          amount: order.totalPrice,
          badgeLabel: 'Declined',
          badgeTone: 'error',
          order,
        });
      } else if (role === 'customer') {
        items.push({
          id: `ord-prog-${order.id}`,
          kind: 'in_progress',
          timestamp: order.createdAt,
          title: `${order.shortMed} · ${displayOrderNumber(order.orderNumber)}`,
          subtitle: `${order.boticaName} · ${order.medSummary}`,
          meta:
            order.rxStatus === 'needs_verification'
              ? `Checking Rx · ${formatClock(order.createdAt)}`
              : order.deliveryStep === 3
                ? `On the way · ${formatClock(order.createdAt)}`
                : order.deliveryStep === 2
                  ? `Picked up · ${formatClock(order.createdAt)}`
                  : order.driverAssigned
                    ? `Rider assigned · ${formatClock(order.createdAt)}`
                    : `Ready for rider · ${formatClock(order.createdAt)}`,
          amount: order.totalPrice,
          badgeLabel: order.rxStatus === 'needs_verification' ? 'In Review' : 'Active',
          badgeTone: order.rxStatus === 'needs_verification' ? 'warning' : 'primary',
          order,
        });
      }
    }

    if (role !== 'driver') {
      for (const ping of pings) {
        if (ping.status === 'pending') continue;
        items.push({
          id: `ping-${ping.id}`,
          kind: ping.status === 'confirmed' ? 'ping_confirmed' : 'ping_passed',
          timestamp: ping.createdAt,
          title: `Stock check · ${ping.medLabel}`,
          subtitle:
            role === 'pharmacist'
              ? `${ping.customerName} · ${ping.patientLocation}`
              : ping.status === 'confirmed'
                ? 'Pharmacy confirmed stock is available.'
                : 'Passed to the next nearby botica.',
          meta: `${ping.timeAgo}`,
          badgeLabel: ping.status === 'confirmed' ? 'In Stock' : 'Passed',
          badgeTone: ping.status === 'confirmed' ? 'success' : 'neutral',
        });
      }
    }

    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [orders, pings, role]);

  const completedEvents = events.filter((e) => e.kind === 'completed');
  const totalAmount = completedEvents.reduce((sum, e) => sum + (e.amount ?? 0), 0);
  const rejectedCount = events.filter((e) => e.kind === 'rejected').length;
  const pingCount = events.filter(
    (e) => e.kind === 'ping_confirmed' || e.kind === 'ping_passed'
  ).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((item) => {
      if (filter === 'completed' && item.kind !== 'completed') return false;
      if (filter === 'rejected' && item.kind !== 'rejected') return false;
      if (filter === 'pings' && item.kind !== 'ping_confirmed' && item.kind !== 'ping_passed') {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q)
      );
    });
  }, [events, filter, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, HistoryEvent[]>();
    for (const item of filtered) {
      const label = formatGroupDate(item.timestamp);
      const list = map.get(label) ?? [];
      list.push(item);
      map.set(label, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const filterTabs: readonly { id: HistoryFilter; label: string }[] =
    role === 'driver'
      ? [
          { id: 'all', label: `All (${events.length})` },
          { id: 'completed', label: `Completed (${completedEvents.length})` },
        ]
      : [
          { id: 'all', label: `All (${events.length})` },
          { id: 'completed', label: `Completed (${completedEvents.length})` },
          { id: 'rejected', label: `Declined (${rejectedCount})` },
          { id: 'pings', label: `Stock Pings (${pingCount})` },
        ];

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-lg">
      {/* Header Summary Card */}
      <section className="card-surface p-gutter-lg">
        <div className="flex items-center gap-gutter-sm">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-container text-primary">
            <History className="size-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-headline-md text-on-surface">
              {role === 'driver'
                ? 'Delivery History'
                : role === 'pharmacist'
                  ? 'Activity History'
                  : 'Order & Activity History'}
            </h1>
            <p className="font-body text-label-sm text-on-surface-variant">
              {role === 'driver'
                ? 'Completed runs and cash collected on your account.'
                : role === 'pharmacist'
                  ? 'Completed orders, declined prescriptions, and resolved stock pings.'
                  : 'Every order, receipt, and stock check in one place.'}
            </p>
          </div>
        </div>

        <div className="mt-gutter-md grid grid-cols-2 gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          <div className="rounded-lg bg-surface-container-low p-gutter-md">
            <p className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              {role === 'driver' ? 'Completed trips' : 'Completed orders'}
            </p>
            <p className="mt-1 font-display text-headline-lg text-on-surface tabular-nums">
              {completedEvents.length}
            </p>
          </div>
          <div className="rounded-lg bg-success-container/50 p-gutter-md">
            <p className="font-label text-xs font-semibold uppercase tracking-wider text-on-success-container">
              {role === 'driver'
                ? 'Total COD handled'
                : role === 'pharmacist'
                  ? 'Completed sales'
                  : 'Total spent'}
            </p>
            <p className="mt-1 money-amount text-headline-md text-on-success-container">
              ₱{totalAmount.toFixed(2)}
            </p>
          </div>
        </div>
      </section>

      {/* Search & Filter */}
      <div className="card-surface flex flex-col gap-gutter-sm p-gutter-md">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 size-5 text-outline"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search order #, medicine, or name…"
            aria-label="Search history"
            className="min-h-[48px] w-full rounded-full border border-outline-variant bg-surface-container-low pl-11 pr-12 font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear history search"
              className="absolute right-1 grid size-11 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-0.5" role="group" aria-label="Filter history">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[44px] shrink-0 rounded-full border px-gutter-md font-label text-xs font-semibold whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Timeline List */}
      {grouped.length === 0 ? (
        <EmptyState
          icon={History}
          title="No history records yet"
          description={
            query.trim()
              ? 'No past records matched your search. Try clearing your filter.'
              : role === 'driver'
                ? 'Your completed deliveries will show up here after handoff.'
                : 'Completed orders, declined prescriptions, and resolved stock checks appear here.'
          }
        />
      ) : (
        <div className="flex flex-col gap-gutter-lg">
          {grouped.map(([dateLabel, items]) => (
            <section key={dateLabel} className="flex flex-col gap-gutter-sm">
              <h2 className="px-1 font-label text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                {dateLabel}
              </h2>

              {items.map((item) => {
                const Icon =
                  item.kind === 'completed'
                    ? CheckCircle2
                    : item.kind === 'rejected'
                      ? FileX2
                      : item.kind === 'ping_confirmed' || item.kind === 'ping_passed'
                        ? MessageSquareText
                        : Clock;
                const iconStyle =
                  item.badgeTone === 'success'
                    ? 'bg-success-container text-secondary'
                    : item.badgeTone === 'error'
                      ? 'bg-error-container text-error'
                      : item.badgeTone === 'warning'
                        ? 'bg-warning-container text-warning'
                        : item.badgeTone === 'primary'
                          ? 'bg-primary-container text-primary'
                          : 'bg-surface-container text-on-surface-variant';

                return (
                  <article
                    key={item.id}
                    className="card-surface flex flex-col gap-gutter-sm p-gutter-md sm:p-gutter-lg"
                  >
                    <div className="flex items-start gap-gutter-sm">
                      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${iconStyle}`}>
                        <Icon className="size-5" aria-hidden="true" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="font-headline text-title-md text-on-surface">
                            {item.title}
                          </h3>
                          <StatusBadge
                            tone={item.badgeTone}
                            icon={item.kind === 'completed' && role === 'driver' ? ShieldCheck : undefined}
                          >
                            {item.badgeLabel}
                          </StatusBadge>
                        </div>

                        <p className="mt-0.5 flex items-center gap-1 font-body text-body-md text-on-surface-variant">
                          {role === 'driver' ? (
                            <MapPin className="size-3.5 shrink-0 text-outline" aria-hidden="true" />
                          ) : (
                            <Store className="size-3.5 shrink-0 text-outline" aria-hidden="true" />
                          )}
                          <span>{item.subtitle}</span>
                        </p>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-variant/70 pt-2">
                          <span className="font-body text-xs text-on-surface-variant">
                            {item.meta}
                          </span>
                          {item.amount !== undefined && (
                            <span className="money-amount text-title-md text-primary">
                              ₱{item.amount.toFixed(2)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {item.order && item.kind === 'completed' && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setReceiptOrder(item.order!)}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-sm text-primary transition-colors hover:bg-primary-container"
                        >
                          <Receipt className="size-4" aria-hidden="true" />
                          <span>View Receipt</span>
                        </button>
                        {role === 'customer' && onReorder && (
                          <button
                            type="button"
                            onClick={() => onReorder(item.order!)}
                            className="min-h-[44px] rounded-lg bg-primary px-gutter-md font-label text-label-sm text-on-primary transition-colors hover:bg-primary-hover"
                          >
                            Order Again
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          ))}
        </div>
      )}

      {/* Receipt Preview Dialog */}
      {receiptOrder && (
        <Dialog
          open
          eyebrow="Receipt record"
          title={displayOrderNumber(receiptOrder.orderNumber)}
          subtitle={receiptOrder.boticaName}
          closeLabel="Close receipt"
          maxWidthClass="max-w-sm"
          onClose={() => setReceiptOrder(null)}
          footer={
            <button
              type="button"
              onClick={() => setReceiptOrder(null)}
              className="min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary hover:bg-primary-hover"
            >
              Done
            </button>
          }
        >
          <dl className="space-y-gutter-sm border-b border-outline-variant pb-gutter-md font-body text-body-md">
            <div className="flex justify-between gap-gutter-md">
              <dt className="text-on-surface-variant">Customer</dt>
              <dd className="text-right font-medium text-on-surface">{receiptOrder.patientName}</dd>
            </div>
            <div className="flex justify-between gap-gutter-md">
              <dt className="text-on-surface-variant">Medicine</dt>
              <dd className="text-right font-medium text-on-surface">{receiptOrder.medSummary}</dd>
            </div>
            <div className="flex justify-between gap-gutter-md">
              <dt className="text-on-surface-variant">Payment</dt>
              <dd className="text-right font-medium text-on-surface">{receiptOrder.paymentNote}</dd>
            </div>
            <div className="flex justify-between gap-gutter-md border-t border-outline-variant pt-gutter-sm font-label">
              <dt className="text-on-surface">Total</dt>
              <dd className="money-amount text-title-md text-primary">
                ₱{receiptOrder.totalPrice.toFixed(2)}
              </dd>
            </div>
          </dl>
          <p className="mt-gutter-md font-body text-xs text-on-surface-variant">
            Record preview only. This is not an official tax receipt.
          </p>
        </Dialog>
      )}
    </div>
  );
};
