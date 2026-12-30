import React, { useMemo, useState } from 'react';
import { ResetaOrder } from '../../store/medisinaStore';
import { PRESCRIPTION_REJECTION_REASONS } from './formConstants';
import { SearchFilterBar } from './SearchFilterBar';
import { ActiveCustomerChat, PreOrderStatusFilter, SortOrder } from './types';
import { motion } from 'motion/react';
import { enterMotion } from '../../lib/motion';

interface PrescriptionsPanelProps {
  orders: ResetaOrder[];
  expandedOrderIds: string[];
  onToggleExpand: (orderId: string) => void;
  onVerifyOrder: (orderId: string) => void;
  onRejectOrder: (orderId: string, reason: string) => void;
  onZoomOrder: (order: ResetaOrder) => void;
  onOpenChat: (chat: ActiveCustomerChat) => void;
  onArchiveOrder: (orderId: string) => Promise<void>;
  onNotify: (message: string) => void;
}

const PRESCRIPTION_STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' },
  { value: 'unverified', label: 'Unverified' },
] as const;

/** Minimized-by-default collapsible prescription cards with Oldest/Latest search filter. */
export const PrescriptionsPanel: React.FC<PrescriptionsPanelProps> = ({
  orders,
  expandedOrderIds,
  onToggleExpand,
  onVerifyOrder,
  onRejectOrder,
  onZoomOrder,
  onOpenChat,
  onArchiveOrder,
  onNotify,
}) => {
  const [expandedRejectOrderId, setExpandedRejectOrderId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('oldest');
  const [statusFilter, setStatusFilter] = useState<PreOrderStatusFilter>('all');

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders
      .filter((order) => order.archivedAt == null)
      .filter((order) => {
        if (statusFilter === 'pending' && order.rxStatus !== 'needs_verification') return false;
        if (statusFilter === 'verified' && order.rxStatus !== 'verified') return false;
        if (statusFilter === 'unverified' && order.rxStatus !== 'rejected') return false;
        if (!q) return true;
        return (
          order.orderNumber.toLowerCase().includes(q) ||
          order.patientName.toLowerCase().includes(q) ||
          order.medSummary.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        sortOrder === 'oldest' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt
      );
  }, [orders, query, statusFilter, sortOrder]);

  return (
    <div role="tabpanel" className="mt-gutter-lg flex flex-col gap-gutter-md">
      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        placeholder="Search Rx #, customer, or medicine..."
        ariaLabel="Search prescriptions"
        sortOrder={sortOrder}
        onSortChange={setSortOrder}
        defaultSort="oldest"
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        statusOptions={PRESCRIPTION_STATUS_OPTIONS}
      />

      {filteredOrders.length === 0 ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-xs">
          <p className="font-headline text-title-md text-on-surface">No matching prescriptions</p>
          <p className="font-body text-body-md text-on-surface-variant">
            Try clearing your search or changing the status filter.
          </p>
        </div>
      ) : (
        filteredOrders.map((order) => {
          const isVerified = order.rxStatus === 'verified';
          const isRejected = order.rxStatus === 'rejected';
          const isNeedsVerification = order.rxStatus === 'needs_verification';
          const isCompleted = order.deliveryStep === 4;
          const isExpanded = expandedOrderIds.includes(order.id);
          const isRejectExpanded = expandedRejectOrderId === order.id;

          return (
            <motion.article {...enterMotion}
              key={order.id}
              className="bg-surface-container-lowest border border-outline-variant rounded-md overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => onToggleExpand(order.id)}
                className="w-full p-gutter-md flex items-center justify-between gap-gutter-sm text-left hover:bg-surface-container-low transition-colors min-h-[56px]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <span className="font-mono text-mono-md text-primary">
                      {order.orderNumber}
                    </span>
                    <span className="font-headline text-title-md text-on-surface truncate">
                      {order.patientName}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-gutter-xs shrink-0">
                  <span
                    className={`font-label text-label-sm px-gutter-sm py-gutter-xs rounded-DEFAULT whitespace-nowrap ${
                      isCompleted
                        ? 'bg-success-container text-on-success-container'
                        : isVerified
                          ? 'bg-primary text-on-primary'
                          : isRejected
                            ? 'bg-error-container text-on-error-container'
                            : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {isCompleted ? 'Completed' : isVerified ? 'Verified' : isRejected ? 'Flagged / Rejected' : 'Pending'}
                  </span>
                  <span
                    className="material-symbols-outlined text-title-md text-on-surface-variant"
                    aria-hidden="true"
                  >
                    {isExpanded ? 'expand_less' : 'expand_more'}
                  </span>
                </div>
              </button>

              {isExpanded && (
                <div className="px-gutter-lg pb-gutter-lg pt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-md">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <p className="font-body text-body-md text-on-surface-variant">
                      Caregiver / Patient:{' '}
                      <strong className="text-on-surface">{order.patientName}</strong> ·{' '}
                      {order.seniorDiscountApplied ? 'Senior 20%' : 'Regular'}
                    </p>
                    <span className="money-amount text-mono-md text-on-surface">
                      ₱{order.totalPrice.toFixed(2)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onZoomOrder(order)}
                    className="w-full text-left bg-surface-container-low border border-outline-variant rounded-DEFAULT p-gutter-md flex flex-col gap-gutter-xs hover:bg-surface-container transition-colors"
                  >
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-mono text-mono-sm text-primary uppercase tracking-wide">
                        ℞ Digital Reseta Preview
                      </span>
                      <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-on-surface">
                        <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                          zoom_in
                        </span>
                        <span>Tap to expand</span>
                      </span>
                    </div>
                    <p className="font-label text-label-lg text-on-surface">{order.medSummary}</p>
                    <p className="font-body text-label-sm text-on-surface-variant">
                      {order.caregiverName || order.patientName}
                      {order.rxImageUrl ? ' · reseta photo on file' : ' · original reseta at pickup'}
                    </p>
                  </button>

                  {isRejected && order.rejectionReason && (
                    <div className="bg-error-container text-on-error-container rounded-DEFAULT px-gutter-md py-gutter-sm font-label text-label-sm">
                      Reason: {order.rejectionReason}
                    </div>
                  )}

                  {isNeedsVerification && (
                    <div className="flex flex-col gap-gutter-sm">
                      <div className="grid grid-cols-2 gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() => {
                            onVerifyOrder(order.id);
                            setExpandedRejectOrderId(null);
                            onNotify('Reseta verified & ready for rider pickup.');
                          }}
                          className="min-h-[48px] px-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-sm hover:bg-primary/90 transition-colors"
                        >
                          Confirm and Log
                        </button>
                        <button
                          type="button"
                          aria-expanded={isRejectExpanded}
                          onClick={() =>
                            setExpandedRejectOrderId(isRejectExpanded ? null : order.id)
                          }
                          className="min-h-[48px] px-gutter-sm rounded-md bg-error-container text-on-error-container font-label text-label-sm hover:bg-error hover:text-on-error transition-colors"
                        >
                          Flag / Reject
                        </button>
                      </div>

                      {isRejectExpanded && (
                        <div className="flex flex-col gap-gutter-xs bg-surface-container-low border border-outline-variant rounded-DEFAULT p-gutter-sm">
                          <p className="font-label text-label-sm text-on-surface-variant">
                            Select rejection reason (1-tap):
                          </p>
                          {PRESCRIPTION_REJECTION_REASONS.map((reason) => (
                            <button
                              key={reason}
                              type="button"
                              onClick={() => {
                                onRejectOrder(order.id, reason);
                                setExpandedRejectOrderId(null);
                                onNotify(`Reseta flagged: ${reason}`);
                              }}
                              className="min-h-[44px] w-full text-left px-gutter-md py-gutter-xs rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-error-container font-label text-label-sm hover:bg-error-container transition-colors"
                            >
                              {reason}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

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
                    className="min-h-[44px] w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-sm rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      chat
                    </span>
                    <span>Chat with {order.patientName}</span>
                  </button>
                  {isCompleted && (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Archive order ${order.orderNumber}? This hides it from your work list but keeps the receipt and audit trail.`
                          )
                        ) {
                          void onArchiveOrder(order.id);
                        }
                      }}
                      className="min-h-[44px] w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-sm rounded-md bg-error text-on-error font-label text-label-sm hover:bg-error/90"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        archive
                      </span>
                      <span>Archive</span>
                    </button>
                  )}
                </div>
              )}
            </motion.article>
          );
        })
      )}
    </div>
  );
};
