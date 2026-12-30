import React from 'react';
import type { DriverQueueTicket, ResetaOrder } from '../../store/medisinaStore';
import { motion } from 'motion/react';
import { enterMotion } from '../../lib/motion';

export const DriverProfilePanel: React.FC<{
  name: string;
  orders: ResetaOrder[];
  activeRuns: DriverQueueTicket[];
  onLogout: () => void;
}> = ({ name, orders, activeRuns, onLogout }) => {
  const completed = orders.filter((order) => order.deliveryStep === 4 && order.rxStatus === 'verified');
  const activeIds = new Set(activeRuns.map((run) => run.id));
  const cashToCollect = orders
    .filter((order) => activeIds.has(order.id) && /cash|cod/i.test(order.paymentNote))
    .reduce((sum, order) => sum + order.totalPrice, 0);

  return (
    <div id="nav-panel-profile" role="tabpanel" aria-labelledby="nav-profile" className="mt-gutter-lg flex flex-col gap-gutter-md">
      <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
        <div className="flex items-center gap-gutter-md">
          <div className="grid size-14 place-items-center rounded-full bg-primary-container text-primary">
            <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">two_wheeler</span>
          </div>
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">{name}</h2>
            <p className="font-body text-label-sm text-on-surface-variant">Rider account</p>
          </div>
        </div>
        <dl className="mt-gutter-lg grid grid-cols-2 gap-gutter-sm border-t border-outline-variant pt-gutter-md font-body text-body-md">
          <div className="rounded-md bg-surface-container-low p-gutter-md">
            <dt className="font-label text-label-sm text-on-surface-variant">Active runs</dt>
            <dd className="mt-gutter-xs font-headline text-headline-md text-on-surface tabular-nums">
              {activeRuns.length}
            </dd>
          </div>
          <div className="rounded-md bg-surface-container-low p-gutter-md">
            <dt className="font-label text-label-sm text-on-surface-variant">Cash to collect</dt>
            <dd className="mt-gutter-xs money-amount text-title-md text-primary">
              ₱{cashToCollect.toFixed(2)}
            </dd>
            <p className="mt-gutter-xs font-body text-label-sm text-on-surface-variant">
              Active COD orders
            </p>
          </div>
          <div className="col-span-2 flex justify-between gap-gutter-md px-gutter-xs pt-gutter-xs">
            <dt className="text-on-surface-variant">Completed deliveries</dt>
            <dd className="text-on-surface tabular-nums">{completed.length}</dd>
          </div>
        </dl>
      </section>
      <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
        <header className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h3 className="font-headline text-title-md text-on-surface">Delivery history</h3>
            <p className="mt-gutter-xs font-body text-label-sm text-on-surface-variant">
              Completed deliveries on your account
            </p>
          </div>
          <span className="shrink-0 rounded-DEFAULT bg-secondary-container px-gutter-sm py-gutter-xs font-label text-label-sm text-on-secondary-container">
            Live data
          </span>
        </header>
        {completed.length === 0 ? (
          <p className="mt-gutter-md rounded-md bg-surface-container-low p-gutter-md font-body text-body-md text-on-surface-variant">
            Completed deliveries will appear here.
          </p>
        ) : (
          <ul className="mt-gutter-md flex flex-col gap-gutter-sm">
            {completed.map((order) => (
              <motion.li {...enterMotion} key={order.id} className="rounded-md border border-outline-variant p-gutter-md">
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="min-w-0">
                    <h4 className="font-headline text-title-md text-on-surface">{order.orderNumber}</h4>
                    <p className="mt-gutter-xs font-body text-body-md text-on-surface">{order.patientName}</p>
                    <p className="font-body text-label-sm text-on-surface-variant">{order.dropoffAddress}</p>
                  </div>
                  <span className="shrink-0 rounded-DEFAULT bg-success-container px-gutter-sm py-gutter-xs font-label text-label-sm text-on-success-container">
                    PIN verified
                  </span>
                </div>
                <div className="mt-gutter-sm flex items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
                  <span className="font-body text-label-sm text-on-surface-variant">{order.shortMed}</span>
                  <span className="money-amount text-mono-sm text-primary">
                    ₱{order.totalPrice.toFixed(2)}
                  </span>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </section>
      <p className="rounded-md bg-warning-container p-gutter-md font-body text-label-sm text-on-warning-container">Delivery history comes from your account. Location tracking is not enabled.</p>
      <button type="button" onClick={onLogout} className="min-h-[48px] rounded-md border border-outline-variant font-label text-label-lg text-on-surface">Sign out</button>
    </div>
  );
};
