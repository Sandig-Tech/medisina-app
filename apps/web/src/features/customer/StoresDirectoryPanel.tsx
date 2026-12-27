import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Clock,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import type { StockItem } from '../../store/medisinaStore';
import { EmptyState } from '../shared/EmptyState';
import { StatusBadge } from '../shared/StatusBadge';

export interface StoreMeta {
  hours?: string;
  phone?: string;
  fdaLicense?: string;
  services?: string[];
  description?: string;
}

export interface DerivedStore {
  id: string;
  name: string;
  addressLabel: string;
  items: StockItem[];
  confirmedCount: number;
  latestLabel: string;
  meta?: StoreMeta;
}

export function deriveStores(
  stockItems: StockItem[],
  storeMetaMap?: Record<string, StoreMeta>
): DerivedStore[] {
  const byId = new Map<string, DerivedStore>();
  for (const item of stockItems) {
    const existing = byId.get(item.boticaId);
    if (existing) {
      existing.items.push(item);
      if (item.status === 'confirmed') existing.confirmedCount += 1;
    } else {
      byId.set(item.boticaId, {
        id: item.boticaId,
        name: item.boticaName,
        addressLabel: item.addressLabel,
        items: [item],
        confirmedCount: item.status === 'confirmed' ? 1 : 0,
        latestLabel: item.statusLabel,
        meta: storeMetaMap?.[item.boticaId],
      });
    }
  }
  return Array.from(byId.values());
}

interface StoresDirectoryPanelProps {
  stores: DerivedStore[];
  onOpenStore: (storeId: string) => void;
}

export const StoresDirectoryPanel: React.FC<StoresDirectoryPanelProps> = ({
  stores,
  onOpenStore,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stores;
    return stores.filter(
      (store) =>
        store.name.toLowerCase().includes(q) ||
        store.addressLabel.toLowerCase().includes(q) ||
        store.items.some((item) => item.medName.toLowerCase().includes(q))
    );
  }, [stores, query]);

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="card-surface p-gutter-md">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 size-5 text-outline"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search botica name, area, or medicine…"
            aria-label="Search stores"
            className="min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-low pl-11 pr-12 font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear store search"
              className="absolute right-1 grid size-11 place-items-center rounded-md text-on-surface-variant hover:bg-surface-container"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-baseline justify-between px-0.5">
        <h2 className="font-headline text-title-md text-on-surface">Partner Boticas</h2>
        <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'store' : 'stores'}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Store}
          title="No stores found"
          description="Try another botica name or clear your search."
        />
      ) : (
        <div className="flex flex-col gap-gutter-md">
          {filtered.map((store) => (
            <button
              key={store.id}
              type="button"
              onClick={() => onOpenStore(store.id)}
              className="card-surface flex w-full flex-col gap-gutter-md p-gutter-lg text-left transition-colors hover:border-primary/40 hover:bg-surface-container-low"
            >
              <div className="flex items-start justify-between gap-gutter-sm">
                <div className="flex min-w-0 items-start gap-gutter-sm">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-container text-primary">
                    <Store className="size-6" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-headline text-title-md text-on-surface">
                      {store.name}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1 font-body text-label-sm text-on-surface-variant">
                      <MapPin className="size-3.5 shrink-0 text-outline" aria-hidden="true" />
                      <span className="truncate">{store.addressLabel}</span>
                    </p>
                  </div>
                </div>
                <StatusBadge tone="success" icon={ShieldCheck}>
                  Verified
                </StatusBadge>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-body text-label-sm text-on-surface-variant">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Package className="size-4 text-primary" aria-hidden="true" />
                  {store.items.length} {store.items.length === 1 ? 'medicine' : 'medicines'} listed
                </span>
                {store.meta?.hours && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-4 text-outline" aria-hidden="true" />
                    {store.meta.hours}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-outline-variant pt-gutter-sm">
                <span className="font-body text-xs text-on-surface-variant">
                  {store.latestLabel}
                </span>
                <span className="inline-flex items-center gap-1 font-label text-label-sm text-primary">
                  Open store
                  <ChevronRight className="size-4" aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
