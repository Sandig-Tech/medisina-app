import React, { useMemo, useState } from 'react';
import { ResetaOrder, StockPing } from '../../store/medisinaStore';
import { SearchFilterBar } from './SearchFilterBar';
import {
  ActiveCustomerChat,
  OrdersSubTab,
  PreOrderStatusFilter,
  SortOrder,
  StockRequestStatusFilter,
} from './types';
import { motion } from 'motion/react';
import { enterMotion } from '../../lib/motion';

interface OrdersPanelProps {
  preOrders: ResetaOrder[];
  stockRequests: StockPing[];
  smsFallbackActive: boolean;
  onRespondToPing: (pingId: string, action: 'confirmed' | 'passed') => void;
  onOpenChat: (chat: ActiveCustomerChat) => void;
  onViewPrescription: (orderId: string) => void;
  onArchiveOrder: (orderId: string) => Promise<void>;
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

/** Segmented Pre-Orders and Stock Requests feed with shared search, sort, and status filter UX. */
export const OrdersPanel: React.FC<OrdersPanelProps> = ({
  preOrders,
  stockRequests,
  smsFallbackActive,
  onRespondToPing,
  onOpenChat,
  onViewPrescription,
  onArchiveOrder,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<OrdersSubTab>('preorders');

  const [preOrderQuery, setPreOrderQuery] = useState('');
  const [preOrderSort, setPreOrderSort] = useState<SortOrder>('latest');
  const [preOrderStatus, setPreOrderStatus] = useState<PreOrderStatusFilter>('all');

  const [requestQuery, setRequestQuery] = useState('');
  const [requestSort, setRequestSort] = useState<SortOrder>('latest');
  const [requestStatus, setRequestStatus] = useState<StockRequestStatusFilter>('all');

  const pendingPreOrdersCount = useMemo(
    () => preOrders.filter((o) => o.rxStatus === 'needs_verification').length,
    [preOrders]
  );

  const pendingRequestsCount = useMemo(
    () => stockRequests.filter((p) => p.status === 'pending').length,
    [stockRequests]
  );

  const filteredPreOrders = useMemo(() => {
    const q = preOrderQuery.trim().toLowerCase();
    return preOrders
      .filter((order) => order.archivedAt == null)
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
    <div role="tabpanel" className="mt-gutter-lg flex flex-col gap-gutter-md">
      {/* SECTION: Orders Sub-Tabs (Pre-Orders vs Stock Requests) */}
      <div
        role="tablist"
        aria-label="Order queues"
        className="grid grid-cols-2 gap-gutter-xs p-gutter-xs bg-surface-container rounded-md border border-outline-variant"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'preorders'}
          onClick={() => setSubTab('preorders')}
          className={`min-h-[40px] px-gutter-sm rounded-DEFAULT font-label text-label-sm whitespace-nowrap transition-colors ${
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
          onClick={() => setSubTab('requests')}
          className={`min-h-[40px] px-gutter-sm rounded-DEFAULT font-label text-label-sm whitespace-nowrap transition-colors ${
            subTab === 'requests'
              ? 'bg-primary text-on-primary'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          Stock Requests ({pendingRequestsCount})
        </button>
      </div>

      {/* SUB-TAB 1: PRE-ORDERS */}
      {subTab === 'preorders' && (
        <section aria-label="Pre-Orders" className="flex flex-col gap-gutter-sm">
          <SearchFilterBar
            query={preOrderQuery}
            onQueryChange={setPreOrderQuery}
            placeholder="Search customer, ID, or medicine..."
            ariaLabel="Search pre-orders"
            sortOrder={preOrderSort}
            onSortChange={setPreOrderSort}
            defaultSort="latest"
            statusFilter={preOrderStatus}
            onStatusChange={setPreOrderStatus}
            statusOptions={PREORDER_STATUS_OPTIONS}
          />

          {filteredPreOrders.length === 0 ? (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-xs">
              <p className="font-headline text-title-md text-on-surface">No matching pre-orders</p>
              <p className="font-body text-body-md text-on-surface-variant">
                Adjust your search or status filter to view other pre-orders.
              </p>
            </div>
          ) : (
            filteredPreOrders.map((order) => {
              const isVerified = order.rxStatus === 'verified';
              const isUnverified = order.rxStatus === 'rejected';
              const isCompleted = order.deliveryStep === 4;
              return (
                <motion.article {...enterMotion}
                  key={order.id}
                  className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm"
                >
                  <header className="flex items-start justify-between gap-gutter-sm">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-gutter-xs">
                        <h4 className="font-headline text-title-md text-on-surface">
                          {order.patientName}
                        </h4>
                        <span className="font-mono text-mono-sm text-on-surface-variant">
                          {order.orderNumber}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
                        {order.medSummary} ·{' '}
                        <span className="money-amount text-on-surface">
                          ₱{order.totalPrice.toFixed(2)}
                        </span>{' '}
                        · {order.seniorDiscountApplied ? 'Senior 20%' : 'Regular'}
                      </p>
                    </div>
                    <span
                      className={`font-label text-label-sm px-gutter-sm py-gutter-xs rounded-DEFAULT whitespace-nowrap shrink-0 ${
                        isCompleted
                          ? 'bg-success-container text-on-success-container'
                          : isVerified
                            ? 'bg-primary text-on-primary'
                            : isUnverified
                              ? 'bg-error-container text-on-error-container'
                              : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {isCompleted ? 'Completed' : isVerified ? 'Verified' : isUnverified ? 'Unverified' : 'Pending'}
                    </span>
                  </header>

                  <footer className="grid grid-cols-2 gap-gutter-sm">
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
                      className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        chat
                      </span>
                      <span>Chat</span>
                    </button>
                    {isCompleted ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Archive order ${order.orderNumber}? This hides it from your work list but keeps the receipt and audit trail.`)) {
                            void onArchiveOrder(order.id);
                          }
                        }}
                        className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-sm rounded-md bg-error text-on-error font-label text-label-sm hover:bg-error/90"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          archive
                        </span>
                        <span>Archive</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onViewPrescription(order.id)}
                        className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-sm hover:bg-primary/90"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          prescriptions
                        </span>
                        <span>View Rx</span>
                      </button>
                    )}
                  </footer>
                </motion.article>
              );
            })
          )}
        </section>
      )}

      {/* SUB-TAB 2: STOCK REQUESTS */}
      {subTab === 'requests' && (
        <section aria-label="Stock Requests" className="flex flex-col gap-gutter-sm">
          <SearchFilterBar
            query={requestQuery}
            onQueryChange={setRequestQuery}
            placeholder="Search customer, ID, or medicine..."
            ariaLabel="Search stock requests"
            sortOrder={requestSort}
            onSortChange={setRequestSort}
            defaultSort="latest"
            statusFilter={requestStatus}
            onStatusChange={setRequestStatus}
            statusOptions={STOCK_REQUEST_STATUS_OPTIONS}
          />

          {filteredStockRequests.length === 0 ? (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-xs">
              <p className="font-headline text-title-md text-on-surface">
                No matching stock requests
              </p>
              <p className="font-body text-body-md text-on-surface-variant">
                Adjust your search or status filter to view other requests.
              </p>
            </div>
          ) : (
            filteredStockRequests.map((ping) => {
              const isResolved = ping.status !== 'pending';
              return (
                <motion.article {...enterMotion}
                  key={ping.id}
                  className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                >
                  <header className="flex items-start justify-between gap-gutter-sm">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-gutter-xs">
                        <h4 className="font-headline text-title-md text-on-surface">
                          {ping.customerName}
                        </h4>
                      </div>
                      <p className="font-label text-label-lg text-on-surface mt-gutter-xs">
                        {ping.medLabel}
                      </p>
                      <p className="font-body text-body-md text-on-surface-variant">
                        {ping.patientLocation}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-DEFAULT tabular-nums whitespace-nowrap shrink-0 ${
                        ping.status === 'confirmed'
                          ? 'bg-primary text-on-primary'
                          : ping.status === 'passed'
                          ? 'bg-error-container text-on-error-container'
                          : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {ping.status === 'confirmed'
                        ? 'Confirmed'
                        : ping.status === 'passed'
                        ? 'Unconfirmed'
                        : ping.timeAgo}
                    </span>
                  </header>

                  {smsFallbackActive && ping.status === 'pending' && (
                    <div className="inline-flex items-center gap-gutter-xs self-start px-gutter-sm py-gutter-xs rounded-DEFAULT bg-warning-container text-on-warning-container font-label text-label-sm">
                      <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                        sms
                      </span>
                      <span>Replying via SMS fallback</span>
                    </div>
                  )}

                  <footer className="flex flex-col gap-gutter-sm">
                    <div className="grid grid-cols-2 gap-gutter-sm">
                      <button
                        type="button"
                        disabled={isResolved}
                        onClick={() => {
                          onRespondToPing(ping.id, 'confirmed');
                          onNotify('Stock confirmed in <5m!');
                        }}
                        className="min-h-[48px] px-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-lg disabled:opacity-60 hover:bg-primary/90 transition-colors whitespace-nowrap"
                      >
                        {ping.status === 'confirmed' ? 'Confirmed In Stock' : 'Confirm Stock'}
                      </button>
                      <button
                        type="button"
                        disabled={isResolved}
                        onClick={() => {
                          onRespondToPing(ping.id, 'passed');
                          onNotify('Request passed cleanly to next botica.');
                        }}
                        className="min-h-[48px] px-gutter-sm rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-lg disabled:opacity-60 whitespace-nowrap"
                      >
                        {ping.status === 'passed' ? 'Passed to Next Botica' : 'Pass to Next'}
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
                      className="min-h-[44px] w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-sm rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        chat
                      </span>
                      <span>Chat with {ping.customerName}</span>
                    </button>
                  </footer>
                </motion.article>
              );
            })
          )}
        </section>
      )}
    </div>
  );
};
