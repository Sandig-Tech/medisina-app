import React from 'react';
import { Bike, Info, LogOut, ShieldCheck } from 'lucide-react';
import type { DriverQueueTicket, ResetaOrder } from '../../store/medisinaStore';
import { StatusBadge } from '../shared/StatusBadge';

export const DriverProfilePanel: React.FC<{
  name: string;
  orders: ResetaOrder[];
  activeRuns: DriverQueueTicket[];
  onLogout: () => void;
}> = ({ name, orders, activeRuns, onLogout }) => {
  const completed = orders.filter(
    (order) => order.deliveryStep === 4 && order.rxStatus === 'verified'
  );
  const activeIds = new Set(activeRuns.map((run) => run.id));
  const cashToCollect = orders
    .filter((order) => activeIds.has(order.id) && /cash|cod/i.test(order.paymentNote))
    .reduce((sum, order) => sum + order.totalPrice, 0);

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-md">
      <section className="card-surface p-gutter-lg">
        <div className="flex items-center gap-gutter-md">
          <div className="grid size-14 shrink-0 place-items-center rounded-full bg-primary-container text-primary">
            <Bike className="size-7" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-headline text-headline-md text-on-surface">{name}</h2>
            <p className="font-body text-label-sm text-on-surface-variant">Rider account</p>
          </div>
        </div>

        <dl className="mt-gutter-lg grid grid-cols-2 gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          <div className="rounded-lg border border-outline-variant/70 bg-surface-container-low p-gutter-md">
            <dt className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Active runs
            </dt>
            <dd className="mt-1 font-display text-headline-lg text-on-surface tabular-nums">
              {activeRuns.length}
            </dd>
          </div>
          <div className="rounded-lg border border-outline-variant/70 bg-surface-container-low p-gutter-md">
            <dt className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Cash to collect
            </dt>
            <dd className="mt-1 money-amount text-headline-md text-primary">
              ₱{cashToCollect.toFixed(2)}
            </dd>
            <p className="mt-0.5 font-body text-xs text-on-surface-variant">Active COD orders</p>
          </div>
          <div className="col-span-2 flex items-center justify-between gap-gutter-md px-1 pt-1 font-body text-body-md">
            <dt className="text-on-surface-variant">Completed deliveries</dt>
            <dd className="font-headline text-title-md text-on-surface tabular-nums">
              {completed.length}
            </dd>
          </div>
        </dl>
      </section>

      <section className="card-surface p-gutter-lg">
        <header className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h3 className="font-headline text-title-md text-on-surface">Delivery history</h3>
            <p className="mt-0.5 font-body text-label-sm text-on-surface-variant">
              Completed deliveries on your account
            </p>
          </div>
          <StatusBadge tone="success">Live data</StatusBadge>
        </header>

        {completed.length === 0 ? (
          <p className="mt-gutter-md rounded-md bg-surface-container-low p-gutter-md text-center font-body text-body-md text-on-surface-variant">
            Completed deliveries will appear here.
          </p>
        ) : (
          <ul className="mt-gutter-md flex flex-col gap-gutter-sm">
            {completed.map((order) => (
              <li
                key={order.id}
                className="rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="min-w-0">
                    <h4 className="font-headline text-title-md text-on-surface">
                      {order.orderNumber}
                    </h4>
                    <p className="mt-0.5 font-body text-body-md text-on-surface">
                      {order.patientName}
                    </p>
                    <p className="font-body text-xs text-on-surface-variant">
                      {order.dropoffAddress}
                    </p>
                  </div>
                  <StatusBadge tone="success" icon={ShieldCheck}>
                    PIN verified
                  </StatusBadge>
                </div>
                <div className="mt-gutter-sm flex items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
                  <span className="truncate font-body text-label-sm text-on-surface-variant">
                    {order.shortMed}
                  </span>
                  <span className="shrink-0 money-amount text-mono-md text-primary">
                    ₱{order.totalPrice.toFixed(2)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex items-start gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md text-on-surface-variant">
        <Info className="mt-0.5 size-4 shrink-0 text-outline" aria-hidden="true" />
        <p className="font-body text-label-sm">
          Delivery history comes from your account. Live location tracking is not enabled.
        </p>
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface transition-colors hover:bg-surface-container"
      >
        <LogOut className="size-4" aria-hidden="true" />
        <span>Sign out</span>
      </button>
    </div>
  );
};
