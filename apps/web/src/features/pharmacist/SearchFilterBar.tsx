import React, { useEffect, useRef, useState } from 'react';
import { SortOrder } from './types';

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

/** Unified search input with an embedded right-side filter popover (Sort + Status). */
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
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsFilterOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFilterOpen(false);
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
        <span
          className="material-symbols-outlined text-title-md text-on-surface-variant absolute left-3 pointer-events-none"
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className={`w-full min-h-[44px] pl-9 ${
            query ? 'pr-20' : 'pr-12'
          } rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface`}
        />
        <div className="absolute right-1 flex items-center gap-0.5">
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-DEFAULT text-on-surface-variant hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                close
              </span>
            </button>
          )}
          <button
            type="button"
            aria-expanded={isFilterOpen}
            aria-label={hasActiveFilter ? 'Toggle sort and status filters, filters active' : 'Toggle sort and status filters'}
            onClick={() => setIsFilterOpen((prev) => !prev)}
            className={`relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-DEFAULT transition-colors ${
              isFilterOpen || hasActiveFilter
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-container'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              tune
            </span>
            {hasActiveFilter && !isFilterOpen && (
              <>
                <span
                  className="absolute top-1 right-1 w-2 h-2 rounded-full bg-warning-container border border-primary"
                  aria-hidden="true"
                />
                <span className="sr-only">Filters active</span>
              </>
            )}
          </button>
        </div>
      </div>

      {isFilterOpen && (
        <div
          role="region"
          aria-label="Sort and status filters"
          className="absolute right-0 top-[calc(100%+6px)] z-20 w-72 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md shadow-lg flex flex-col gap-gutter-sm"
        >
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface-variant">Sort Order</span>
            <div className="grid grid-cols-2 gap-gutter-xs">
              {(['latest', 'oldest'] as const).map((order) => (
                <button
                  key={order}
                  type="button"
                  onClick={() => onSortChange(order)}
                  className={`min-h-[44px] px-gutter-sm rounded-DEFAULT font-label text-label-sm capitalize transition-colors ${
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

          <div className="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-sm">
            <span className="font-label text-label-sm text-on-surface-variant">Status</span>
            <div className="flex flex-wrap gap-gutter-xs">
              {statusOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onStatusChange(opt.value)}
                  className={`min-h-[44px] px-gutter-sm rounded-DEFAULT font-label text-label-sm transition-colors ${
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
