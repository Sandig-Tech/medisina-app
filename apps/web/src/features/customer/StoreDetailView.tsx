import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  MapPin,
  MessageSquare,
  Phone,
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
import type { DerivedStore } from './StoresDirectoryPanel';

interface StoreDetailViewProps {
  store: DerivedStore;
  seniorDiscount: boolean;
  onBack: () => void;
  onPreorder: (item: StockItem) => void;
  onPing: (item: StockItem) => void;
}

export const StoreDetailView: React.FC<StoreDetailViewProps> = ({
  store,
  seniorDiscount,
  onBack,
  onPreorder,
  onPing,
}) => {
  const [query, setQuery] = useState('');
  const [rxFilter, setRxFilter] = useState<'all' | 'rx' | 'otc'>('all');

  const formatPrice = (base: number) =>
    `₱${(seniorDiscount ? base * 0.8 : base).toFixed(2)}`;

  const rxCount = useMemo(
    () => store.items.filter((item) => item.rxRequired).length,
    [store.items]
  );
  const otcCount = store.items.length - rxCount;

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return store.items.filter((item) => {
      if (rxFilter === 'rx' && !item.rxRequired) return false;
      if (rxFilter === 'otc' && item.rxRequired) return false;
      if (!q) return true;
      return (
        item.medName.toLowerCase().includes(q) ||
        (item.brandName ?? '').toLowerCase().includes(q)
      );
    });
  }, [store.items, query, rxFilter]);

  return (
    <div className="animate-fade-up flex flex-col gap-gutter-md">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] self-start items-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-sm text-on-surface transition-colors hover:bg-surface-container"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        <span>Back to stores</span>
      </button>

      {/* Store Information Card */}
      <section className="card-surface overflow-hidden">
        <div className="flex flex-col gap-gutter-md p-gutter-lg">
          <div className="flex items-start justify-between gap-gutter-sm">
            <div className="flex min-w-0 items-start gap-gutter-sm">
              <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-primary text-on-primary shadow-[var(--shadow-xs)]">
                <Store className="size-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-headline-md text-on-surface">{store.name}</h2>
                <p className="mt-0.5 flex items-center gap-1 font-body text-label-sm text-on-surface-variant">
                  <MapPin className="size-4 shrink-0 text-outline" aria-hidden="true" />
                  <span>{store.addressLabel}</span>
                </p>
              </div>
            </div>
            <StatusBadge tone="success" icon={ShieldCheck}>
              FDA-licensed
            </StatusBadge>
          </div>

          {store.meta?.description && (
            <p className="font-body text-body-md text-on-surface-variant">
              {store.meta.description}
            </p>
          )}

          <dl className="grid grid-cols-1 gap-gutter-sm border-t border-outline-variant pt-gutter-md sm:grid-cols-2">
            <div className="rounded-md bg-surface-container-low px-gutter-md py-gutter-sm">
              <dt className="flex items-center gap-1.5 font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                <Clock className="size-3.5" aria-hidden="true" />
                Operating hours
              </dt>
              <dd className="mt-0.5 font-body text-label-sm text-on-surface">
                {store.meta?.hours ?? 'Check directly with pharmacy'}
              </dd>
            </div>
            <div className="rounded-md bg-surface-container-low px-gutter-md py-gutter-sm">
              <dt className="flex items-center gap-1.5 font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                <Phone className="size-3.5" aria-hidden="true" />
                Contact
              </dt>
              <dd className="mt-0.5 font-mono text-mono-sm text-on-surface">
                {store.meta?.phone ?? 'Message via Medisina chat'}
              </dd>
            </div>
            {store.meta?.fdaLicense && (
              <div className="rounded-md bg-surface-container-low px-gutter-md py-gutter-sm sm:col-span-2">
                <dt className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  FDA License Reference
                </dt>
                <dd className="mt-0.5 font-mono text-mono-sm text-primary">
                  {store.meta.fdaLicense}
                </dd>
              </div>
            )}
          </dl>

          {store.meta?.services && store.meta.services.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {store.meta.services.map((service) => (
                <span
                  key={service}
                  className="rounded-full border border-outline-variant bg-surface-container px-2.5 py-1 font-label text-xs font-medium text-on-surface"
                >
                  {service}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Store Inventory Search & Filter */}
      <div className="card-surface flex flex-col gap-gutter-sm p-gutter-md">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 size-5 text-outline"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search medicines at ${store.name}…`}
            className="min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-low pl-11 pr-12 font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear store inventory search"
              className="absolute right-1 grid size-11 place-items-center rounded-md text-on-surface-variant hover:bg-surface-container"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-md border border-outline-variant bg-surface-container p-1">
          {([
            ['all', `All (${store.items.length})`],
            ['rx', `Rx (${rxCount})`],
            ['otc', `OTC (${otcCount})`],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={rxFilter === value}
              onClick={() => setRxFilter(value)}
              className={`min-h-[44px] rounded-sm font-label text-xs font-semibold transition-colors ${
                rxFilter === value
                  ? 'bg-surface-container-lowest text-primary shadow-[var(--shadow-xs)]'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Store Medicine Listings */}
      <section aria-label="Medicines currently sold" className="flex flex-col gap-gutter-md">
        <div className="flex items-baseline justify-between px-0.5">
          <h3 className="font-headline text-title-md text-on-surface">
            Currently selling
          </h3>
          <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
            {visibleItems.length} {visibleItems.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {visibleItems.length === 0 ? (
          <EmptyState
            icon={Pill}
            title="No matching items in this store"
            description="Try a different search or filter to see everything this botica carries."
          />
        ) : (
          visibleItems.map((item) => {
            const isConfirmed = item.status === 'confirmed';
            return (
              <article key={item.id} className="card-surface flex flex-col gap-gutter-md p-gutter-lg">
                <div className="flex items-center gap-gutter-md">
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
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-headline text-title-md text-on-surface">
                        {item.medName}
                      </h4>
                      <span
                        className={`rounded-sm px-2 py-0.5 font-label text-xs font-semibold ${
                          item.rxRequired
                            ? 'bg-primary-container text-on-primary-container'
                            : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        {item.rxRequired ? 'Rx' : 'OTC'}
                      </span>
                    </div>
                    <p className="mt-0.5 font-body text-label-sm text-on-surface-variant tabular-nums">
                      {item.stockCount} tabs · {item.statusLabel}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="money-amount text-headline-md text-primary">
                      {formatPrice(item.basePrice)}
                    </p>
                    <p className="font-body text-xs text-on-surface-variant">
                      {seniorDiscount ? 'est. -20%' : 'per tab'}
                    </p>
                  </div>
                </div>

                {isConfirmed ? (
                  <button
                    type="button"
                    disabled={item.stockCount === 0}
                    onClick={() => onPreorder(item)}
                    className="min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-55"
                  >
                    {item.stockCount === 0 ? 'Out of stock' : 'Pre-Order with Reseta'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={item.pingSent}
                    onClick={() => onPing(item)}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-primary/30 bg-surface-container-lowest font-label text-label-lg text-primary transition-colors hover:bg-primary-container disabled:opacity-60"
                  >
                    <MessageSquare className="size-4" aria-hidden="true" />
                    <span>{item.pingSent ? 'Ping sent · Awaiting reply' : 'Ping Pharmacist'}</span>
                  </button>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
};
