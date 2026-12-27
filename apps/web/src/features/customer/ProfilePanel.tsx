import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LogOut,
  Receipt,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import type { CustomerProfile, ResetaOrder } from '../../store/medisinaStore';
import type { PillReminder } from '../../store/types';
import { displayOrderNumber } from '../../store/mappers';
import { Dialog } from '../shared/Dialog';
import { EmptyState } from '../shared/EmptyState';
import { StatusBadge } from '../shared/StatusBadge';

type ProfileSection = 'details' | 'orders' | 'reminders';
type OrderFilter = 'recent' | 'completed' | 'not-completed';

const orderStatusInfo = (order: ResetaOrder): { text: string; tone: 'primary' | 'success' | 'warning' | 'error' } => {
  if (order.rxStatus === 'rejected') return { text: 'Not completed', tone: 'error' };
  if (order.deliveryStep === 4 && order.confirmationMethod === 'app' && order.confirmedAt) {
    return {
      text: `Delivered · confirmed ${new Date(order.confirmedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`,
      tone: 'success',
    };
  }
  if (order.deliveryStep === 4 && order.confirmedAt) {
    return {
      text: `Delivered · PIN verified · ${new Date(order.confirmedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`,
      tone: 'success',
    };
  }
  if (order.deliveryStep === 4) return { text: 'Completed', tone: 'success' };
  if (order.rxStatus === 'needs_verification') return { text: 'Awaiting review', tone: 'warning' };
  if (order.deliveryStep === 3) return { text: 'In transit', tone: 'primary' };
  if (order.deliveryStep === 2) return { text: 'Picked up', tone: 'primary' };
  return { text: 'Preparing delivery', tone: 'primary' };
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
  useEffect(
    () => () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    },
    [photoPreview]
  );

  const visibleOrders = useMemo(
    () =>
      orders.filter((order) => {
        if (filter === 'completed') return order.deliveryStep === 4;
        if (filter === 'not-completed') return order.rxStatus === 'rejected';
        return order.deliveryStep !== 4 && order.rxStatus !== 'rejected';
      }),
    [filter, orders]
  );

  const update = (key: keyof CustomerProfile, value: string) => {
    setSaved(false);
    setDraft((previous) => ({ ...previous, [key]: value }));
  };

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-lg">
      <div
        className="grid grid-cols-3 gap-1 rounded-lg border border-outline-variant bg-surface-container p-1"
        role="tablist"
        aria-label="Profile sections"
      >
        {([
          ['details', 'Profile'],
          ['orders', `Orders (${orders.length})`],
          ['reminders', 'Reminders'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={section === id}
            onClick={() => {
              setSection(id);
              onSectionChange?.(id);
            }}
            className={`min-h-[44px] rounded-md px-1 font-label text-xs font-semibold transition-colors sm:text-label-sm ${
              section === id
                ? 'bg-surface-container-lowest text-primary shadow-[var(--shadow-xs)]'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {section === 'details' ? (
        <form
          className="card-surface flex flex-col gap-gutter-md p-gutter-lg"
          onSubmit={(event) => {
            event.preventDefault();
            onSave(draft);
            setSaved(true);
          }}
        >
          <div className="flex items-center gap-gutter-md border-b border-outline-variant pb-gutter-md">
            <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-primary-container text-primary">
              {photoPreview ? (
                <img src={photoPreview} alt="Profile preview" className="size-full object-cover" />
              ) : (
                <UserRound className="size-8" aria-hidden="true" />
              )}
            </div>
            <label className="min-w-0 font-label text-label-sm text-primary">
              <span>Add profile photo</span>
              <input
                type="file"
                accept="image/*"
                className="mt-1 block max-w-full font-body text-xs text-on-surface-variant file:mr-2 file:rounded-md file:border file:border-outline-variant file:bg-surface-container-low file:px-2.5 file:py-1 file:font-label file:text-xs file:text-on-surface"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    setPhotoPreview(URL.createObjectURL(file));
                  }
                }}
              />
              <span className="mt-1 block font-body text-xs text-on-surface-variant">
                Preview only — photo is not uploaded.
              </span>
            </label>
          </div>

          <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
            Full name
            <input
              required
              value={draft.name}
              onChange={(event) => update('name', event.target.value)}
              autoComplete="name"
              className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
            Caregiver or recipient
            <input
              value={draft.caregiverName}
              onChange={(event) => update('caregiverName', event.target.value)}
              className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
            Phone number
            <input
              type="tel"
              value={draft.phone}
              onChange={(event) => update('phone', event.target.value)}
              autoComplete="tel"
              className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
            Delivery address
            <input
              value={draft.address}
              onChange={(event) => update('address', event.target.value)}
              autoComplete="street-address"
              className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
          </label>

          <p className="flex items-start gap-2 rounded-md border border-warning/20 bg-warning-container p-gutter-sm font-body text-xs text-on-warning-container">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>Profile details save to your account. Do not enter real health or identity information during testing.</span>
          </p>

          <button
            type="submit"
            className="min-h-[48px] rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover"
          >
            Save profile
          </button>

          {saved && (
            <p role="status" className="inline-flex items-center gap-1.5 font-label text-label-sm text-secondary">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              <span>Profile saved.</span>
            </p>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-outline-variant font-label text-label-sm text-on-surface transition-colors hover:bg-surface-container"
          >
            <LogOut className="size-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </form>
      ) : section === 'orders' ? (
        <div className="flex flex-col gap-gutter-md">
          <div
            className="grid grid-cols-3 gap-1 rounded-lg border border-outline-variant bg-surface-container p-1"
            role="tablist"
            aria-label="Order history filter"
          >
            {([
              ['recent', 'Active'],
              ['completed', 'Completed'],
              ['not-completed', 'Closed'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filter === id}
                onClick={() => setFilter(id)}
                className={`min-h-[44px] rounded-md px-1 font-label text-xs font-semibold transition-colors sm:text-label-sm ${
                  filter === id
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {visibleOrders.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No orders here yet"
              description={`No ${filter === 'recent' ? 'active' : filter.replace('-', ' ')} orders on your account.`}
            />
          ) : (
            visibleOrders.map((order) => {
              const status = orderStatusInfo(order);
              return (
                <article
                  key={order.id}
                  className="card-surface flex flex-col gap-gutter-sm p-gutter-lg"
                >
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div className="min-w-0">
                      <h3
                        title={order.orderNumber}
                        className="font-headline text-title-md text-on-surface"
                      >
                        {displayOrderNumber(order.orderNumber)}
                      </h3>
                      <p className="mt-0.5 font-body text-body-md text-on-surface-variant">
                        {order.shortMed}
                      </p>
                      <p className="font-body text-xs text-on-surface-variant">
                        {order.boticaName}
                      </p>
                    </div>
                    <span className="shrink-0 money-amount text-title-md text-primary">
                      ₱{order.totalPrice.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
                    <StatusBadge tone={status.tone}>{status.text}</StatusBadge>
                    {order.deliveryStep === 4 && (
                      <button
                        type="button"
                        onClick={() => setReceiptOrder(order)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-sm text-primary transition-colors hover:bg-primary-container"
                      >
                        <Receipt className="size-4" aria-hidden="true" />
                        <span>View receipt</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-lg">
          {/* Weekly Calendar Strip inspired by Image 2 */}
          <section className="card-surface p-gutter-md sm:p-gutter-lg" aria-label="This week">
            <div className="mb-gutter-sm flex items-center justify-between">
              <h3 className="font-headline text-title-md text-on-surface">
                {new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </h3>
              <span className="rounded-full bg-accent-container px-2.5 py-0.5 font-label text-xs font-semibold text-on-accent-container">
                Daily View
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {(() => {
                const now = new Date();
                const startOfWeek = new Date(now);
                startOfWeek.setDate(now.getDate() - now.getDay());
                return Array.from({ length: 7 }).map((_, idx) => {
                  const day = new Date(startOfWeek);
                  day.setDate(startOfWeek.getDate() + idx);
                  const isToday = day.toDateString() === now.toDateString();
                  return (
                    <div
                      key={idx}
                      className={`flex flex-col items-center gap-1 rounded-xl py-2 ${
                        isToday ? 'bg-accent text-on-accent shadow-[var(--shadow-xs)]' : 'text-on-surface-variant'
                      }`}
                    >
                      <span className={`font-label text-xs ${isToday ? 'text-white/90' : ''}`}>
                        {day.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)}
                      </span>
                      <span className={`font-mono text-title-md font-bold tabular-nums ${isToday ? 'text-white' : 'text-on-surface'}`}>
                        {String(day.getDate()).padStart(2, '0')}
                      </span>
                    </div>
                  );
                });
              })()}
            </div>
          </section>

          <div className="flex items-start gap-gutter-sm rounded-lg border border-warning/25 bg-warning-container p-gutter-md text-on-warning-container">
            <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <p className="font-body text-label-sm leading-relaxed">
              Reminders save to your account, but they do not sound alarms yet. Always{' '}
              <strong className="font-semibold">verify with your pharmacist</strong> before changing dosing intervals.
            </p>
          </div>

          <form
            className="card-surface flex flex-col gap-gutter-sm p-gutter-lg"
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
            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
              Medicine name
              {medicineOptions.length > 0 ? (
                <select
                  required
                  value={reminderMedName}
                  onChange={(event) => setReminderMedName(event.target.value)}
                  className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary"
                >
                  <option value="" disabled>
                    Choose a medicine from your orders
                  </option>
                  {medicineOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                  <option value="__other">Other (type it in)</option>
                </select>
              ) : (
                <input
                  required
                  value={reminderMedName}
                  onChange={(event) => setReminderMedName(event.target.value)}
                  placeholder="Enter the medicine on your prescription"
                  className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary"
                />
              )}
            </label>
            {medicineOptions.length > 0 && reminderMedName === '__other' && (
              <input
                required
                value={reminderCustomName}
                onChange={(event) => setReminderCustomName(event.target.value)}
                placeholder="Type the medicine name"
                className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary"
              />
            )}
            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
              Schedule from your prescription or pharmacist
              <input
                required
                value={reminderSchedule}
                onChange={(event) => setReminderSchedule(event.target.value)}
                placeholder="For example, daily at 8:00 PM"
                className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary"
              />
            </label>
            <button
              type="submit"
              className="mt-1 min-h-[48px] rounded-md bg-primary font-label text-label-lg text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover"
            >
              Save reminder
            </button>
          </form>

          {reminders.map((rem) => {
            const isTaken = rem.status === 'taken';
            return (
              <article key={rem.id} className="card-surface p-gutter-lg">
                <header className="flex items-start justify-between gap-gutter-sm">
                  <div className="min-w-0">
                    <h3 className="font-headline text-title-md text-on-surface">{rem.medName}</h3>
                    <p className="mt-0.5 flex items-center gap-1.5 font-body text-body-md text-on-surface-variant">
                      <Clock className="size-4 shrink-0 text-outline" aria-hidden="true" />
                      <span>{rem.schedule}</span>
                    </p>
                  </div>
                  <StatusBadge tone={isTaken ? 'success' : 'neutral'} mono>
                    {rem.statusBadge}
                  </StatusBadge>
                </header>
                <p className="mt-gutter-sm font-body text-label-sm text-secondary">
                  {rem.verifiedBy}
                </p>
                {!isTaken && (
                  <footer className="mt-gutter-md grid grid-cols-2 gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => {
                        void onMarkReminderTaken(rem.id);
                        onToast('Dose recorded. No alarm is scheduled.');
                      }}
                      className="min-h-[48px] rounded-md bg-secondary px-gutter-md font-label text-label-md text-on-secondary transition-colors hover:bg-secondary-hover whitespace-nowrap"
                    >
                      Mark Taken
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void onSnoozeReminder(rem.id);
                        onToast('Reminder snoozed for 15 minutes.');
                      }}
                      className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-md text-on-surface transition-colors hover:bg-surface-container whitespace-nowrap"
                    >
                      {rem.status === 'snoozed' ? 'Snoozed 15m' : 'Snooze 15m'}
                    </button>
                  </footer>
                )}
              </article>
            );
          })}
        </div>
      )}

      {receiptOrder && (
        <Dialog
          open
          eyebrow="Receipt record"
          title={displayOrderNumber(receiptOrder.orderNumber)}
          subtitle={receiptOrder.boticaName}
          closeLabel="Close receipt"
          maxWidthClass="max-w-sm"
          onClose={() => setReceiptOrder(null)}
          footer={
            <button
              type="button"
              onClick={() => setReceiptOrder(null)}
              className="min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary transition-colors hover:bg-primary-hover"
            >
              Done
            </button>
          }
        >
          <dl className="space-y-gutter-sm border-b border-outline-variant pb-gutter-md font-body text-body-md">
            <div className="flex justify-between gap-gutter-md">
              <dt className="text-on-surface-variant">Pharmacy</dt>
              <dd className="text-right font-medium text-on-surface">{receiptOrder.boticaName}</dd>
            </div>
            <div className="flex justify-between gap-gutter-md">
              <dt className="text-on-surface-variant">Medicine</dt>
              <dd className="text-right font-medium text-on-surface">{receiptOrder.medSummary}</dd>
            </div>
            <div className="flex justify-between gap-gutter-md">
              <dt className="text-on-surface-variant">Payment</dt>
              <dd className="text-right font-medium text-on-surface">{receiptOrder.paymentNote}</dd>
            </div>
            <div className="flex justify-between gap-gutter-md border-t border-outline-variant pt-gutter-sm font-label">
              <dt className="text-on-surface">Total</dt>
              <dd className="money-amount text-title-md text-primary">
                ₱{receiptOrder.totalPrice.toFixed(2)}
              </dd>
            </div>
          </dl>
          <p className="mt-gutter-md font-body text-xs text-on-surface-variant">
            Record preview only. This is not an official tax receipt.
          </p>
        </Dialog>
      )}
    </div>
  );
};
