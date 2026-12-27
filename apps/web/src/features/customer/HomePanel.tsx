import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  Check,
  ChevronRight,
  Clock,
  Globe2,
  History,
  KeyRound,
  Lock,
  MapPin,
  MessageCircle,
  Pill,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import type { PillReminder, ResetaOrder, StockItem } from '../../store/medisinaStore';
import { displayOrderNumber } from '../../store/mappers';
import { OrderStepper } from '../shared/OrderStepper';
import { SignedImage } from '../shared/SignedImage';
import { StatusBadge } from '../shared/StatusBadge';
import { deriveStores } from './StoresDirectoryPanel';

interface HomePanelProps {
  name: string;
  searchQuery: string;
  activeOrder?: ResetaOrder;
  stockItems?: StockItem[];
  reminders?: PillReminder[];
  seniorDiscount?: boolean;
  onSearchChange: (query: string) => void;
  onOpenMedicines: () => void;
  onOpenStores: () => void;
  onOpenStore: (storeId: string) => void;
  onOpenWorldIndex: () => void;
  onOpenOrders: () => void;
  onOpenChats: () => void;
  onOpenReminders: () => void;
  onQuickPreorder?: (item: StockItem) => void;
  onQuickPing?: (item: StockItem) => void;
  onQuickReminderTaken?: (id: string) => void;
  onQuickReminderSnooze?: (id: string) => void;
}

const POPULAR_SEARCHES = ['Paracetamol', 'Amlodipine', 'Losartan', 'Cetirizine'] as const;

const getOrderSummaryBadge = (
  order: ResetaOrder
): { label: string; tone: 'primary' | 'success' | 'warning' | 'error' } => {
  if (order.rxStatus === 'rejected') return { label: 'Needs review', tone: 'error' };
  if (order.rxStatus === 'needs_verification') return { label: 'Checking Rx', tone: 'warning' };
  if (order.deliveryStep === 4) return { label: 'Delivered', tone: 'success' };
  if (order.deliveryStep === 3) return { label: 'On the way', tone: 'primary' };
  if (order.deliveryStep === 2) return { label: 'Picked up', tone: 'primary' };
  return { label: order.driverAssigned ? 'Rider coming' : 'Ready for rider', tone: 'primary' };
};

