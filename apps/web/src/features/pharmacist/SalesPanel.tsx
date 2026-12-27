import React, { useState } from 'react';
import { Receipt } from 'lucide-react';
import type { ResetaOrder } from '../../store/medisinaStore';
import { Dialog } from '../shared/Dialog';
import { EmptyState } from '../shared/EmptyState';
import { StatusBadge } from '../shared/StatusBadge';

export const SalesPanel: React.FC<{ orders: ResetaOrder[] }> = ({ orders }) => {
  const [receiptOrder, setReceiptOrder] = useState<ResetaOrder | null>(null);
  const completedOrders = orders.filter(
    (order) => order.deliveryStep === 4 && order.rxStatus === 'verified'
  );
  const totalRevenue = completedOrders.reduce((sum, order) => sum + order.totalPrice, 0);
  const seniorCount = completedOrders.filter((order) => order.seniorDiscountApplied).length;

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-lg">
      {/* Real computed KPI summary */}
      <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
        <div className="card-surface p-gutter-lg">
          <p className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Completed orders
          </p>
          <p className="mt-1 font-display text-display-md text-on-surface tabular-nums">
            {completedOrders.length}
          </p>
        </div>
        <div className="card-surface p-gutter-lg">
          <p className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Total sales
          </p>
          <p className="mt-1 money-amount text-display-md text-primary">
            ₱{totalRevenue.toFixed(2)}
          </p>
        </div>
        <div className="card-surface p-gutter-lg">
          <p className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Senior / PWD orders
          </p>
          <p className="mt-1 font-display text-display-md text-secondary tabular-nums">
            {seniorCount}
          </p>
        </div>
      </div>

      <p className="font-body text-label-sm text-on-surface-variant">
        Computed from completed deliveries on your account. No payment is processed online.
      </p>

      {completedOrders.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No completed sales yet"
          description="Completed deliveries and digital receipts will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
          {completedOrders.map((order) => (
            <article key={order.id} className="card-surface flex flex-col gap-gutter-md p-gutter-lg">
              <div className="flex items-start justify-between gap-gutter-md">
                <div className="min-w-0">
                  <h3 className="font-headline text-title-md text-on-surface">
                    {order.orderNumber}
                  </h3>
                  <p className="mt-0.5 font-body text-body-md text-on-surface-variant">
                    {order.patientName} · {order.shortMed}
                  </p>
                </div>
                <span className="shrink-0 money-amount text-headline-md text-primary">
                  ₱{order.totalPrice.toFixed(2)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
                <StatusBadge tone="success">
                  {new Date(order.createdAt).toLocaleDateString()}
                </StatusBadge>
                <button
                  type="button"
                  onClick={() => setReceiptOrder(order)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-sm text-primary transition-colors hover:bg-primary-container"
                >
                  <Receipt className="size-4" aria-hidden="true" />
                  <span>Open receipt</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {receiptOrder && (
        <Dialog
          open
          eyebrow="Receipt record"
          title={receiptOrder.orderNumber}
          subtitle={receiptOrder.patientName}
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
