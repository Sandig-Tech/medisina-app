import React from 'react';
import { Banknote, Bike } from 'lucide-react';

interface DriverHeaderProps {
  name: string;
  deliveryStep?: number;
  activeRunsCount?: number;
  cashToCollect?: number;
}

/** Grab / Foodpanda-style rider duty status strip showing live status & COD cash-on-hand. */
export const DriverHeader: React.FC<DriverHeaderProps> = ({
  name,
  deliveryStep,
  activeRunsCount = 0,
  cashToCollect,
}) => {
  const onRun = deliveryStep !== undefined && deliveryStep < 4;

  return (
    <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md">
        <div className="flex min-w-0 items-center gap-gutter-sm">
          <span
            className={`relative grid size-12 shrink-0 place-items-center rounded-full ${
              onRun ? 'bg-primary text-on-primary' : 'bg-secondary text-on-secondary'
            }`}
          >
            <Bike className="size-6" aria-hidden="true" />
            <span
              aria-hidden="true"
              className="absolute bottom-0 right-0 size-3.5 rounded-full bg-secondary-container ring-2 ring-surface-container-lowest"
            />
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-headline text-title-md text-on-surface">
              {name || 'Rider'}
            </h1>
            <p className="font-label text-xs font-semibold uppercase tracking-wider text-secondary">
              {onRun
                ? `On Delivery · ${activeRunsCount || 1} active`
                : 'Online · Ready for jobs'}
            </p>
          </div>
        </div>

        {cashToCollect !== undefined && (
          <div className="shrink-0 rounded-lg border border-secondary/25 bg-success-container/60 px-3 py-1.5 text-right">
            <p className="flex items-center justify-end gap-1 font-label text-xs font-semibold text-on-success-container">
              <Banknote className="size-3.5" aria-hidden="true" />
              COD
            </p>
            <p className="money-amount text-title-md text-on-success-container">
              ₱{cashToCollect.toFixed(2)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
