import React from 'react';
import type { ResetaOrder } from '../../store/medisinaStore';

interface HomePanelProps {
  name: string;
  searchQuery: string;
  activeOrder?: ResetaOrder;
  onSearchChange: (query: string) => void;
  onOpenMedicines: () => void;
  onOpenOrders: () => void;
}

export const HomePanel: React.FC<HomePanelProps> = ({
  name,
  searchQuery,
  activeOrder,
  onSearchChange,
  onOpenMedicines,
  onOpenOrders,
}) => (
  <div id="nav-panel-home" role="tabpanel" aria-labelledby="nav-home" className="flex flex-col gap-gutter-lg">
    <div>
      <p className="font-body text-body-md text-on-surface-variant">Medicine and pharmacy listings</p>
      <h2 className="mt-1 font-display text-headline-lg text-on-surface">Good day, {name.split(' ')[0]}</h2>
    </div>

    <form
      className="flex gap-gutter-sm"
      onSubmit={(event) => {
        event.preventDefault();
        onOpenMedicines();
      }}
    >
      <label className="sr-only" htmlFor="home-medicine-search">Search medicines</label>
      <input
        id="home-medicine-search"
        value={searchQuery}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder="Search medicine or brand"
        className="min-h-[48px] min-w-0 flex-1 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant"
      />
      <button type="submit" aria-label="Search medicines" className="grid size-12 shrink-0 place-items-center rounded-md bg-primary text-on-primary">
        <span className="material-symbols-outlined" aria-hidden="true">search</span>
      </button>
    </form>

    {activeOrder && (
      <button
        type="button"
        onClick={onOpenOrders}
        className="w-full rounded-lg border border-primary/20 bg-primary-container p-gutter-md text-left text-on-primary-container"
      >
        <span className="font-label text-label-sm uppercase tracking-wide">Your latest order</span>
        <span className="mt-1 block font-headline text-title-md">{activeOrder.orderNumber} · {activeOrder.shortMed}</span>
        <span className="mt-1 block font-body text-label-sm">Open your order history for details</span>
      </button>
    )}

  </div>
);
