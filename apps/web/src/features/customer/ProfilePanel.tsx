import React, { useEffect, useMemo, useState } from 'react';
import type { CustomerProfile, ResetaOrder } from '../../store/medisinaStore';
import type { PillReminder } from '../../store/types';
import { displayOrderNumber } from '../../store/mappers';
import { AnimatePresence, motion } from 'motion/react';
import { enterMotion, overlayMotion, sheetMotion } from '../../lib/motion';

type ProfileSection = 'details' | 'orders' | 'reminders';
type OrderFilter = 'recent' | 'completed' | 'not-completed';

const orderStatus = (order: ResetaOrder) => {
  if (order.rxStatus === 'rejected') return 'Not completed';
  if (order.deliveryStep === 4 && order.confirmationMethod === 'app' && order.confirmedAt) {
    return `Delivered · confirmed in app · ${new Date(order.confirmedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  }
  if (order.deliveryStep === 4 && order.confirmedAt) {
    return `Delivered · PIN verified · ${new Date(order.confirmedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  }
  if (order.deliveryStep === 4) return 'Completed';
  if (order.rxStatus === 'needs_verification') return 'Awaiting pharmacy review';
  if (order.deliveryStep === 3) return 'Rider in transit';
  if (order.deliveryStep === 2) return 'Picked up';
  return 'Preparing delivery';
};

/** The one thing the customer should do or expect next for this order. */
const nextAction = (order: ResetaOrder) => {
  if (order.rxStatus === 'rejected') return 'Contact the pharmacy about this order.';
  if (order.deliveryStep === 4) return 'Nothing else to do. Keep your receipt for your records.';
  if (order.rxStatus === 'needs_verification') return 'The pharmacy is reviewing your prescription. You do not need to do anything yet.';
  if (order.deliveryStep === 3) return 'Your rider is on the way. Have your 4-digit pickup PIN ready for handoff.';
  if (order.deliveryStep === 2) return 'Your rider has your order and is heading to you.';
  return 'Waiting for a driver to accept your order.';
};

export const ProfilePanel: React.FC<{
  profile: CustomerProfile;
  orders: ResetaOrder[];
  initialSection?: ProfileSection;
  onSectionChange?: (section: ProfileSection) => void;
  onSave: (profile: CustomerProfile) => void;
  onLogout: () => void;
  reminders: PillReminder[];
  onAddReminder: (input: { medName: string; schedule: string }) => Promise<void>;
  onMarkReminderTaken: (id: string) => Promise<void>;
  onSnoozeReminder: (id: string) => Promise<void>;
  onToast: (message: string) => void;
}> = ({
  profile,
  orders,
  initialSection = 'details',
  onSectionChange,
  onSave,
  onLogout,
  reminders,
  onAddReminder,
  onMarkReminderTaken,
  onSnoozeReminder,
  onToast,
}) => {
  const [section, setSection] = useState<ProfileSection>(initialSection);
  const [filter, setFilter] = useState<OrderFilter>('recent');
  const [reminderMedName, setReminderMedName] = useState('');
  const [reminderCustomName, setReminderCustomName] = useState('');
  const [reminderSchedule, setReminderSchedule] = useState('');

  // Offer the customer's own medicine names, with free text as fallback.
  const medicineOptions = useMemo(
    () => [...new Set(orders.map((order) => order.shortMed).filter(Boolean))],
    [orders]
  );
  const [draft, setDraft] = useState(profile);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<ResetaOrder | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => setDraft(profile), [profile]);
  useEffect(() => setSection(initialSection), [initialSection]);
  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  const visibleOrders = useMemo(() => orders.filter((order) => {
    if (filter === 'completed') return order.deliveryStep === 4;
    if (filter === 'not-completed') return order.rxStatus === 'rejected';
    return order.deliveryStep !== 4 && order.rxStatus !== 'rejected';
  }), [filter, orders]);

  const update = (key: keyof CustomerProfile, value: string) => {
    setSaved(false);
    setDraft((previous) => ({ ...previous, [key]: value }));
  };

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-lg">
      <div className="grid grid-cols-3 gap-gutter-xs rounded-md border border-outline-variant bg-surface-container p-gutter-xs" role="tablist" aria-label="Profile sections">
        {([
          ['details', 'My profile'],
          ['orders', 'Orders'],
          ['reminders', 'Reminders'],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={section === id} onClick={() => { setSection(id); onSectionChange?.(id); }} className={`min-h-[44px] rounded-DEFAULT font-label text-label-sm ${section === id ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-lowest'}`}>
            {label}{id === 'orders' ? ` (${orders.length})` : ''}
          </button>
        ))}
      </div>

      {section === 'details' ? (
        <form
          className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg"
          onSubmit={(event) => {
            event.preventDefault();
            onSave(draft);
            setSaved(true);
          }}
        >
          <div className="flex items-center gap-gutter-md">
            <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-primary-container text-primary">
              {photoPreview ? <img src={photoPreview} alt="Profile preview" className="size-full object-cover" /> : <span className="material-symbols-outlined text-[32px]" aria-hidden="true">person</span>}
            </div>
            <label className="font-label text-label-sm text-primary">
              Add profile photo
              <input type="file" accept="image/*" className="mt-1 block max-w-full text-label-sm text-on-surface-variant" onChange={(event) => {
                const file = event.target.files?.[0];
                if (file && file.type.startsWith('image/')) {
                  setPhotoPreview(URL.createObjectURL(file));
                }
              }} />
              <span className="mt-1 block font-body text-label-sm text-on-surface-variant">Preview only. The photo is not uploaded.</span>
            </label>
          </div>

          <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
            Full name
            <input required value={draft.name} onChange={(event) => update('name', event.target.value)} autoComplete="name" className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface" />
          </label>
          <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
            Caregiver or recipient
            <input value={draft.caregiverName} onChange={(event) => update('caregiverName', event.target.value)} className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface" />
          </label>
          <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
            Phone number
            <input type="tel" value={draft.phone} onChange={(event) => update('phone', event.target.value)} autoComplete="tel" className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface" />
          </label>
          <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
            Delivery address
            <input value={draft.address} onChange={(event) => update('address', event.target.value)} autoComplete="street-address" className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface" />
          </label>
          <p className="rounded-md bg-warning-container p-gutter-sm font-body text-label-sm text-on-warning-container">Profile details save to your account. Do not enter real health or identity information.</p>
          <button type="submit" className="min-h-[48px] rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary">Save profile</button>
          {saved && <p role="status" className="font-label text-label-sm text-secondary">Profile saved.</p>}
          <button type="button" onClick={onLogout} className="min-h-[44px] rounded-md border border-outline-variant font-label text-label-sm text-on-surface">Sign out</button>
        </form>
      ) : section === 'orders' ? (
        <div className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-3 gap-1 rounded-md border border-outline-variant bg-surface-container p-1" role="tablist" aria-label="Order history filter">
            {([
              ['recent', 'Recent'],
              ['completed', 'Completed'],
              ['not-completed', 'Not completed'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)} className={`min-h-[42px] rounded-DEFAULT px-1 font-label text-[11px] ${filter === id ? 'bg-primary text-on-primary' : 'text-on-surface-variant'}`}>
                {label}
              </button>
            ))}
          </div>
          {visibleOrders.length === 0 ? (
            <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center">
              <span className="material-symbols-outlined text-headline-lg text-on-surface-variant" aria-hidden="true">receipt_long</span>
              <p className="mt-gutter-sm font-body text-body-md text-on-surface-variant">No {filter === 'recent' ? 'active' : filter.replace('-', ' ')} orders yet.</p>
            </div>
          ) : visibleOrders.map((order) => (
            <motion.article {...enterMotion} key={order.id} className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
              <div className="flex items-start justify-between gap-gutter-sm">
                <div className="min-w-0">
                  <h3 title={order.orderNumber} className="font-headline text-title-md text-on-surface">
                    {displayOrderNumber(order.orderNumber)}
                  </h3>
                  <p className="mt-1 font-body text-body-md text-on-surface-variant">{order.shortMed}</p>
                  <p className="mt-1 font-label text-label-sm text-secondary">{orderStatus(order)}</p>
                  <p className="mt-gutter-sm flex items-start gap-1 font-body text-label-sm text-on-surface-variant">
                    <span className="material-symbols-outlined text-label-lg text-primary shrink-0" aria-hidden="true">upcoming</span>
                    <span>
                      <strong className="font-semibold text-on-surface">Next:</strong> {nextAction(order)}
                    </span>
                  </p>
                </div>
                <span className="shrink-0 money-amount text-mono-md text-primary">₱{order.totalPrice.toFixed(2)}</span>
              </div>
              {order.deliveryStep === 4 && (
                <button type="button" onClick={() => setReceiptOrder(order)} className="mt-gutter-md min-h-[44px] w-full rounded-md border border-outline-variant font-label text-label-sm text-primary">View receipt</button>
              )}
            </motion.article>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex items-start gap-gutter-sm rounded-md border border-outline-variant bg-warning-container p-gutter-md text-on-warning-container">
            <span className="material-symbols-outlined shrink-0" aria-hidden="true">health_and_safety</span>
            <p className="font-body text-body-md">
              Reminders are saved to your account, but they do not sound or notify you yet. Always{' '}
              <strong className="font-semibold">verify with your pharmacist</strong> before changing intervals.
            </p>
          </div>

          <form
            className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md"
            onSubmit={(event) => {
              event.preventDefault();
              const medName = reminderMedName === '__other' ? reminderCustomName : reminderMedName;
              if (!medName.trim() || !reminderSchedule.trim()) return;
              void onAddReminder({ medName: medName.trim(), schedule: reminderSchedule.trim() });
              setReminderMedName('');
              setReminderCustomName('');
              setReminderSchedule('');
              onToast('Reminder saved to your account. No alert is scheduled yet.');
            }}
          >
            <h3 className="font-headline text-title-md text-on-surface">Add a reminder</h3>
            <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
              Medicine name
              {medicineOptions.length > 0 ? (
                <select
                  required
                  value={reminderMedName}
                  onChange={(event) => setReminderMedName(event.target.value)}
                  className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface"
                >
                  <option value="" disabled>Choose a medicine from your orders</option>
                  {medicineOptions.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                  <option value="__other">Other (type it in)</option>
                </select>
              ) : (
                <input required value={reminderMedName} onChange={(event) => setReminderMedName(event.target.value)} placeholder="Enter the medicine on your prescription" className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface" />
              )}
            </label>
            {medicineOptions.length > 0 && reminderMedName === '__other' && (
              <input required value={reminderCustomName} onChange={(event) => setReminderCustomName(event.target.value)} placeholder="Type the medicine name" className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface" />
            )}
            <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
              Schedule from your prescription or pharmacist
              <input required value={reminderSchedule} onChange={(event) => setReminderSchedule(event.target.value)} placeholder="For example, daily at 8:00 PM" className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface" />
            </label>
            <button type="submit" className="min-h-[48px] rounded-md bg-primary font-label text-label-lg text-on-primary">Save reminder</button>
          </form>

          {reminders.length === 0 && (
            <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center">
              <span className="material-symbols-outlined text-headline-lg text-on-surface-variant" aria-hidden="true">notifications_active</span>
              <p className="mt-gutter-sm font-body text-body-md text-on-surface-variant">No reminders yet. Save one above and it will appear here.</p>
            </div>
          )}

          {reminders.map((rem) => {
            const isTaken = rem.status === 'taken';
            return (
              <motion.article {...enterMotion} key={rem.id} className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg">
                <header className="flex items-start justify-between gap-gutter-sm">
                  <div>
                    <h3 className="font-headline text-title-md text-on-surface">{rem.medName}</h3>
                    <p className="font-body text-body-md text-on-surface-variant">{rem.schedule}</p>
                  </div>
                  <span className={`shrink-0 whitespace-nowrap rounded-DEFAULT px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums ${isTaken ? 'bg-success-container text-on-success-container' : 'bg-surface-container text-on-surface'}`}>
                    {rem.statusBadge}
                  </span>
                </header>
                <p className="mt-gutter-sm font-body text-label-sm text-secondary">{rem.verifiedBy}</p>
                {!isTaken && (
                  <footer className="mt-gutter-md grid grid-cols-2 gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => {
                        void onMarkReminderTaken(rem.id);
                        onToast('Dose recorded. No alarm is scheduled.');
                      }}
                      className="min-h-[48px] whitespace-nowrap rounded-md bg-secondary px-gutter-md font-label text-label-lg text-on-secondary"
                    >
                      Mark Taken
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void onSnoozeReminder(rem.id);
                        onToast('Reminder snoozed for 15 minutes.');
                      }}
                      className="min-h-[48px] whitespace-nowrap rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface"
                    >
                      {rem.status === 'snoozed' ? 'Snoozed 15m' : 'Snooze 15m'}
                    </button>
                  </footer>
                )}
              </motion.article>
            );
          })}
        </div>
      )}

      <AnimatePresence>{receiptOrder && (
        <motion.div {...overlayMotion} role="dialog" aria-modal="true" aria-labelledby="receipt-title" className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 p-gutter-sm sm:items-center sm:p-gutter-lg">
          <motion.section {...sheetMotion} className="w-full max-w-sm rounded-lg bg-surface-container-lowest p-gutter-lg shadow-xl">
            <div className="flex items-start justify-between gap-gutter-sm">
              <div>
                <p className="font-label text-label-sm uppercase tracking-wide text-primary">Receipt</p>
                <h2 id="receipt-title" title={receiptOrder.orderNumber} className="mt-1 font-display text-headline-md text-on-surface">
                  {displayOrderNumber(receiptOrder.orderNumber)}
                </h2>
              </div>
              <button type="button" aria-label="Close receipt" onClick={() => setReceiptOrder(null)} className="grid size-11 place-items-center rounded-md border border-outline-variant"><span className="material-symbols-outlined" aria-hidden="true">close</span></button>
            </div>
            <dl className="mt-gutter-lg space-y-gutter-sm border-y border-outline-variant py-gutter-md font-body text-body-md">
              <div className="flex justify-between gap-gutter-md"><dt>Pharmacy</dt><dd className="text-right">{receiptOrder.boticaName}</dd></div>
              <div className="flex justify-between gap-gutter-md"><dt>Medicine</dt><dd className="text-right">{receiptOrder.medSummary}</dd></div>
              <div className="flex justify-between gap-gutter-md"><dt>Payment</dt><dd className="text-right">{receiptOrder.paymentNote}</dd></div>
              <div className="flex justify-between gap-gutter-md font-label"><dt>Total</dt><dd className="money-amount">₱{receiptOrder.totalPrice.toFixed(2)}</dd></div>
            </dl>
            <p className="mt-gutter-md font-body text-label-sm text-on-surface-variant">Record preview only. This is not an official tax receipt.</p>
            <button type="button" onClick={() => setReceiptOrder(null)} className="mt-gutter-lg min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary">Done</button>
          </motion.section>
        </motion.div>
      )}</AnimatePresence>
    </div>
  );
};
