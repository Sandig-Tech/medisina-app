import React from 'react';
import { Info, LogOut, Store } from 'lucide-react';

export const PharmacistProfilePanel: React.FC<{
  profileName: string;
  pharmacyName: string;
  onLogout: () => void;
}> = ({ profileName, pharmacyName, onLogout }) => (
  <div role="tabpanel" className="flex max-w-xl flex-col gap-gutter-md">
    <section className="card-surface p-gutter-lg">
      <div className="flex items-center gap-gutter-md">
        <div className="grid size-14 shrink-0 place-items-center rounded-full bg-primary-container text-primary">
          <Store className="size-7" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="truncate font-headline text-headline-md text-on-surface">{pharmacyName}</h2>
          <p className="font-body text-body-md text-on-surface-variant">{profileName}</p>
        </div>
      </div>
    </section>

    <div className="flex items-start gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md text-on-surface-variant">
      <Info className="mt-0.5 size-4 shrink-0 text-outline" aria-hidden="true" />
      <p className="font-body text-label-sm">
        This account is linked to your botica. Inventory, orders, and receipts sync directly with the server.
      </p>
    </div>

    <button
      type="button"
      onClick={onLogout}
      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface transition-colors hover:bg-surface-container"
    >
      <LogOut className="size-4" aria-hidden="true" />
      <span>Sign out</span>
    </button>
  </div>
);
