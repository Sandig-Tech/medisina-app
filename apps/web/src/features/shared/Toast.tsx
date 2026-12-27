import React from 'react';
import { CheckCircle2 } from 'lucide-react';

/** Accessible floating toast positioned safely above mobile bottom navigation. */
export const Toast: React.FC<{ message: string | null }> = ({ message }) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-fade-up pointer-events-none fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-gutter-sm rounded-lg bg-inverse-surface px-gutter-lg py-gutter-md text-inverse-on-surface shadow-[var(--shadow-elevated)] lg:bottom-6"
    >
      <CheckCircle2 className="size-5 shrink-0 text-secondary-container" aria-hidden="true" />
      <span className="font-label text-label-sm leading-snug">{message}</span>
    </div>
  );
};
