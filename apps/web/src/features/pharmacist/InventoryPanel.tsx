import React, { useMemo, useState } from 'react';
import { StockItem } from '../../store/medisinaStore';
import { SignedImage } from '../shared/SignedImage';
import { motion } from 'motion/react';
import { enterMotion } from '../../lib/motion';

interface InventoryPanelProps {
  items: StockItem[];
  searchQuery: string;
  loading: boolean;
  onSearchChange: (value: string) => void;
  onOpenAddStock: () => void;
  onAdjustCount: (stockId: string, delta: number) => void;
}

/** Botica inventory with API-backed medicine search and quantity controls. */
export const InventoryPanel: React.FC<InventoryPanelProps> = ({
  items,
  searchQuery,
  loading,
  onSearchChange,
  onOpenAddStock,
  onAdjustCount,
}) => {
  const [sortBy, setSortBy] = useState<'name' | 'price' | 'stock'>('name');
  const sortedItems = useMemo(() => [...items].sort((a, b) => {
    if (sortBy === 'price') return a.basePrice - b.basePrice;
    if (sortBy === 'stock') return a.stockCount - b.stockCount;
    return a.medName.localeCompare(b.medName);
  }), [items, sortBy]);

  return (
  <div id="nav-panel-inventory" role="tabpanel" aria-labelledby="nav-inventory" className="mt-gutter-lg flex flex-col gap-gutter-md">
    <h2 className="font-headline text-headline-md text-on-surface">Inventory</h2>
    <div className="flex flex-wrap items-center gap-gutter-sm">
      <button
        type="button"
        onClick={onOpenAddStock}
        className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md rounded-md bg-primary text-on-primary font-label text-label-sm whitespace-nowrap shrink-0 hover:bg-primary/90 transition-colors"
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          add
        </span>
        <span>Add Stock</span>
      </button>

      <div className="relative flex-1 min-w-[160px] flex items-center">
        <span
          className="material-symbols-outlined text-title-md text-on-surface-variant absolute left-3 pointer-events-none"
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search generic or brand..."
          aria-label="Search inventory by generic or brand name"
          className="w-full min-h-[44px] pl-9 pr-9 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear inventory search"
            className="absolute right-1 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-DEFAULT text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        )}
      </div>
    </div>

    <label className="flex items-center gap-gutter-sm font-label text-label-sm text-on-surface-variant">
      Sort inventory
      <select aria-label="Sort inventory" value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} className="min-h-[40px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm text-on-surface">
        <option value="name">Name</option>
        <option value="price">Price: low to high</option>
        <option value="stock">Stock: low to high</option>
      </select>
    </label>

    {loading ? (
      <p role="status" className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
        Searching your botica&apos;s inventory…
      </p>
    ) : items.length === 0 ? (
      <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
        <span
          className="material-symbols-outlined text-headline-lg text-on-surface-variant"
          aria-hidden="true"
        >
          inventory_2
        </span>
        <p className="font-headline text-title-md text-on-surface">
          {searchQuery.trim() ? 'No matching stock items' : 'Your inventory is empty'}
        </p>
        <p className="font-body text-body-md text-on-surface-variant">
          {searchQuery.trim()
            ? 'Try a different medicine name or clear the search.'
            : 'Add your first medicine to make it available to customers.'}
        </p>
      </div>
    ) : (
      <div className="grid grid-cols-1 gap-gutter-sm">
        {sortedItems.map((item) => {
          return (
            <motion.article {...enterMotion}
              key={item.id}
              className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex items-center justify-between gap-gutter-sm"
            >
              <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
                {item.photoUrl ? (
                  <SignedImage
                    path={item.photoUrl}
                    alt={item.medName}
                    className="w-12 h-12 rounded-DEFAULT object-cover shrink-0 border border-outline-variant"
                    fallback={
                      <div className="w-12 h-12 rounded-DEFAULT bg-surface-container text-on-surface-variant flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                          image
                        </span>
                      </div>
                    }
                  />
                ) : (
                  <div className="w-12 h-12 rounded-DEFAULT bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      inventory_2
                    </span>
                  </div>
                )}

                <div className="min-w-0 flex-1 flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <span className="px-gutter-xs py-0.5 rounded-sm bg-surface-container border border-outline-variant font-mono text-mono-sm text-on-surface">
                      {item.stockCode}
                    </span>
                    <span
                      className={`px-gutter-xs py-0.5 rounded-sm font-label text-label-sm ${
                        item.status === 'confirmed'
                          ? 'bg-primary text-on-primary'
                          : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {item.statusLabel}
                    </span>
                  </div>

                  <h3 className="font-headline text-title-md text-on-surface truncate">
                    {item.medName}
                  </h3>

                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="money-amount text-mono-md text-on-surface">
                      ₱{item.basePrice.toFixed(2)}
                    </span>
                    <span className="font-body text-label-sm text-on-surface-variant truncate">
                      {item.dosageForm ?? 'Tablet'} · {item.rxRequired ? 'Rx' : 'OTC'}
                      {item.expiryDate ? ` · Exp ${item.expiryDate}` : ''}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="flex items-center gap-gutter-xs shrink-0 bg-surface-container-low border border-outline-variant rounded-md p-1"
                aria-label={`Quantity stepper for ${item.medName}`}
              >
                <button
                  type="button"
                  onClick={() => onAdjustCount(item.id, -1)}
                  aria-label={`Decrease ${item.medName} stock`}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    remove
                  </span>
                </button>
                <span className="min-w-[32px] text-center font-mono text-mono-md text-on-surface tabular-nums">
                  {item.stockCount}
                </span>
                <button
                  type="button"
                  onClick={() => onAdjustCount(item.id, 1)}
                  aria-label={`Increase ${item.medName} stock`}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-DEFAULT bg-primary text-on-primary hover:bg-primary/90 transition-colors"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    add
                  </span>
                </button>
              </div>
            </motion.article>
          );
        })}
      </div>
    )}
  </div>
  );
};
