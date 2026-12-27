import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Minus, Package, PackagePlus, Plus, Search, X } from 'lucide-react';
import type { StockItem } from '../../store/medisinaStore';
import { SignedImage } from '../shared/SignedImage';
import { StatusBadge } from '../shared/StatusBadge';
import { EmptyState } from '../shared/EmptyState';
import { CardSkeletonList } from '../shared/Skeleton';

type InventoryFilter = 'all' | 'confirmed' | 'low' | 'rx' | 'otc';
type InventorySort =
  | 'default'
  | 'name_asc'
  | 'stock_asc'
  | 'stock_desc'
  | 'price_asc'
  | 'price_desc';

const INVENTORY_FILTER_OPTIONS: readonly { value: InventoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'confirmed', label: 'In Stock' },
  { value: 'low', label: 'Low Stock' },
  { value: 'rx', label: 'Rx' },
  { value: 'otc', label: 'OTC' },
];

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
}) => {
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const [sort, setSort] = useState<InventorySort>('default');

  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (filter === 'confirmed') return item.status === 'confirmed';
      if (filter === 'low') return item.status === 'low';
      if (filter === 'rx') return item.rxRequired;
      if (filter === 'otc') return !item.rxRequired;
      return true;
    });

    if (sort === 'default') return filtered;
    const sorted = [...filtered];
    switch (sort) {
      case 'name_asc':
        return sorted.sort((a, b) => a.medName.localeCompare(b.medName));
      case 'stock_asc':
        return sorted.sort((a, b) => a.stockCount - b.stockCount);
      case 'stock_desc':
        return sorted.sort((a, b) => b.stockCount - a.stockCount);
      case 'price_asc':
        return sorted.sort((a, b) => a.basePrice - b.basePrice);
      case 'price_desc':
        return sorted.sort((a, b) => b.basePrice - a.basePrice);
      default:
        return sorted;
    }
  }, [items, filter, sort]);

  const hasActiveFilter = filter !== 'all' || sort !== 'default';

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-gutter-sm">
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

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div
            role="group"
            aria-label="Filter inventory"
            className="flex gap-1.5 overflow-x-auto pb-0.5"
          >
            {INVENTORY_FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(opt.value)}
                  className={`min-h-[40px] shrink-0 rounded-full border px-gutter-md font-label text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
              <ArrowUpDown className="size-4 shrink-0 text-outline" aria-hidden="true" />
              <span className="sr-only">Sort inventory</span>
              <select
                aria-label="Sort inventory"
                value={sort}
                onChange={(event) => setSort(event.target.value as InventorySort)}
                className="min-h-[40px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-sm text-on-surface focus:border-primary"
              >
                <option value="default">Sort: Latest updated</option>
                <option value="name_asc">Name: A to Z</option>
                <option value="stock_asc">Stock: Low to high</option>
                <option value="stock_desc">Stock: High to low</option>
                <option value="price_asc">Price: Low to high</option>
                <option value="price_desc">Price: High to low</option>
              </select>
            </label>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSort('default');
                }}
                className="min-h-[40px] rounded-md px-2.5 font-label text-xs font-semibold text-primary hover:bg-primary-container/60"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <CardSkeletonList count={4} label="Searching your botica's inventory…" />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon={PackagePlus}
          title={
            searchQuery.trim() || hasActiveFilter
              ? 'No matching stock items'
              : 'Your inventory is empty'
          }
          description={
            searchQuery.trim() || hasActiveFilter
              ? 'Try a different medicine name or reset your filters.'
              : 'Add your first medicine with Picture-to-Stock to publish live availability.'
          }
          action={
            hasActiveFilter ? (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSort('default');
                }}
                className="min-h-[44px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-lg font-label text-label-sm text-on-surface hover:bg-surface-container"
              >
                Reset filters
              </button>
            ) : !searchQuery.trim() ? (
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
        <div className="flex flex-col gap-gutter-sm">
          <p className="px-0.5 font-label text-xs text-on-surface-variant tabular-nums">
            Showing {visibleItems.length} of {items.length}{' '}
            {items.length === 1 ? 'item' : 'items'}
          </p>
          <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
            {visibleItems.map((item) => (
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
        </div>
      )}
    </div>
  );
};
