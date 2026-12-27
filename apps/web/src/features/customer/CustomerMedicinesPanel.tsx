import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BadgePercent,
  Clock,
  Globe2,
  MapPin,
  MessageSquare,
  PackageX,
  Pill,
  Search,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import type { StockItem } from '../../store/medisinaStore';
import { SignedImage } from '../shared/SignedImage';
import { StatusBadge } from '../shared/StatusBadge';
import { EmptyState } from '../shared/EmptyState';
import { CardSkeletonList } from '../shared/Skeleton';
import {
  StoresDirectoryPanel,
  deriveStores,
  type StoreMeta,
} from './StoresDirectoryPanel';
import { StoreDetailView } from './StoreDetailView';
import { CustomerMedicineDirectory } from './CustomerMedicineDirectory';

export type MedicinesSubView = 'instock' | 'stores' | 'directory';
type StockFilter = 'all' | 'confirmed' | 'low' | 'rx' | 'otc';
type StockSort = 'default' | 'price_asc' | 'price_desc' | 'stock_desc' | 'name_asc';

const STOCK_FILTER_OPTIONS: readonly { value: StockFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'low', label: 'Low Stock' },
  { value: 'rx', label: 'Rx' },
  { value: 'otc', label: 'OTC' },
];

interface CustomerMedicinesPanelProps {
  searchQuery: string;
  seniorDiscount: boolean;
  stockItems: StockItem[];
  /** Full unfiltered stock list used by Stores and World Index so In Stock search never hides stores. */
  catalogStockItems?: StockItem[];
  loading: boolean;
  initialSubView?: MedicinesSubView;
  initialStoreId?: string | null;
  storeMetaMap?: Record<string, StoreMeta>;
  onSearchChange: (query: string) => void;
  onToggleSeniorDiscount: () => void;
  onPreorder: (item: StockItem) => void;
  onPing: (item: StockItem) => void;
  onSubViewChange?: (view: MedicinesSubView) => void;
  onStoreChange?: (storeId: string | null) => void;
}

