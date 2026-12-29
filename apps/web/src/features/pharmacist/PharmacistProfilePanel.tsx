import React from 'react';

export const PharmacistProfilePanel: React.FC<{
  profileName: string;
  pharmacyName: string;
  onLogout: () => void;
}> = ({
  profileName,
  pharmacyName,
  onLogout,
}) => (
  <div id="nav-panel-profile" role="tabpanel" aria-labelledby="nav-profile" className="mt-gutter-lg flex flex-col gap-gutter-md">
    <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <div className="flex items-center gap-gutter-md">
        <div className="grid size-14 place-items-center rounded-full bg-primary-container text-primary">
          <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">storefront</span>
        </div>
        <div className="min-w-0">
          <h2 className="font-headline text-headline-md text-on-surface truncate">{pharmacyName}</h2>
          <p className="font-body text-label-sm text-on-surface-variant">{profileName}</p>
        </div>
      </div>
    </section>
    <p className="rounded-md bg-warning-container p-gutter-md font-body text-label-sm text-on-warning-container">This account is linked to your botica. Inventory, orders, and receipts are stored on the server.</p>
    <button type="button" onClick={onLogout} className="min-h-[48px] rounded-md border border-outline-variant font-label text-label-lg text-on-surface">Sign out</button>
  </div>
);
