import React from 'react';
import { MessageSquareText, Store } from 'lucide-react';
import { StatusBadge } from '../shared/StatusBadge';

interface PharmacistHeaderProps {
  pharmacyName: string;
  live: boolean;
  smsFallbackActive: boolean;
  onToggleSmsFallback: () => void;
}

/** Non-sticky botica context bar displayed inside the workspace (avoids double sticky headers). */
export const PharmacistHeader: React.FC<PharmacistHeaderProps> = ({
  pharmacyName,
  live,
  smsFallbackActive,
  onToggleSmsFallback,
}) => (
  <div className="card-surface flex flex-wrap items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md">
    <div className="flex min-w-0 items-center gap-gutter-sm">
      <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary-container text-primary">
        <Store className="size-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <h1 className="truncate font-headline text-title-md text-on-surface">{pharmacyName}</h1>
        <p className="truncate font-body text-label-sm text-on-surface-variant">
          {live ? 'Synced with live backend' : 'Backend setup required'}
        </p>
      </div>
    </div>

    <div className="flex shrink-0 items-center gap-gutter-sm">
      <button
        type="button"
        aria-pressed={smsFallbackActive}
        onClick={onToggleSmsFallback}
        className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border px-gutter-md font-label text-label-sm whitespace-nowrap transition-colors ${
          smsFallbackActive
            ? 'border-warning/30 bg-warning-container text-on-warning-container'
            : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
        }`}
      >
        <MessageSquareText className="size-4 shrink-0" aria-hidden="true" />
        <span>{smsFallbackActive ? 'SMS Fallback Active' : 'SMS Ready'}</span>
      </button>
      <div className="hidden sm:block">
        <StatusBadge tone={live ? 'success' : 'warning'}>
          {live ? 'Live' : 'Setup required'}
        </StatusBadge>
      </div>
    </div>
  </div>
);