export const CustomerMedicinesPanel: React.FC<CustomerMedicinesPanelProps> = ({
  searchQuery,
  seniorDiscount,
  stockItems,
  catalogStockItems,
  loading,
  initialSubView = 'instock',
  initialStoreId = null,
  storeMetaMap,
  onSearchChange,
  onToggleSeniorDiscount,
  onPreorder,
  onPing,
  onSubViewChange,
  onStoreChange,
}) => {
  const [subView, setSubView] = useState<MedicinesSubView>(initialSubView);
  const [activeStoreId, setActiveStoreId] = useState<string | null>(initialStoreId);
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [stockSort, setStockSort] = useState<StockSort>('default');

  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  useEffect(() => {
    setActiveStoreId(initialStoreId);
  }, [initialStoreId]);

  const fullCatalog = catalogStockItems ?? stockItems;

  const setView = (next: MedicinesSubView) => {
    setSubView(next);
    onSubViewChange?.(next);
    if (next !== 'stores') {
      setActiveStoreId(null);
      onStoreChange?.(null);
    }
  };

  const selectStore = (id: string | null) => {
    setActiveStoreId(id);
    onStoreChange?.(id);
    if (id) {
      setSubView('stores');
      onSubViewChange?.('stores');
      window.scrollTo({ top: 0 });
    }
  };

  const stores = useMemo(
    () => deriveStores(fullCatalog, storeMetaMap),
    [fullCatalog, storeMetaMap]
  );

  const selectedStore = useMemo(
    () => (activeStoreId ? stores.find((store) => store.id === activeStoreId) ?? null : null),
    [stores, activeStoreId]
  );

  const visibleStockItems = useMemo(() => {
    const filtered = stockItems.filter((item) => {
      if (stockFilter === 'confirmed') return item.status === 'confirmed';
      if (stockFilter === 'low') return item.status === 'low';
      if (stockFilter === 'rx') return item.rxRequired;
      if (stockFilter === 'otc') return !item.rxRequired;
      return true;
    });

    if (stockSort === 'default') return filtered;
    const sorted = [...filtered];
    switch (stockSort) {
      case 'price_asc':
        return sorted.sort((a, b) => a.basePrice - b.basePrice);
      case 'price_desc':
        return sorted.sort((a, b) => b.basePrice - a.basePrice);
      case 'stock_desc':
        return sorted.sort((a, b) => b.stockCount - a.stockCount);
      case 'name_asc':
        return sorted.sort((a, b) => a.medName.localeCompare(b.medName));
      default:
        return sorted;
    }
  }, [stockItems, stockFilter, stockSort]);

  const hasActiveFilter = stockFilter !== 'all' || stockSort !== 'default';

  const formatPrice = (base: number) => {
    const finalPrice = seniorDiscount ? base * 0.8 : base;
    return `₱${finalPrice.toFixed(2)}`;
  };

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-lg">
      {/* 3-way Medicines & Stores Switcher */}
      <div
        role="tablist"
        aria-label="Browse medicines and stores"
        className="grid grid-cols-3 gap-1 rounded-lg border border-outline-variant bg-surface-container p-1"
      >
        {([
          ['instock', 'In Stock', Pill],
          ['stores', 'Stores', Store],
          ['directory', 'World Index', Globe2],
        ] as const).map(([id, label, Icon]) => {
          const active = subView === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(id)}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-1 font-label text-xs font-semibold whitespace-nowrap transition-colors sm:text-label-sm ${
                active
                  ? 'bg-surface-container-lowest text-primary shadow-[var(--shadow-xs)]'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* View 1: Live Nearby Stock */}
      {subView === 'instock' && (
        <>
          <div className="card-surface flex flex-col gap-gutter-md p-gutter-md sm:p-gutter-lg">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface">
                Search generic or brand name
              </span>
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-3.5 size-5 text-outline"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => onSearchChange(event.target.value)}
                  placeholder="e.g. Amlodipine, Paracetamol, Biogesic"
                  className="min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-low pl-11 pr-12 font-body text-body-md text-on-surface transition-colors focus:border-primary focus:bg-surface-container-lowest"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => onSearchChange('')}
                    className="absolute right-1 grid size-11 place-items-center rounded-md text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </label>

            <div className="flex items-center justify-between gap-gutter-md rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm">
              <div className="flex min-w-0 items-center gap-gutter-sm">
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary-container text-secondary">
                  <BadgePercent className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-label text-label-sm text-on-surface">
                    Senior / PWD discount estimate
                  </p>
                  <p className="font-body text-xs text-on-surface-variant">
                    Shows estimated 20% off — ID verified at counter
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={seniorDiscount}
                onClick={onToggleSeniorDiscount}
                className={`min-h-[44px] shrink-0 rounded-full px-gutter-md font-label text-xs font-bold whitespace-nowrap transition-colors ${
                  seniorDiscount
                    ? 'bg-secondary text-on-secondary'
                    : 'border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                {seniorDiscount ? 'ON · -20%' : 'OFF'}
              </button>
            </div>
            <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
              <div
                role="group"
                aria-label="Filter medicines"
                className="flex gap-1.5 overflow-x-auto pb-0.5"
              >
                {STOCK_FILTER_OPTIONS.map((opt) => {
                  const active = stockFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStockFilter(opt.value)}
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

              <div className="flex items-center justify-between gap-gutter-sm">
                <label className="flex min-w-0 flex-1 items-center gap-2 font-label text-label-sm text-on-surface-variant">
                  <ArrowUpDown className="size-4 shrink-0 text-outline" aria-hidden="true" />
                  <span className="sr-only">Sort medicines</span>
                  <select
                    aria-label="Sort medicines"
                    value={stockSort}
                    onChange={(event) => setStockSort(event.target.value as StockSort)}
                    className="min-h-[42px] w-full max-w-[220px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-label text-label-sm text-on-surface focus:border-primary"
                  >
                    <option value="default">Sort: Latest confirmed</option>
                    <option value="price_asc">Price: Low to high</option>
                    <option value="price_desc">Price: High to low</option>
                    <option value="stock_desc">Stock: Highest first</option>
                    <option value="name_asc">Name: A to Z</option>
                  </select>
                </label>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setStockFilter('all');
                      setStockSort('default');
                    }}
                    className="min-h-[40px] shrink-0 rounded-md px-2.5 font-label text-xs font-semibold text-primary hover:bg-primary-container/60"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          <section aria-label="Nearby boticas" className="flex flex-col gap-gutter-md">
            <div className="flex items-baseline justify-between gap-gutter-sm px-0.5">
              <h2 className="font-headline text-headline-md text-on-surface">Nearby Boticas</h2>
              <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                {loading
                  ? 'Searching…'
                  : `${visibleStockItems.length} ${visibleStockItems.length === 1 ? 'listing' : 'listings'}`}
              </span>
            </div>

            {loading ? (
              <CardSkeletonList count={3} label="Searching available stock…" />
            ) : visibleStockItems.length === 0 ? (
              <EmptyState
                icon={PackageX}
                title="No matching stock found"
                description={
                  searchQuery.trim()
                    ? `We couldn't find stock matching "${searchQuery}"${hasActiveFilter ? ' with the selected filter' : ''}. Try checking the World Index or clear your filters.`
                    : hasActiveFilter
                      ? 'No listings match the selected filter. Reset filters to see all available stock.'
                      : 'No pharmacy stock listings are available right now.'
                }
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    {hasActiveFilter && (
                      <button
                        type="button"
                        onClick={() => {
                          setStockFilter('all');
                          setStockSort('default');
                        }}
                        className="min-h-[44px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-lg font-label text-label-sm text-on-surface hover:bg-surface-container"
                      >
                        Reset filters
                      </button>
                    )}
                    {searchQuery.trim() && (
                      <button
                        type="button"
                        onClick={() => onSearchChange('')}
                        className="min-h-[44px] rounded-md bg-primary px-gutter-lg font-label text-label-sm text-on-primary transition-colors hover:bg-primary-hover"
                      >
                        Show all stock
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setView('directory')}
                      className="min-h-[44px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-lg font-label text-label-sm text-primary hover:bg-primary-container"
                    >
                      Search World Index
                    </button>
                  </div>
                }
              />
            ) : (
              visibleStockItems.map((item) => {
                const isConfirmed = item.status === 'confirmed';
                const isOutOfStock = item.stockCount === 0;
                return (
                  <article
                    key={item.id}
                    className="card-surface flex flex-col gap-gutter-md p-gutter-lg"
                  >
                    <header className="flex items-start justify-between gap-gutter-sm">
                      <button
                        type="button"
                        onClick={() => selectStore(item.boticaId)}
                        className="min-w-0 text-left hover:opacity-85"
                      >
                        <h3 className="font-headline text-title-md text-primary underline-offset-2 hover:underline">
                          {item.boticaName}
                        </h3>
                        <p className="mt-0.5 flex items-center gap-1 font-body text-label-sm text-on-surface-variant">
                          <MapPin className="size-3.5 shrink-0 text-outline" aria-hidden="true" />
                          <span className="truncate">{item.addressLabel}</span>
                        </p>
                      </button>
                      <StatusBadge
                        tone={isConfirmed ? 'success' : 'warning'}
                        icon={isConfirmed ? ShieldCheck : Clock}
                      >
                        {item.statusLabel}
                      </StatusBadge>
                    </header>

                    <div className="flex items-center gap-gutter-md rounded-md border border-outline-variant/70 bg-surface-container-low p-gutter-md">
                      {item.photoUrl ? (
                        <SignedImage
                          path={item.photoUrl}
                          alt={item.medName}
                          className="size-14 shrink-0 rounded-md border border-outline-variant object-cover"
                        />
                      ) : (
                        <div className="grid size-14 shrink-0 place-items-center rounded-md bg-primary-container text-primary">
                          <Pill className="size-6" aria-hidden="true" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="truncate font-headline text-title-md text-on-surface">
                          {item.medName}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
                            {item.stockCount} {item.stockCount === 1 ? 'tab' : 'tabs'}
                            {item.status === 'low' ? ' left' : ''}
                          </span>
                          <span
                            className={`rounded-sm px-2 py-0.5 font-label text-xs font-semibold ${
                              item.rxRequired
                                ? 'bg-primary-container text-on-primary-container'
                                : 'bg-surface-container-high text-on-surface-variant'
                            }`}
                          >
                            {item.rxRequired ? 'Rx required' : 'OTC'}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="money-amount text-headline-md text-primary">
                          {formatPrice(item.basePrice)}
                        </p>
                        <p className="font-body text-xs text-on-surface-variant">
                          {isConfirmed ? 'per tab' : 'est. / tab'}
                        </p>
                      </div>
                    </div>

                    <footer className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-[1fr_auto]">
                      {isConfirmed ? (
                        <button
                          type="button"
                          disabled={isOutOfStock}
                          onClick={() => onPreorder(item)}
                          className="min-h-[48px] w-full rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
                        >
                          {isOutOfStock ? 'Out of stock' : 'Pre-Order with Reseta'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={item.pingSent}
                          onClick={() => onPing(item)}
                          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-primary/30 bg-surface-container-lowest px-gutter-lg font-label text-label-lg text-primary transition-colors hover:bg-primary-container disabled:opacity-60"
                        >
                          <MessageSquare className="size-4" aria-hidden="true" />
                          <span>
                            {item.pingSent ? 'Ping sent · Awaiting reply' : 'Ping Pharmacist (<5m)'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => selectStore(item.boticaId)}
                        className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-label text-label-sm text-on-surface transition-colors hover:bg-surface-container whitespace-nowrap"
                      >
                        <Store className="size-4 text-primary" aria-hidden="true" />
                        <span>View store</span>
                      </button>
                    </footer>
                  </article>
                );
              })
            )}
          </section>
        </>
      )}

      {/* View 2: Stores Directory / Store Detail */}
      {subView === 'stores' &&
        (selectedStore ? (
          <StoreDetailView
            store={selectedStore}
            seniorDiscount={seniorDiscount}
            onBack={() => selectStore(null)}
            onPreorder={onPreorder}
            onPing={onPing}
          />
        ) : (
          <StoresDirectoryPanel stores={stores} onOpenStore={(id) => selectStore(id)} />
        ))}

      {/* View 3: Global / PH Market Medicine Reference Directory */}
      {subView === 'directory' && (
        <CustomerMedicineDirectory
          stockItems={fullCatalog}
          onFindInStock={(generic) => {
            onSearchChange(generic);
            setView('instock');
          }}
        />
      )}
    </div>
  );
};
