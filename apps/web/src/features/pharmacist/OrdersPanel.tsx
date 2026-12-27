import React, { useMemo, useState } from 'react';
import {
  FileText,
  Inbox,
  MessageSquare,
  MessageSquareText,
  PackageSearch,
} from 'lucide-react';
import type { ResetaOrder, StockPing } from '../../store/medisinaStore';
import { SearchFilterBar } from './SearchFilterBar';
import { StatusBadge } from '../shared/StatusBadge';
import { EmptyState } from '../shared/EmptyState';
import type {
  ActiveCustomerChat,
  OrdersSubTab,
  PreOrderStatusFilter,
  SortOrder,
  StockRequestStatusFilter,
} from './types';

interface OrdersPanelProps {
  preOrders: ResetaOrder[];
  stockRequests: StockPing[];
  smsFallbackActive: boolean;
  /** When controlled by the parent flattened tab strip, hides the internal sub-tab switcher. */
  activeSubTab?: OrdersSubTab;
  onRespondToPing: (pingId: string, action: 'confirmed' | 'passed') => void;
  onOpenChat: (chat: ActiveCustomerChat) => void;
  onViewPrescription: (orderId: string) => void;
  onNotify: (message: string) => void;
}

const PREORDER_STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' },
  { value: 'unverified', label: 'Unverified' },
] as const;

const STOCK_REQUEST_STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'unconfirmed', label: 'Unconfirmed' },
] as const;

