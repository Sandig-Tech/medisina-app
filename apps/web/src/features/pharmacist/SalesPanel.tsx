import React, { useState } from 'react';
import type { ResetaOrder } from '../../store/medisinaStore';
import { AnimatePresence, motion } from 'motion/react';
import { enterMotion, overlayMotion, sheetMotion } from '../../lib/motion';

export const SalesPanel: React.FC<{ orders: ResetaOrder[] }> = ({ orders }) => {
  const [receiptOrder, setReceiptOrder] = useState<ResetaOrder | null>(null);
  const completedOrders = orders.filter((order) => order.deliveryStep === 4 && order.rxStatus === 'verified');

  return (
    <div id="nav-panel-sales" role="tabpanel" aria-labelledby="nav-sales" className="mt-gutter-lg flex flex-col gap-gutter-md">
      <div className="rounded-md bg-primary-container p-gutter-md text-on-primary-container">
        <h2 className="font-label text-label-sm uppercase tracking-wide">Sales</h2>
        <p className="mt-1 font-display text-headline-lg">{completedOrders.length} completed orders</p>
        <p className="mt-1 font-body text-label-sm">Computed from completed deliveries. No payment is processed online.</p>
      </div>
      {completedOrders.length === 0 ? (
        <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center">
          <span className="material-symbols-outlined text-headline-lg text-on-surface-variant" aria-hidden="true">receipt_long</span>
          <p className="mt-gutter-sm font-body text-body-md text-on-surface-variant">Completed sales and receipts will appear here.</p>
        </div>
      ) : completedOrders.map((order) => (
        <motion.article {...enterMotion} key={order.id} className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
          <div className="flex items-start justify-between gap-gutter-md">
            <div className="min-w-0">
              <h3 className="font-headline text-title-md text-on-surface">{order.orderNumber}</h3>
              <p className="mt-1 font-body text-body-md text-on-surface-variant">{order.patientName} · {order.shortMed}</p>
              <p className="mt-1 font-label text-label-sm text-secondary">Completed {new Date(order.createdAt).toLocaleDateString()}</p>
            </div>
            <span className="shrink-0 money-amount text-mono-md text-primary">₱{order.totalPrice.toFixed(2)}</span>
          </div>
          <button type="button" onClick={() => setReceiptOrder(order)} className="mt-gutter-md min-h-[44px] w-full rounded-md border border-outline-variant font-label text-label-sm text-primary">Open digital receipt</button>
        </motion.article>
      ))}

      <AnimatePresence>{receiptOrder && (
        <motion.div {...overlayMotion} role="dialog" aria-modal="true" aria-labelledby="pharmacy-receipt-title" className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 p-gutter-sm sm:items-center sm:p-gutter-lg">
          <motion.section {...sheetMotion} className="w-full max-w-sm rounded-lg bg-surface-container-lowest p-gutter-lg shadow-xl">
            <div className="flex items-start justify-between gap-gutter-sm">
              <div>
                <p className="font-label text-label-sm uppercase tracking-wide text-primary">Receipt</p>
                <h2 id="pharmacy-receipt-title" className="mt-1 font-display text-headline-md text-on-surface">{receiptOrder.orderNumber}</h2>
              </div>
              <button type="button" aria-label="Close receipt" onClick={() => setReceiptOrder(null)} className="grid size-11 place-items-center rounded-md border border-outline-variant"><span className="material-symbols-outlined" aria-hidden="true">close</span></button>
            </div>
            <dl className="mt-gutter-lg space-y-gutter-sm border-y border-outline-variant py-gutter-md font-body text-body-md">
              <div className="flex justify-between gap-gutter-md"><dt>Customer</dt><dd className="text-right">{receiptOrder.patientName}</dd></div>
              <div className="flex justify-between gap-gutter-md"><dt>Medicine</dt><dd className="text-right">{receiptOrder.medSummary}</dd></div>
              <div className="flex justify-between gap-gutter-md"><dt>Payment</dt><dd className="text-right">{receiptOrder.paymentNote}</dd></div>
              <div className="flex justify-between gap-gutter-md font-label"><dt>Total</dt><dd className="money-amount">₱{receiptOrder.totalPrice.toFixed(2)}</dd></div>
            </dl>
            <p className="mt-gutter-md font-body text-label-sm text-on-surface-variant">Record preview only. This is not an official tax receipt.</p>
            <button type="button" onClick={() => setReceiptOrder(null)} className="mt-gutter-lg min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary">Done</button>
          </motion.section>
        </motion.div>
      )}</AnimatePresence>
    </div>
  );
};
