import React from 'react';
import { Minus, Package, PackagePlus, Plus, Search, X } from 'lucide-react';
import type { StockItem } from '../../store/medisinaStore';
import { SignedImage } from '../shared/SignedImage';
import { StatusBadge } from '../shared/StatusBadge';
import { EmptyState } from '../shared/EmptyState';
import { CardSkeletonList } from '../shared/Skeleton';

interface InventoryPanelProps {
  items: StockItem[];
  searchQuery: string;
  loading: boolean;
  onSearchChange: (value: string) => void;
  onOpenAddStock: () => void;
  onAdjustCount: (stockId: string, delta: number) => void;
}

export const InventoryPanel: React.FC<InventoryPanelProps> = ({
  items,
  searchQuery,
  loading,
  onSearchChange,
  onOpenAddStock,
  onAdjustCount,
}) => (
  <div role="tabpanel" className="flex flex-col gap-gutter-md">
    <div className="flex flex-wrap items-center gap-gutter-sm">
      <div className="relative flex min-w-[200px] flex-1 items-center">
        <Search
          className="pointer-events-none absolute left-3.5 size-5 text-outline"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search generic or brand…"
          aria-label="Search inventory by generic or brand name"
          className="min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-11 pr-12 font-body text-body-md text-on-surface transition-colors focus:border-primary"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear inventory search"
            className="absolute right-1 grid size-11 place-items-center rounded-md text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenAddStock}
        className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-gutter-lg font-label text-label-md text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover whitespace-nowrap"
      >
        <Plus className="size-5" aria-hidden="true" />
        <span>Add Stock</span>
      </button>
    </div>

    {loading ? (
      <CardSkeletonList count={4} label="Searching your botica's inventory…" />
    ) : items.length === 0 ? (
      <EmptyState
        icon={PackagePlus}
        title={searchQuery.trim() ? 'No matching stock items' : 'Your inventory is empty'}
        description={
          searchQuery.trim()
            ? 'Try a different medicine name or clear your search.'
            : 'Add your first medicine with Picture-to-Stock to publish live availability.'
        }
        action={
          !searchQuery.trim() ? (
            <button
              type="button"
              onClick={onOpenAddStock}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-gutter-lg font-label text-label-sm text-on-primary hover:bg-primary-hover"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Add first medicine</span>
            </button>
          ) : undefined
        }
      />
    ) : (
      <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
        {items.map((item) => (
          <article
            key={item.id}
            className="card-surface flex flex-col justify-between gap-gutter-md p-gutter-md sm:p-gutter-lg"
          >
            <div className="flex min-w-0 items-start gap-gutter-sm">
              {item.photoUrl ? (
                <SignedImage
                  path={item.photoUrl}
                  alt={item.medName}
                  className="size-14 shrink-0 rounded-md border border-outline-variant object-cover"
                  fallback={
                    <div className="grid size-14 shrink-0 place-items-center rounded-md bg-surface-container text-on-surface-variant">
                      <Package className="size-6" aria-hidden="true" />
                    </div>
                  }
                />
              ) : (
                <div className="grid size-14 shrink-0 place-items-center rounded-md bg-primary-container text-primary">
                  <Package className="size-6" aria-hidden="true" />
                </div>
              )}

              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-sm border border-outline-variant bg-surface-container px-1.5 py-0.5 font-mono text-mono-sm text-on-surface">
                    {item.stockCode}
                  </span>
                  <StatusBadge tone={item.status === 'confirmed' ? 'success' : 'warning'}>
                    {item.statusLabel}
                  </StatusBadge>
                </div>

                <h3 className="truncate font-headline text-title-md text-on-surface">
                  {item.medName}
                </h3>

                <p className="truncate font-body text-label-sm text-on-surface-variant">
                  {item.dosageForm ?? 'Tablet'} · {item.rxRequired ? 'Rx' : 'OTC'}
                  {item.expiryDate ? ` · Exp ${item.expiryDate}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-gutter-md border-t border-outline-variant pt-gutter-sm">
              <div>
                <p className="font-body text-xs text-on-surface-variant">Unit price</p>
                <p className="money-amount text-title-md text-primary">
                  ₱{item.basePrice.toFixed(2)}
                </p>
              </div>

              <div
                className="flex items-center gap-1 rounded-md border border-outline-variant bg-surface-container-low p-1"
                aria-label={`Quantity stepper for ${item.medName}`}
              >
                <button
                  type="button"
                  onClick={() => onAdjustCount(item.id, -1)}
                  aria-label={`Decrease ${item.medName} stock`}
                  className="grid size-11 place-items-center rounded-sm border border-outline-variant bg-surface-container-lowest text-on-surface transition-colors hover:bg-surface-container"
                >
                  <Minus className="size-4" aria-hidden="true" />
                </button>
                <span className="min-w-[40px] text-center font-mono text-mono-md text-on-surface tabular-nums">
                  {item.stockCount}
                </span>
                <button
                  type="button"
                  onClick={() => onAdjustCount(item.id, 1)}
                  aria-label={`Increase ${item.medName} stock`}
                  className="grid size-11 place-items-center rounded-sm bg-primary text-on-primary transition-colors hover:bg-primary-hover"
                >
                  <Plus className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    )}
  </div>
);
