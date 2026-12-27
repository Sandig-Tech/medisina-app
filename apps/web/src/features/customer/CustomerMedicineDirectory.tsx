import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Globe2,
  Info,
  Search,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import type { StockItem } from '../../store/medisinaStore';
import {
  MEDICINE_CATEGORIES,
  WORLD_MEDICINE_CATALOG,
  type WorldMedicineEntry,
} from './medicineCatalog';
import { StatusBadge } from '../shared/StatusBadge';
import { EmptyState } from '../shared/EmptyState';

interface CustomerMedicineDirectoryProps {
  stockItems: StockItem[];
  onFindInStock: (genericName: string) => void;
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const containsWord = (haystack: string, word: string) =>
  new RegExp(`\\b${escapeRegex(word)}\\b`, 'i').test(haystack);

const matchesStock = (entry: WorldMedicineEntry, stockItems: StockItem[]) => {
  const name = entry.genericName.toLowerCase();
  const isCombo = name.includes('+');
  const comboParts = isCombo
    ? name.split('+').map((part) => part.trim().split(/[\s(]/)[0]).filter((p) => p.length >= 3)
    : [];
  const isOrs = entry.id === 'w-ors';

  return stockItems.filter((item) => {
    const haystack = `${item.medName} ${item.genericName ?? ''} ${item.brandName ?? ''}`.toLowerCase();
    if (isOrs) {
      return (
        containsWord(haystack, 'ors') ||
        haystack.includes('oral rehydration') ||
        entry.commonBrands.some((brand) => containsWord(haystack, brand.toLowerCase()))
      );
    }
    if (isCombo) {
      const hasAllParts = comboParts.every((part) => haystack.includes(part));
      const hasComboBrand = entry.commonBrands.some((brand) =>
        haystack.includes(brand.toLowerCase())
      );
      return hasAllParts || hasComboBrand;
    }
    const baseGeneric = name.split(/[\s(]/)[0];
    if (containsWord(haystack, baseGeneric)) {
      // Avoid matching a plain drug against a combo product listing (e.g. Amoxicillin vs Co-Amoxiclav)
      if (haystack.includes('clav') && entry.id === 'w-amox') return false;
      return true;
    }
    return entry.commonBrands.some((brand) => containsWord(haystack, brand.toLowerCase()));
  });
};

export const CustomerMedicineDirectory: React.FC<CustomerMedicineDirectoryProps> = ({
  stockItems,
  onFindInStock,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [onlyNearby, setOnlyNearby] = useState(false);

  const enriched = useMemo(
    () =>
      WORLD_MEDICINE_CATALOG.map((entry) => ({
        entry,
        matchingStock: matchesStock(entry, stockItems),
      })),
    [stockItems]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter(({ entry, matchingStock }) => {
      if (category !== 'All' && entry.category !== category) return false;
      if (onlyNearby && matchingStock.length === 0) return false;
      if (!q) return true;
      return (
        entry.genericName.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        entry.commonBrands.some((brand) => brand.toLowerCase().includes(q)) ||
        entry.strengths.toLowerCase().includes(q)
      );
    });
  }, [enriched, query, category, onlyNearby]);

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Honest reference scope notice */}
      <div className="flex items-start gap-2.5 rounded-lg border border-primary/20 bg-primary-container/45 px-gutter-md py-gutter-sm text-on-primary-container">
        <Globe2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p className="font-body text-xs leading-relaxed">
          <strong className="font-semibold">Market Medicine Index</strong> (WHO Essential &amp; PNDF-informed starter directory of {WORLD_MEDICINE_CATALOG.length} widely marketed medicines). Matching nearby stock highlights automatically. Full global database sync connects via FDA/RxNorm APIs on the backend.
        </p>
      </div>

      {/* Search & filter controls */}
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
            placeholder="Search global generic, brand, or category…"
            aria-label="Search world medicine directory"
            className="min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-low pl-11 pr-12 font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear directory search"
              className="absolute right-1 grid size-11 place-items-center rounded-md text-on-surface-variant hover:bg-surface-container"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by category">
          {MEDICINE_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(cat)}
                className={`min-h-[44px] shrink-0 rounded-full border px-gutter-md font-label text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-gutter-sm border-t border-outline-variant pt-2">
          <span className="font-label text-label-sm text-on-surface">
            Only show medicines stocked nearby right now
          </span>
          <input
            type="checkbox"
            checked={onlyNearby}
            onChange={(event) => setOnlyNearby(event.target.checked)}
            className="size-4 accent-primary"
          />
        </label>
      </div>

      {/* Results summary */}
      <div className="flex items-baseline justify-between px-0.5">
        <h2 className="font-headline text-title-md text-on-surface">Market Index</h2>
        <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'medicine' : 'medicines'}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Globe2}
          title="No medicines matched"
          description="Try another generic or brand name, or turn off the nearby-stock filter."
        />
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          {filtered.map(({ entry, matchingStock }) => {
            const hasNearby = matchingStock.length > 0;
            const isControlled = entry.rxClass === 'Controlled';
            return (
              <article key={entry.id} className="card-surface flex flex-col gap-gutter-sm p-gutter-md sm:p-gutter-lg">
                <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-headline text-title-md text-on-surface">
                        {entry.genericName}
                      </h3>
                      <span
                        className={`rounded-sm px-2 py-0.5 font-label text-xs font-semibold ${
                          isControlled
                            ? 'bg-error-container text-on-error-container'
                            : entry.rxClass === 'Rx'
                              ? 'bg-primary-container text-on-primary-container'
                              : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        {isControlled ? 'S-2 Controlled' : entry.rxClass}
                      </span>
                    </div>
                    <p className="mt-0.5 font-body text-label-sm text-on-surface-variant">
                      Brands: {entry.commonBrands.join(', ')}
                    </p>
                  </div>

                  {hasNearby ? (
                    <StatusBadge tone="success" icon={ShieldCheck}>
                      Available nearby ({matchingStock.length})
                    </StatusBadge>
                  ) : isControlled ? (
                    <StatusBadge tone="error" icon={AlertTriangle}>
                      Restricted
                    </StatusBadge>
                  ) : (
                    <StatusBadge
                      tone={entry.marketStatus === 'In PH market' ? 'primary' : 'warning'}
                      icon={Info}
                    >
                      {entry.marketStatus}
                    </StatusBadge>
                  )}
                </div>

                <p className="font-body text-body-md text-on-surface">{entry.note}</p>

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
                  <p className="font-body text-xs text-on-surface-variant">
                    {entry.category} · {entry.form} · {entry.strengths}
                  </p>
                  {hasNearby && (
                    <button
                      type="button"
                      onClick={() => onFindInStock(entry.genericName.split(' ')[0])}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-primary px-gutter-md font-label text-label-sm text-on-primary transition-colors hover:bg-primary-hover"
                    >
                      <Store className="size-4" aria-hidden="true" />
                      <span>View live stock</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
