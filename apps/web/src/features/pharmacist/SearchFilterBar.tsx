import React, { useEffect, useRef, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { SortOrder } from './types';

interface StatusOption<T extends string> {
  value: T;
  label: string;
}

interface SearchFilterBarProps<T extends string> {
  query: string;
  onQueryChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  sortOrder: SortOrder;
  onSortChange: (sort: SortOrder) => void;
  defaultSort?: SortOrder;
  statusFilter: T;
  onStatusChange: (status: T) => void;
  statusOptions: readonly StatusOption<T>[];
}

/** Unified search input with an accessible right-side filter popover (Sort + Status). */
export function SearchFilterBar<T extends string>({
  query,
  onQueryChange,
  placeholder,
  ariaLabel,
  sortOrder,
  onSortChange,
  defaultSort = 'latest',
  statusFilter,
  onStatusChange,
  statusOptions,
}: SearchFilterBarProps<T>) {
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const hasActiveFilter = statusFilter !== 'all' || sortOrder !== defaultSort;

  useEffect(() => {
    if (!isFilterOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsFilterOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isFilterOpen]);

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3.5 size-5 text-outline"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className={`min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-11 ${
            query ? 'pr-24' : 'pr-14'
          } font-body text-body-md text-on-surface transition-colors focus:border-primary`}
        />
        <div className="absolute right-1 flex items-center gap-0.5">
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
              className="grid size-11 place-items-center rounded-md text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            aria-expanded={isFilterOpen}
            aria-label="Toggle sort and status filters"
            onClick={() => setIsFilterOpen((prev) => !prev)}
            className={`relative grid size-11 place-items-center rounded-md transition-colors ${
              isFilterOpen || hasActiveFilter
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            {hasActiveFilter && !isFilterOpen && (
              <span
                className="absolute right-2 top-2 size-2 rounded-full bg-warning-container ring-1 ring-primary"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </div>

      {isFilterOpen && (
        <div
          role="region"
          aria-label="Sort and status filters"
          className="animate-fade-up absolute right-0 top-[calc(100%+8px)] z-20 flex w-72 flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-[var(--shadow-elevated)]"
        >
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Sort order
            </span>
            <div className="grid grid-cols-2 gap-gutter-xs">
              {(['latest', 'oldest'] as const).map((order) => (
                <button
                  key={order}
                  type="button"
                  onClick={() => onSortChange(order)}
                  className={`min-h-[44px] rounded-md font-label text-label-sm capitalize transition-colors ${
                    sortOrder === order
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  {order}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5 border-t border-outline-variant pt-gutter-sm">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Status
            </span>
            <div className="flex flex-wrap gap-gutter-xs">
              {statusOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onStatusChange(opt.value)}
                  className={`min-h-[44px] rounded-md px-gutter-md font-label text-label-sm transition-colors ${
                    statusFilter === opt.value
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
