import React from 'react';

interface DriverHeaderProps {
  name: string;
  deliveryStep?: number;
}

export const DriverHeader: React.FC<DriverHeaderProps> = ({ name, deliveryStep }) => (
  <header className="sticky top-0 z-10 bg-surface-container-lowest border-b border-outline-variant px-page-margin py-gutter-md flex items-center justify-between gap-gutter-sm">
    <div className="flex items-center gap-gutter-sm min-w-0">
      <div className="w-9 h-9 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
        <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
          two_wheeler
        </span>
      </div>
      <div className="min-w-0">
        <h2 className="font-headline text-title-md text-on-surface truncate">
          {name} · Rider
        </h2>
        <p className="font-body text-label-sm text-on-surface-variant truncate">
          Delivery queue and assigned orders
        </p>
      </div>
    </div>
    <span
      role="status"
      className="shrink-0 inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap"
    >
      <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
        route
      </span>
      <span>{deliveryStep === undefined ? 'Queue' : deliveryStep === 4 ? 'Shift Ready' : 'On Run'}</span>
    </span>
  </header>
);
