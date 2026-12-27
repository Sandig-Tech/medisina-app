import React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface BottomNavigationItem<Key extends string> {
  id: Key;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

/** Floating frosted-pill bottom navigation inspired by clean wellness apps. */
export const BottomNavigation = <Key extends string>({
  ariaLabel,
  activeId,
  items,
  onSelect,
  className = '',
}: {
  ariaLabel: string;
  activeId: Key;
  items: readonly BottomNavigationItem<Key>[];
  onSelect: (id: Key) => void;
  className?: string;
}) => (
  <div
    className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(0.65rem+env(safe-area-inset-bottom))] ${className}`}
  >
    <nav
      aria-label={ariaLabel}
      className="pointer-events-auto grid w-full max-w-lg items-center gap-1 rounded-full border border-outline-variant/90 bg-surface-container-lowest/95 p-1.5 shadow-[var(--shadow-elevated)] backdrop-blur-md"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeId === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onSelect(item.id)}
            className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-full px-1 transition-all duration-150 ${
              isActive
                ? 'cta-mint-pill text-on-primary shadow-[var(--shadow-xs)]'
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
          >
            <span className="relative flex items-center justify-center">
              <Icon className="size-5" strokeWidth={isActive ? 2.25 : 1.9} aria-hidden="true" />
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute -right-2.5 -top-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 font-mono text-[12px] font-bold leading-none text-on-accent tabular-nums ring-2 ring-surface-container-lowest">
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              )}
            </span>
            <span
              className={`truncate font-label text-xs leading-tight ${
                isActive ? 'font-bold' : 'font-semibold'
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  </div>
);
