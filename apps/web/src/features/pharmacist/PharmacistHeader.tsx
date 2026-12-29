import React from 'react';

interface PharmacistHeaderProps {
  /** Pharmacy name from GET /me (falls back to "Botica" when unlinked). */
  pharmacyName: string;
  /** false when Supabase env vars are missing — the header labels it honestly. */
  live: boolean;
  smsFallbackActive: boolean;
  onToggleSmsFallback: () => void;
}

/** Pharmacy identity header with explicit backend status and interactive SMS fallback toggle. */
export const PharmacistHeader: React.FC<PharmacistHeaderProps> = ({
  pharmacyName,
  live,
  smsFallbackActive,
  onToggleSmsFallback,
}) => (
  <header className="sticky top-0 z-10 bg-surface-container-lowest border-b border-outline-variant px-page-margin py-gutter-md flex items-center justify-between gap-gutter-sm">
    <div className="flex items-center gap-gutter-sm min-w-0">
      <div className="w-9 h-9 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
        <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
          medication
        </span>
      </div>
      <div className="min-w-0">
        <h1 className="font-headline text-title-md text-on-surface truncate">
          {pharmacyName}
        </h1>
        <p className="font-mono text-mono-sm text-on-surface-variant truncate">
          {live ? 'Connected to Server' : 'Unable to connect the server'}
        </p>
      </div>
    </div>

    <div className="flex items-center gap-gutter-xs shrink-0">
      <button
        type="button"
        aria-pressed={smsFallbackActive}
        onClick={onToggleSmsFallback}
        className={`inline-flex items-center gap-1 min-h-[36px] px-gutter-sm py-gutter-xs rounded-DEFAULT font-label text-label-sm whitespace-nowrap transition-colors duration-state-change ease-state-change ${
          smsFallbackActive
            ? 'bg-warning-container text-on-warning-container'
            : 'bg-surface-container text-on-surface border border-outline-variant hover:bg-surface-container-high'
        }`}
      >
        <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
          sms
        </span>
        <span>{smsFallbackActive ? 'SMS Fallback Active' : 'SMS Ready'}</span>
      </button>
      <span className={`hidden sm:inline-flex shrink-0 rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm ${live ? 'bg-success-container text-on-success-container' : 'bg-warning-container text-on-warning-container'}`}>
        {live ? 'Online' : 'Setup required'}
      </span>
    </div>
  </header>
);
