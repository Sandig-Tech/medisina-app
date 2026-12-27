import React from 'react';

export const CardSkeletonList: React.FC<{ count?: number; label?: string }> = ({
  count = 3,
  label = 'Loading…',
}) => (
  <div role="status" aria-live="polite" className="flex flex-col gap-gutter-md">
    <span className="sr-only">{label}</span>
    {Array.from({ length: count }).map((_, index) => (
      <div
        key={index}
        aria-hidden="true"
        className="card-surface flex flex-col gap-gutter-sm p-gutter-lg"
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex flex-1 flex-col gap-2">
            <div className="skeleton-pulse h-4 w-2/5 rounded-sm" />
            <div className="skeleton-pulse h-3.5 w-3/5 rounded-sm" />
          </div>
          <div className="skeleton-pulse h-6 w-20 rounded-full" />
        </div>
        <div className="skeleton-pulse mt-1 h-12 w-full rounded-md" />
        <div className="skeleton-pulse h-11 w-full rounded-md" />
      </div>
    ))}
  </div>
);