export const OrdersPanel: React.FC<OrdersPanelProps> = ({
  preOrders,
  stockRequests,
  smsFallbackActive,
  activeSubTab,
  onRespondToPing,
  onOpenChat,
  onViewPrescription,
  onNotify,
}) => {
  const [internalSubTab, setInternalSubTab] = useState<OrdersSubTab>('preorders');
  const subTab = activeSubTab ?? internalSubTab;

  const [preOrderQuery, setPreOrderQuery] = useState('');
  const [preOrderSort, setPreOrderSort] = useState<SortOrder>('latest');
  const [preOrderStatus, setPreOrderStatus] = useState<PreOrderStatusFilter>('all');

  const [requestQuery, setRequestQuery] = useState('');
  const [requestSort, setRequestSort] = useState<SortOrder>('latest');
  const [requestStatus, setRequestStatus] = useState<StockRequestStatusFilter>('all');

  const pendingPreOrdersCount = useMemo(
    () => preOrders.filter((order) => order.rxStatus === 'needs_verification').length,
    [preOrders]
  );

  const pendingRequestsCount = useMemo(
    () => stockRequests.filter((ping) => ping.status === 'pending').length,
    [stockRequests]
  );

  const filteredPreOrders = useMemo(() => {
    const q = preOrderQuery.trim().toLowerCase();
    return preOrders
      .filter((order) => {
        if (preOrderStatus === 'pending' && order.rxStatus !== 'needs_verification') return false;
        if (preOrderStatus === 'verified' && order.rxStatus !== 'verified') return false;
        if (preOrderStatus === 'unverified' && order.rxStatus !== 'rejected') return false;
        if (!q) return true;
        return (
          order.patientName.toLowerCase().includes(q) ||
          order.orderNumber.toLowerCase().includes(q) ||
          order.medSummary.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        preOrderSort === 'latest' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt
      );
  }, [preOrders, preOrderQuery, preOrderStatus, preOrderSort]);

  const filteredStockRequests = useMemo(() => {
    const q = requestQuery.trim().toLowerCase();
    return stockRequests
      .filter((ping) => {
        if (requestStatus === 'pending' && ping.status !== 'pending') return false;
        if (requestStatus === 'confirmed' && ping.status !== 'confirmed') return false;
        if (requestStatus === 'unconfirmed' && ping.status !== 'passed') return false;
        if (!q) return true;
        return (
          ping.customerName.toLowerCase().includes(q) ||
          ping.medLabel.toLowerCase().includes(q) ||
          ping.patientLocation.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        requestSort === 'latest' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt
      );
  }, [stockRequests, requestQuery, requestStatus, requestSort]);

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-md">
      {!activeSubTab && (
        <div
          role="tablist"
          aria-label="Order queues"
          className="grid grid-cols-2 gap-1 rounded-lg border border-outline-variant bg-surface-container p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'preorders'}
            onClick={() => setInternalSubTab('preorders')}
            className={`min-h-[44px] rounded-md px-gutter-sm font-label text-label-sm whitespace-nowrap transition-colors ${
              subTab === 'preorders'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Pre-Orders ({pendingPreOrdersCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'requests'}
            onClick={() => setInternalSubTab('requests')}
            className={`min-h-[44px] rounded-md px-gutter-sm font-label text-label-sm whitespace-nowrap transition-colors ${
              subTab === 'requests'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Stock Requests ({pendingRequestsCount})
          </button>
        </div>
      )}

      {subTab === 'preorders' && (
        <section aria-label="Pre-Orders" className="flex flex-col gap-gutter-md">
          <SearchFilterBar
            query={preOrderQuery}
            onQueryChange={setPreOrderQuery}
            placeholder="Search customer, order #, or medicine…"
            ariaLabel="Search pre-orders"
            sortOrder={preOrderSort}
            onSortChange={setPreOrderSort}
            defaultSort="latest"
            statusFilter={preOrderStatus}
            onStatusChange={setPreOrderStatus}
            statusOptions={PREORDER_STATUS_OPTIONS}
          />

          {filteredPreOrders.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="No matching pre-orders"
              description="Adjust your search or status filter to see other pre-orders."
            />
          ) : (
            <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
              {filteredPreOrders.map((order) => {
                const isVerified = order.rxStatus === 'verified';
                const isUnverified = order.rxStatus === 'rejected';
                return (
                  <article
                    key={order.id}
                    className="card-surface flex flex-col justify-between gap-gutter-md p-gutter-lg"
                  >
                    <header className="flex items-start justify-between gap-gutter-sm">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-headline text-title-md text-on-surface">
                            {order.patientName}
                          </h3>
                          <span className="font-mono text-mono-sm text-on-surface-variant">
                            {order.orderNumber}
                          </span>
                        </div>
                        <p className="mt-1 font-body text-body-md text-on-surface-variant">
                          {order.medSummary}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-2 font-body text-label-sm text-on-surface-variant">
                          <span className="money-amount text-title-md text-primary">
                            ₱{order.totalPrice.toFixed(2)}
                          </span>
                          <span>·</span>
                          <span>{order.seniorDiscountApplied ? 'Senior 20%' : 'Regular'}</span>
                        </p>
                      </div>
                      <StatusBadge
                        tone={isVerified ? 'success' : isUnverified ? 'error' : 'warning'}
                      >
                        {isVerified ? 'Verified' : isUnverified ? 'Unverified' : 'Pending'}
                      </StatusBadge>
                    </header>

                    <footer className="grid grid-cols-2 gap-gutter-sm border-t border-outline-variant pt-gutter-md">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenChat({
                            customerId: order.customerId,
                            customerName: order.patientName,
                            contextLabel: `Reseta ${order.orderNumber} · ${order.medSummary}`,
                            thread: {
                              kind: 'order',
                              orderId: order.id,
                              channel: 'pharmacist_to_customer',
                            },
                          })
                        }
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-sm text-on-surface transition-colors hover:bg-surface-container"
                      >
                        <MessageSquare className="size-4" aria-hidden="true" />
                        <span>Chat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewPrescription(order.id)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md bg-primary px-gutter-sm font-label text-label-sm text-on-primary transition-colors hover:bg-primary-hover"
                      >
                        <FileText className="size-4" aria-hidden="true" />
                        <span>View Rx</span>
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {subTab === 'requests' && (
        <section aria-label="Stock Requests" className="flex flex-col gap-gutter-md">
          <SearchFilterBar
            query={requestQuery}
            onQueryChange={setRequestQuery}
            placeholder="Search customer, medicine, or area…"
            ariaLabel="Search stock requests"
            sortOrder={requestSort}
            onSortChange={setRequestSort}
            defaultSort="latest"
            statusFilter={requestStatus}
            onStatusChange={setRequestStatus}
            statusOptions={STOCK_REQUEST_STATUS_OPTIONS}
          />

          {filteredStockRequests.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No matching stock requests"
              description="Adjust your search or status filter to view other stock pings."
            />
          ) : (
            <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
              {filteredStockRequests.map((ping) => {
                const isResolved = ping.status !== 'pending';
                return (
                  <article
                    key={ping.id}
                    className="card-surface flex flex-col justify-between gap-gutter-md p-gutter-lg"
                  >
                    <header className="flex items-start justify-between gap-gutter-sm">
                      <div className="min-w-0">
                        <h3 className="font-headline text-title-md text-on-surface">
                          {ping.customerName}
                        </h3>
                        <p className="mt-0.5 font-label text-label-md text-on-surface">
                          {ping.medLabel}
                        </p>
                        <p className="font-body text-label-sm text-on-surface-variant">
                          {ping.patientLocation}
                        </p>
                      </div>
                      <StatusBadge
                        tone={
                          ping.status === 'confirmed'
                            ? 'success'
                            : ping.status === 'passed'
                              ? 'error'
                              : 'warning'
                        }
                        mono={ping.status === 'pending'}
                      >
                        {ping.status === 'confirmed'
                          ? 'Confirmed'
                          : ping.status === 'passed'
                            ? 'Passed'
                            : ping.timeAgo}
                      </StatusBadge>
                    </header>

                    {smsFallbackActive && ping.status === 'pending' && (
                      <div className="inline-flex items-center gap-1.5 self-start rounded-md bg-warning-container px-gutter-sm py-1.5 font-label text-xs font-semibold text-on-warning-container">
                        <MessageSquareText className="size-4" aria-hidden="true" />
                        <span>Replying via SMS fallback</span>
                      </div>
                    )}

                    <footer className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
                      <div className="grid grid-cols-2 gap-gutter-sm">
                        <button
                          type="button"
                          disabled={isResolved}
                          onClick={() => {
                            onRespondToPing(ping.id, 'confirmed');
                            onNotify('Stock confirmed in <5m!');
                          }}
                          className="min-h-[46px] rounded-md bg-primary px-gutter-sm font-label text-label-sm text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-55 whitespace-nowrap"
                        >
                          {ping.status === 'confirmed' ? 'Confirmed' : 'Confirm Stock'}
                        </button>
                        <button
                          type="button"
                          disabled={isResolved}
                          onClick={() => {
                            onRespondToPing(ping.id, 'passed');
                            onNotify('Request passed cleanly to next botica.');
                          }}
                          className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-sm text-on-surface transition-colors hover:bg-surface-container disabled:opacity-55 whitespace-nowrap"
                        >
                          {ping.status === 'passed' ? 'Passed' : 'Pass to Next'}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onOpenChat({
                            customerId: ping.customerId,
                            customerName: ping.customerName,
                            contextLabel: ping.medLabel,
                            thread: { kind: 'ping', pingId: ping.id },
                          })
                        }
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-label text-label-sm text-on-surface transition-colors hover:bg-surface-container"
                      >
                        <MessageSquare className="size-4" aria-hidden="true" />
                        <span>Chat with {ping.customerName}</span>
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