export const HomePanel: React.FC<HomePanelProps> = ({
  name,
  searchQuery,
  activeOrder,
  stockItems = [],
  reminders = [],
  seniorDiscount = false,
  onSearchChange,
  onOpenMedicines,
  onOpenStores,
  onOpenStore,
  onOpenWorldIndex,
  onOpenOrders,
  onOpenChats,
  onOpenReminders,
  onQuickPreorder,
  onQuickPing,
  onQuickReminderTaken,
  onQuickReminderSnooze,
}) => {
  const [gridFilter, setGridFilter] = useState<'all' | 'rx' | 'otc'>('all');

  const firstName = name.trim().split(/\s+/)[0] || 'Friend';
  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const badge = activeOrder ? getOrderSummaryBadge(activeOrder) : null;
  const stepValue = activeOrder
    ? activeOrder.rxStatus === 'needs_verification'
      ? 0
      : activeOrder.deliveryStep
    : 0;
  const nextReminder = reminders.find((r) => r.status !== 'taken') ?? reminders[0];
  const stores = useMemo(() => deriveStores(stockItems), [stockItems]);

  const featuredStock = useMemo(
    () =>
      stockItems
        .filter((item) => {
          if (gridFilter === 'rx') return item.rxRequired;
          if (gridFilter === 'otc') return !item.rxRequired;
          return true;
        })
        .slice(0, 4),
    [stockItems, gridFilter]
  );

  const formatPrice = (base: number) =>
    `₱${(seniorDiscount ? base * 0.8 : base).toFixed(2)}`;

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-lg">
      {/* 1. Editorial Hero + Poulls-inspired Overlapping Floating Pill Search Bar */}
      <div className="relative">
        <section className="hero-sunrise relative overflow-hidden rounded-[26px] px-gutter-lg pb-12 pt-gutter-lg text-white shadow-[var(--shadow-card)] sm:px-gutter-xl sm:pb-14 sm:pt-gutter-xl">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-14 size-52 rounded-full bg-secondary-container/25 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 left-6 size-40 rounded-full bg-white/10 blur-2xl"
          />

          <div className="relative flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1 font-label text-xs font-semibold text-white backdrop-blur-sm">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                {todayLabel}
              </span>
              <span
                aria-hidden="true"
                className="glass-orb grid size-11 place-items-center rounded-full"
              >
                <Sparkles className="size-5 text-primary" />
              </span>
            </div>

            <div className="max-w-lg">
              <h1 className="font-display text-display-md leading-tight text-white">
                Good day, {firstName}!
              </h1>
              <p className="mt-1 font-body text-body-lg text-white/90">
                Real-time stock from FDA-licensed boticas — check availability before you travel.
              </p>
            </div>

            {/* Popular search quick chips */}
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="font-label text-xs font-semibold text-white/80">Popular:</span>
              {POPULAR_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    onSearchChange(term);
                    onOpenMedicines();
                  }}
                  className="min-h-[44px] rounded-full bg-white/18 px-3.5 font-label text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-primary"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Overlapping Floating Pill Search Bar (Poulls signature element) */}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onOpenMedicines();
          }}
          className="relative z-10 mx-2 -mt-7 flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest p-1.5 shadow-[var(--shadow-elevated)] sm:mx-5"
        >
          <label className="sr-only" htmlFor="home-medicine-search">
            Search medicines
          </label>
          <div className="relative flex min-w-0 flex-1 items-center">
            <Search
              className="pointer-events-none absolute left-4 size-5 text-primary"
              aria-hidden="true"
            />
            <input
              id="home-medicine-search"
              type="search"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search medicine, brand, or botica…"
              className="min-h-[48px] w-full rounded-full bg-transparent pl-12 pr-3 font-body text-body-lg text-on-surface focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-primary px-5 font-label text-label-md text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover"
          >
            <span>Search</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </form>
      </div>

      {/* 2. Creatix-inspired High-Contrast Dark Forest Live Summary Strip (real counts only) */}
      <section
        aria-label="Live directory summary"
        className="editorial-dark-band grid grid-cols-2 gap-gutter-md rounded-[22px] px-gutter-lg py-gutter-md text-white shadow-[var(--shadow-card)] sm:grid-cols-4 sm:py-5"
      >
        {[
          { value: stores.length, label: 'Open boticas' },
          { value: stockItems.length, label: 'Listed items' },
          { value: activeOrder && activeOrder.deliveryStep < 4 ? 1 : 0, label: 'Active order' },
          { value: reminders.filter((r) => r.status !== 'taken').length, label: 'Due reminders' },
        ].map(({ value, label }) => (
          <div key={label} className="flex flex-col items-start">
            <span className="font-display text-headline-lg font-bold text-primary-container tabular-nums">
              {value}
            </span>
            <span className="font-label text-xs font-medium text-white/80">{label}</span>
          </div>
        ))}
      </section>

      {/* 3. Side-by-Side Bento Cards: Meds Reminder + Latest Order */}
      <section aria-label="Today's summary" className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
        <article className="card-surface flex flex-col justify-between gap-gutter-sm p-gutter-lg">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-label text-xs font-bold uppercase tracking-wider text-accent">
                Meds Reminder
              </p>
              <h2 className="mt-0.5 font-headline text-title-md text-on-surface">
                {nextReminder ? nextReminder.medName : 'No reminders yet'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenReminders}
              aria-label="Open reminders"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-container text-accent hover:opacity-85"
            >
              <BellRing className="size-5" aria-hidden="true" />
            </button>
          </div>

          <p className="flex items-center gap-1.5 font-body text-label-sm text-on-surface-variant">
            <Clock className="size-4 shrink-0 text-outline" aria-hidden="true" />
            <span className="truncate">
              {nextReminder ? nextReminder.schedule : 'Save a dosing schedule from your Rx.'}
            </span>
          </p>

          {nextReminder && nextReminder.status !== 'taken' ? (
            <div className="mt-1 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onQuickReminderTaken?.(nextReminder.id)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full bg-primary px-3 font-label text-xs font-bold text-on-primary transition-colors hover:bg-primary-hover"
              >
                <Check className="size-4" aria-hidden="true" />
                Took
              </button>
              <button
                type="button"
                onClick={() => onQuickReminderSnooze?.(nextReminder.id)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full border border-outline-variant bg-surface-container-low px-3 font-label text-xs font-bold text-on-surface transition-colors hover:bg-surface-container"
              >
                <Clock className="size-4" aria-hidden="true" />
                Snooze
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenReminders}
              className="mt-1 min-h-[44px] w-full rounded-full bg-accent-container font-label text-xs font-bold text-on-accent-container hover:opacity-90"
            >
              {nextReminder?.status === 'taken' ? 'All done · View log' : 'Add reminder'}
            </button>
          )}
        </article>

        {activeOrder && badge ? (
          <article className="card-surface flex flex-col justify-between gap-gutter-sm p-gutter-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-label text-xs font-bold uppercase tracking-wider text-primary">
                  Latest Order
                </p>
                <h2 className="mt-0.5 truncate font-headline text-title-md text-on-surface">
                  {activeOrder.shortMed}
                </h2>
              </div>
              <StatusBadge
                tone={badge.tone}
                icon={
                  activeOrder.deliveryStep === 3 || activeOrder.deliveryStep === 2
                    ? Truck
                    : undefined
                }
              >
                {badge.label}
              </StatusBadge>
            </div>

            <OrderStepper step={stepValue} rejected={activeOrder.rxStatus === 'rejected'} compact />

            {activeOrder.driverAssigned && activeOrder.deliveryStep < 4 && activeOrder.pickupPin ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-primary-container px-3 py-2">
                <span className="flex items-center gap-1.5 font-label text-xs font-bold text-on-primary-container">
                  <KeyRound className="size-4 text-primary" aria-hidden="true" />
                  PIN
                </span>
                <span className="font-mono text-title-md font-bold tracking-[0.22em] text-primary tabular-nums">
                  {activeOrder.pickupPin}
                </span>
              </div>
            ) : (
              <p className="truncate font-body text-label-sm text-on-surface-variant">
                {displayOrderNumber(activeOrder.orderNumber)} · {activeOrder.boticaName}
              </p>
            )}

            <button
              type="button"
              onClick={onOpenOrders}
              className="mt-1 min-h-[44px] w-full rounded-full border border-primary/25 bg-surface-container-low font-label text-xs font-bold text-primary transition-colors hover:bg-primary-container"
            >
              Track &amp; History
            </button>
          </article>
        ) : (
          <article className="card-surface flex flex-col justify-between gap-gutter-sm p-gutter-lg">
            <div>
              <p className="font-label text-xs font-bold uppercase tracking-wider text-primary">
                Orders
              </p>
              <h2 className="mt-0.5 font-headline text-title-md text-on-surface">
                No active order
              </h2>
              <p className="mt-1 font-body text-label-sm text-on-surface-variant">
                Check live botica stock and pre-order safely.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenStores}
              className="min-h-[44px] w-full rounded-full bg-primary-container font-label text-xs font-bold text-primary hover:opacity-90"
            >
              Explore Stores
            </button>
          </article>
        )}
      </section>

      {/* 4. Pharmo-inspired Available Medicines Product Grid (real live stock only) */}
      {stockItems.length > 0 && (
        <section aria-label="Available nearby" className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-on-surface">
              Available{' '}
              <span className="rounded-lg bg-primary-container px-2 py-0.5 text-primary">
                Nearby
              </span>
            </h2>

            <div className="flex items-center gap-1 rounded-full border border-outline-variant bg-surface-container p-1">
              {([
                ['all', 'All'],
                ['rx', 'Rx'],
                ['otc', 'OTC'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={gridFilter === key}
                  onClick={() => setGridFilter(key)}
                  className={`min-h-[44px] rounded-full px-3.5 font-label text-xs font-semibold transition-colors ${
                    gridFilter === key
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-gutter-md">
            {featuredStock.map((item) => {
              const isConfirmed = item.status === 'confirmed';
              return (
                <article
                  key={item.id}
                  className="card-surface flex flex-col overflow-hidden transition-transform hover:-translate-y-0.5"
                >
                  <div className="relative grid h-28 place-items-center bg-surface-container-low p-3">
                    {item.photoUrl ? (
                      <SignedImage
                        path={item.photoUrl}
                        alt={item.medName}
                        className="h-full w-full rounded-xl object-contain"
                      />
                    ) : (
                      <span className="grid size-14 place-items-center rounded-2xl bg-primary-container text-primary">
                        <Pill className="size-7" aria-hidden="true" />
                      </span>
                    )}
                    <span
                      className={`absolute left-2.5 top-2.5 rounded-full px-2 py-0.5 font-label text-xs font-bold ${
                        item.rxRequired
                          ? 'bg-primary-container text-on-primary-container'
                          : 'bg-secondary-container text-on-secondary-container'
                      }`}
                    >
                      {item.rxRequired ? 'Rx' : 'OTC'}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-1.5 p-gutter-md">
                    <p className="truncate font-label text-xs text-on-surface-variant">
                      {item.boticaName}
                    </p>
                    <h3 className="line-clamp-1 font-headline text-title-md text-on-surface">
                      {item.medName}
                    </h3>
                    <div className="mt-auto flex items-baseline justify-between gap-1 pt-1">
                      <span className="money-amount text-title-md text-primary">
                        {formatPrice(item.basePrice)}
                      </span>
                      <span className="font-body text-xs text-on-surface-variant tabular-nums">
                        {item.stockCount} left
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        isConfirmed
                          ? onQuickPreorder
                            ? onQuickPreorder(item)
                            : onOpenMedicines()
                          : onQuickPing
                            ? onQuickPing(item)
                            : onOpenMedicines()
                      }
                      className={`mt-1 min-h-[44px] w-full rounded-full font-label text-xs font-bold transition-colors ${
                        isConfirmed
                          ? 'bg-primary text-on-primary hover:bg-primary-hover'
                          : 'border border-primary/30 bg-primary-container/50 text-primary hover:bg-primary-container'
                      }`}
                    >
                      {isConfirmed ? 'Order Now' : 'Check Stock'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenMedicines}
            className="cta-mint-pill flex min-h-[54px] w-full items-center justify-between gap-gutter-md rounded-full py-1.5 pl-5 pr-2 text-white shadow-[var(--shadow-card)] transition-opacity hover:opacity-95"
          >
            <span className="font-headline text-label-lg text-white">
              View All Medicines &amp; World Index
            </span>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-primary">
              <ChevronRight className="size-5" aria-hidden="true" />
            </span>
          </button>
        </section>
      )}

      {/* 5. Soft Pastel Quick Feature Menu */}
      <section aria-label="Quick menu" className="grid grid-cols-3 gap-gutter-sm">
        {[
          {
            label: 'Medicines',
            icon: Pill,
            onClick: onOpenMedicines,
            tile: 'bg-primary-container text-primary',
          },
          {
            label: 'Stores',
            icon: Store,
            onClick: onOpenStores,
            tile: 'bg-success-container text-secondary',
          },
          {
            label: 'History',
            icon: History,
            onClick: onOpenOrders,
            tile: 'bg-accent-container text-accent',
          },
          {
            label: 'Messages',
            icon: MessageCircle,
            onClick: onOpenChats,
            tile: 'bg-info-container text-info',
          },
          {
            label: 'World List',
            icon: Globe2,
            onClick: onOpenWorldIndex,
            tile: 'bg-surface-container-high text-on-surface',
          },
          {
            label: 'Reminders',
            icon: BellRing,
            onClick: onOpenReminders,
            tile: 'bg-secondary-container text-secondary',
          },
        ].map(({ label, icon: Icon, onClick, tile }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className="card-surface flex min-h-[92px] flex-col items-center justify-center gap-2 p-3 text-center transition-all hover:-translate-y-0.5 hover:border-primary/35 active:translate-y-0"
          >
            <span className={`grid size-11 place-items-center rounded-2xl ${tile}`}>
              <Icon className="size-5" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <span className="font-label text-label-sm leading-tight text-on-surface">
              {label}
            </span>
          </button>
        ))}
      </section>

      {/* 6. Poulls-inspired Soft Sage Band for Partner Boticas */}
      {stores.length > 0 && (
        <section
          aria-label="Partner stores"
          className="sage-section-band flex flex-col gap-gutter-md rounded-[24px] border border-primary/15 p-gutter-lg"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Partner Boticas
              </h2>
              <p className="font-body text-label-sm text-on-surface-variant">
                FDA-licensed pharmacies ready for pickup &amp; delivery
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenStores}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-0.5 font-label text-label-sm text-primary hover:underline"
            >
              See all
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
            {stores.slice(0, 4).map((store) => (
              <div
                key={store.id}
                className="flex flex-col justify-between gap-gutter-sm rounded-[20px] border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-[var(--shadow-xs)]"
              >
                <div className="flex items-start gap-gutter-sm">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-container text-primary">
                    <Store className="size-6" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-headline text-title-md text-on-surface">{store.name}</p>
                    <p className="mt-0.5 flex items-center gap-1 font-body text-xs text-on-surface-variant">
                      <MapPin className="size-3.5 shrink-0 text-outline" aria-hidden="true" />
                      <span className="truncate">{store.addressLabel}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-outline-variant/70 pt-2">
                  <span className="font-label text-xs text-on-surface-variant tabular-nums">
                    {store.items.length} listed
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenStore(store.id)}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-primary px-4 font-label text-xs font-bold text-on-primary transition-colors hover:bg-primary-hover"
                  >
                    Visit Store
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 7. Creatix-inspired Dark Forest Numbered "How Medisina Works" Card */}
      <section className="editorial-dark-band rounded-[24px] p-gutter-lg text-white shadow-[var(--shadow-card)] sm:p-gutter-xl">
        <p className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
          Simple &amp; Safe
        </p>
        <h2 className="mt-1 font-display text-headline-md text-white">
          How ordering works
        </h2>
        <ol className="mt-gutter-md flex flex-col gap-2.5">
          {[
            { num: '01', text: 'Search a medicine or open a verified botica store' },
            { num: '02', text: 'Upload your reseta — pharmacist verifies before release' },
            { num: '03', text: 'Confirm delivery with your private 4-digit Pickup PIN' },
          ].map(({ num, text }) => (
            <li
              key={num}
              className="flex items-center gap-3 rounded-full border border-white/15 bg-white/8 px-4 py-3"
            >
              <span className="font-mono text-xs font-bold text-primary-container">{num}</span>
              <span className="font-body text-label-sm text-white/90">{text}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* 8. "Your health, your data" Privacy Trust Banner */}
      <section className="privacy-mint-card flex items-center justify-between gap-gutter-md rounded-[22px] border border-primary/15 p-gutter-lg shadow-[var(--shadow-xs)]">
        <div className="min-w-0">
          <h2 className="font-headline text-title-md text-on-surface">
            Your health, your data
          </h2>
          <p className="mt-0.5 font-body text-label-sm text-on-surface-variant">
            Private, encrypted, and aligned with RA 10173 &amp; FDA-licensed boticas.
          </p>
        </div>
        <div className="relative grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-primary shadow-[var(--shadow-card)]">
          <ShieldCheck className="size-8" aria-hidden="true" />
          <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-primary text-on-primary shadow-[var(--shadow-xs)]">
            <Lock className="size-3.5" aria-hidden="true" />
          </span>
        </div>
      </section>
    </div>
  );
};
