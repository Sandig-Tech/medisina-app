import React from 'react';

export interface BottomNavigationItem<Key extends string> {
  id: Key;
  label: string;
  icon: string;
  badge?: number;
}

export const BottomNavigation = <Key extends string>({
  ariaLabel,
  activeId,
  items,
  onSelect,
}: {
  ariaLabel: string;
  activeId: Key;
  items: readonly BottomNavigationItem<Key>[];
  onSelect: (id: Key) => void;
}) => (
  <nav aria-label={ariaLabel} className="fixed inset-x-0 bottom-0 z-30 grid border-t border-outline-variant bg-surface-container-lowest/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(20,35,90,0.06)] backdrop-blur" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
    {items.map((item) => (
      <button
        key={item.id}
        type="button"
        id={`nav-${item.id}`}
        aria-current={activeId === item.id ? 'page' : undefined}
        onClick={() => onSelect(item.id)}
        className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-0.5 ${activeId === item.id ? 'text-primary' : 'text-on-surface-variant'}`}
      >
        {activeId === item.id && (
          <span className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-primary" aria-hidden="true" />
        )}
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">{item.icon}</span>
        <span className={`font-label text-[10px] leading-tight ${activeId === item.id ? 'font-semibold' : ''}`}>{item.label}</span>
        {item.badge !== undefined && item.badge > 0 && (
          <span className="absolute right-[18%] top-1 min-w-4 rounded-full bg-error px-1 text-center font-mono text-[9px] leading-4 text-on-error">{item.badge > 9 ? '9+' : item.badge}</span>
        )}
      </button>
    ))}
  </nav>
);
