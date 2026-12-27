import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface DialogProps {
  open?: boolean;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  closeLabel?: string;
  maxWidthClass?: string;
  disableClose?: boolean;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Shared accessible modal / bottom-sheet container.
 * Slides up from the bottom on phones and centers on tablets/desktops.
 * Stores callbacks in refs so re-renders inside the dialog never steal focus.
 */
export const Dialog: React.FC<DialogProps> = ({
  open = true,
  title,
  subtitle,
  eyebrow,
  closeLabel = 'Close dialog',
  maxWidthClass = 'max-w-md',
  disableClose = false,
  onClose,
  footer,
  children,
}) => {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    disableCloseRef.current = disableClose;
  }, [disableClose]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const panel = panelRef.current;
    if (panel) {
      const firstFocusable = panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      firstFocusable?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !disableCloseRef.current) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key === 'Tab' && panel) {
        const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={() => {
        if (!disableCloseRef.current) onCloseRef.current();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-gutter-lg"
    >
      <div
        ref={panelRef}
        onClick={(event) => event.stopPropagation()}
        className={`animate-fade-up flex max-h-[92dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-xl border border-outline-variant bg-surface-container-lowest shadow-[var(--shadow-sheet)] sm:rounded-xl`}
      >
        <div className="flex shrink-0 items-start justify-between gap-gutter-md border-b border-outline-variant bg-surface-container-lowest px-gutter-lg py-gutter-md">
          <div className="min-w-0">
            {eyebrow && (
              <p className="font-mono text-mono-sm uppercase tracking-wider text-primary">
                {eyebrow}
              </p>
            )}
            <h2
              id={titleId}
              className="font-headline text-headline-md leading-tight text-on-surface"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 font-body text-label-sm text-on-surface-variant">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={disableClose}
            onClick={() => onCloseRef.current()}
            aria-label={closeLabel}
            className="grid size-11 shrink-0 place-items-center rounded-md border border-outline-variant bg-surface-container-lowest text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface disabled:opacity-50"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-gutter-lg py-gutter-lg">
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-outline-variant bg-surface-container-lowest px-gutter-lg py-gutter-md pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-gutter-md">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
