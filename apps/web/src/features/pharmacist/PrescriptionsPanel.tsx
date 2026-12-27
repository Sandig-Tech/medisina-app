import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileSearch,
  MessageSquare,
  ShieldCheck,
  ZoomIn,
} from 'lucide-react';
import type { ResetaOrder } from '../../store/medisinaStore';
import { PRESCRIPTION_REJECTION_REASONS } from './formConstants';
import { SearchFilterBar } from './SearchFilterBar';
import { StatusBadge } from '../shared/StatusBadge';
import { EmptyState } from '../shared/EmptyState';
import type { ActiveCustomerChat, PreOrderStatusFilter, SortOrder } from './types';

interface PrescriptionsPanelProps {
  orders: ResetaOrder[];
  expandedOrderIds: string[];
  onToggleExpand: (orderId: string) => void;
  onVerifyOrder: (orderId: string) => void;
  onRejectOrder: (orderId: string, reason: string) => void;
  onZoomOrder: (order: ResetaOrder) => void;
  onOpenChat: (chat: ActiveCustomerChat) => void;
  onNotify: (message: string) => void;
}

const PRESCRIPTION_STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' },
  { value: 'unverified', label: 'Unverified' },
] as const;

export const PrescriptionsPanel: React.FC<PrescriptionsPanelProps> = ({
  orders,
  expandedOrderIds,
  onToggleExpand,
  onVerifyOrder,
  onRejectOrder,
  onZoomOrder,
  onOpenChat,
  onNotify,
}) => {
  const [expandedRejectOrderId, setExpandedRejectOrderId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('oldest');
  const [statusFilter, setStatusFilter] = useState<PreOrderStatusFilter>('all');

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders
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
    <div role="tabpanel" className="flex flex-col gap-gutter-md">
      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        placeholder="Search Rx #, customer, or medicine…"
        ariaLabel="Search prescriptions"
        sortOrder={sortOrder}
        onSortChange={setSortOrder}
        defaultSort="oldest"
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        statusOptions={PRESCRIPTION_STATUS_OPTIONS}
      />

      {filteredOrders.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="No matching prescriptions"
          description="Try clearing your search or changing the status filter."
        />
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          {filteredOrders.map((order) => {
            const isVerified = order.rxStatus === 'verified';
            const isRejected = order.rxStatus === 'rejected';
            const isNeedsVerification = order.rxStatus === 'needs_verification';
            const isExpanded = expandedOrderIds.includes(order.id);
            const isRejectExpanded = expandedRejectOrderId === order.id;

            return (
              <article key={order.id} className="card-surface overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => onToggleExpand(order.id)}
                  className="flex min-h-[60px] w-full items-center justify-between gap-gutter-sm p-gutter-md text-left transition-colors hover:bg-surface-container-low sm:px-gutter-lg"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-mono-md text-primary">
                        {order.orderNumber}
                      </span>
                      <span className="truncate font-headline text-title-md text-on-surface">
                        {order.patientName}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-body text-label-sm text-on-surface-variant">
                      {order.medSummary}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-gutter-sm">
                    <StatusBadge
                      tone={isVerified ? 'success' : isRejected ? 'error' : 'warning'}
                    >
                      {isVerified ? 'Verified' : isRejected ? 'Rejected' : 'Pending'}
                    </StatusBadge>
                    {isExpanded ? (
                      <ChevronUp className="size-5 text-on-surface-variant" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="size-5 text-on-surface-variant" aria-hidden="true" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="flex flex-col gap-gutter-md border-t border-outline-variant px-gutter-md pb-gutter-lg pt-gutter-md sm:px-gutter-lg">
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <p className="font-body text-body-md text-on-surface-variant">
                        Patient: <strong className="text-on-surface">{order.patientName}</strong> ·{' '}
                        {order.seniorDiscountApplied ? 'Senior 20%' : 'Regular'}
                      </p>
                      <span className="money-amount text-title-md text-primary">
                        ₱{order.totalPrice.toFixed(2)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onZoomOrder(order)}
                      className="flex w-full flex-col gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md text-left transition-colors hover:border-primary/40 hover:bg-surface-container"
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-mono text-mono-sm uppercase tracking-wide text-primary">
                          ℞ Digital Reseta Preview
                        </span>
                        <span className="inline-flex items-center gap-1 font-label text-label-sm text-primary">
                          <ZoomIn className="size-4" aria-hidden="true" />
                          <span>Expand slip</span>
                        </span>
                      </div>
                      <p className="font-label text-label-lg text-on-surface">{order.medSummary}</p>
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {order.caregiverName || order.patientName}
                        {order.rxImageUrl ? ' · reseta photo on file' : ' · original reseta at pickup'}
                      </p>
                    </button>

                    {isRejected && order.rejectionReason && (
                      <div className="rounded-md border border-error/20 bg-error-container px-gutter-md py-gutter-sm font-label text-label-sm text-on-error-container">
                        Reason: {order.rejectionReason}
                      </div>
                    )}

                    {isNeedsVerification ? (
                      <div className="flex flex-col gap-gutter-sm">
                        <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={() => {
                              onVerifyOrder(order.id);
                              setExpandedRejectOrderId(null);
                              onNotify('Reseta verified & ready for rider pickup.');
                            }}
                            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-primary px-gutter-md font-label text-label-sm text-on-primary transition-colors hover:bg-primary-hover"
                          >
                            <ShieldCheck className="size-4" aria-hidden="true" />
                            <span>Log Pharmacist Verification</span>
                          </button>
                          <button
                            type="button"
                            aria-expanded={isRejectExpanded}
                            onClick={() =>
                              setExpandedRejectOrderId(isRejectExpanded ? null : order.id)
                            }
                            className="min-h-[48px] rounded-md border border-error/30 bg-error-container px-gutter-md font-label text-label-sm text-on-error-container transition-colors hover:bg-error hover:text-on-error"
                          >
                            Flag / Reject
                          </button>
                        </div>

                        {isRejectExpanded && (
                          <div className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-gutter-sm">
                            <p className="px-1 font-label text-label-sm text-on-surface-variant">
                              Select rejection reason:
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
                                className="min-h-[44px] w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md text-left font-label text-label-sm text-on-error-container transition-colors hover:bg-error-container"
                              >
                                {reason}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="min-h-[48px] w-full rounded-md bg-primary px-gutter-md font-label text-label-md text-on-primary disabled:opacity-60"
                      >
                        {isVerified ? 'Verification Logged (RA 10173)' : 'Flagged / Rejected'}
                      </button>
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
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-label text-label-sm text-on-surface transition-colors hover:bg-surface-container"
                    >
                      <MessageSquare className="size-4" aria-hidden="true" />
                      <span>Chat with {order.patientName}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
