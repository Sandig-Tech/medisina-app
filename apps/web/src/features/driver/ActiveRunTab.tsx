import React from 'react';
import {
  Banknote,
  KeyRound,
  MapPin,
  MessageCircle,
  Navigation,
  RotateCcw,
} from 'lucide-react';
import type { DriverQueueTicket, ResetaOrder } from '../../store/medisinaStore';
import { displayOrderNumber } from '../../store/mappers';
import { OrderStepper } from '../shared/OrderStepper';

const STEP_HEADLINES = [
  'Go to Botica — Pick up order',
  'Deliver to Customer',
  'Arrived — Collect cash & enter PIN',
  'Delivery Completed!',
] as const;

const DELIVERY_STEP_DETAILS = [
  'Show the order number at the counter and collect the sealed package.',
  'Follow the route to the customer address and tap Chat if you need landmarks.',
  'Ask the customer for their 4-digit Pickup PIN in person to finish.',
  'Thank you! This delivery is now recorded as completed.',
] as const;

interface ActiveRunTabProps {
  activeOrder: ResetaOrder;
  activeRuns: DriverQueueTicket[];
  stepLabel: string;
  advanceButtonLabel: string;
  deliveryPin: string;
  isPinLocked: boolean;
  pinError: { orderId: string; message: string } | null;
  remainingLockSeconds: number;
  isPinRequestLocked: boolean;
  pinRequestRemainingSeconds: number;
  remainingPinAttempts: number;
  onDeliveryPinChange: (value: string) => void;
  onConfirmDelivery: () => void;
  onAskCustomerForPin: () => void;
  onAdvanceStep: () => void;
  onOpenChat: () => void;
  onSelectActiveRun: (orderId: string) => void;
  onWithdrawRun: () => void;
}

export const ActiveRunTab: React.FC<ActiveRunTabProps> = ({
  activeOrder,
  activeRuns,
  stepLabel,
  advanceButtonLabel,
  deliveryPin,
  isPinLocked,
  pinError,
  remainingLockSeconds,
  isPinRequestLocked,
  pinRequestRemainingSeconds,
  remainingPinAttempts,
  onDeliveryPinChange,
  onConfirmDelivery,
  onAskCustomerForPin,
  onAdvanceStep,
  onOpenChat,
  onSelectActiveRun,
  onWithdrawRun,
}) => {
  const stepIndex = Math.max(0, Math.min(3, activeOrder.deliveryStep - 1));
  const isStep4 = activeOrder.deliveryStep === 4;

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-md">
      {/* Grab / Foodpanda-style High-Contrast Step Banner */}
      <div className="card-surface overflow-hidden">
        <div
          className={`px-gutter-lg py-gutter-md ${
            isStep4
              ? 'bg-secondary text-on-secondary'
              : 'bg-primary text-on-primary'
          }`}
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white/85">
              {stepLabel}
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-white">
              {displayOrderNumber(activeOrder.orderNumber)}
            </span>
          </div>
          <h2 className="mt-1 font-display text-headline-md text-white">
            {STEP_HEADLINES[stepIndex]}
          </h2>
          <p className="mt-0.5 font-body text-label-sm text-white/85">
            {DELIVERY_STEP_DETAILS[stepIndex]}
          </p>
        </div>

        <div className="flex flex-col gap-gutter-sm p-gutter-md sm:px-gutter-lg">
          <OrderStepper step={activeOrder.deliveryStep} />

          {activeRuns.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pt-1" role="group" aria-label="Select active run">
              {activeRuns.map((run) => {
                const selected = run.id === activeOrder.id;
                return (
                  <button
                    key={run.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectActiveRun(run.id)}
                    className={`min-h-[44px] shrink-0 rounded-full border px-gutter-md font-label text-xs font-semibold whitespace-nowrap transition-colors ${
                      selected
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {displayOrderNumber(run.orderNumber.replace(/^Order\s+/i, ''))} · {run.patientName}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Grab-style Cash-to-Collect Banner */}
      <div className="flex items-center justify-between gap-gutter-md rounded-xl border border-secondary/30 bg-success-container/60 px-gutter-lg py-gutter-md text-on-success-container">
        <span className="flex items-center gap-2 font-label text-label-md">
          <Banknote className="size-5 shrink-0" aria-hidden="true" />
          <span>{activeOrder.paymentNote}</span>
        </span>
        <span className="money-amount text-headline-lg text-on-success-container">
          ₱{activeOrder.totalPrice.toFixed(2)}
        </span>
      </div>

      {/* Route & Quick Actions Card */}
      <article className="card-surface flex flex-col gap-gutter-md p-gutter-lg">
        <div className="relative flex flex-col gap-gutter-md">
          <span
            aria-hidden="true"
            className="absolute bottom-8 left-[11px] top-6 border-l-2 border-dashed border-outline-variant"
          />

          <div className="relative flex items-start justify-between gap-gutter-sm">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-primary-container ring-4 ring-surface-container-lowest">
                <span className="size-2.5 rounded-full bg-primary" />
              </span>
              <div className="min-w-0">
                <p className="font-label text-xs font-bold uppercase tracking-wider text-primary">
                  Pick up
                </p>
                <h3 className="font-headline text-title-md text-on-surface">
                  {activeOrder.boticaName}
                </h3>
                <p className="font-body text-label-sm text-on-surface-variant">
                  {activeOrder.boticaAddress} · {activeOrder.medSummary}
                </p>
              </div>
            </div>

            {activeOrder.deliveryStep === 1 && (
              <button
                type="button"
                onClick={onWithdrawRun}
                aria-label="Withdraw this run"
                title="Withdraw this run"
                className="grid size-11 shrink-0 place-items-center rounded-md border border-error/30 bg-error-container/50 text-error hover:bg-error-container"
              >
                <RotateCcw className="size-5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="relative flex items-start gap-3">
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-secondary-container text-secondary ring-4 ring-surface-container-lowest">
              <MapPin className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-label text-xs font-bold uppercase tracking-wider text-secondary">
                Drop off · {activeOrder.patientName}
              </p>
              <h4 className="font-headline text-title-md text-on-surface">
                {activeOrder.dropoffAddress}
              </h4>
            </div>
          </div>
        </div>

        {/* Big Side-by-Side Maps & Chat Buttons (Grab/Foodpanda ergonomic pattern) */}
        <div className="grid grid-cols-2 gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          <a
            href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
              `${activeOrder.boticaAddress}, ${activeOrder.boticaName}`
            )}&destination=${encodeURIComponent(activeOrder.dropoffAddress)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary-container/60 px-gutter-md font-label text-label-md text-primary transition-colors hover:bg-primary-container"
          >
            <Navigation className="size-5" aria-hidden="true" />
            <span>Maps</span>
          </a>
          <button
            type="button"
            onClick={onOpenChat}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-md text-on-surface transition-colors hover:bg-surface-container"
          >
            <MessageCircle className="size-5 text-primary" aria-hidden="true" />
            <span>Chat</span>
          </button>
        </div>
        <p className="text-center font-body text-xs text-on-surface-variant">
          Opens route from saved address. Live rider GPS is not shared.
        </p>

        {/* Step Action / PIN Verification Pad */}
        <footer className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          {activeOrder.deliveryStep === 3 ? (
            <div className="flex flex-col gap-gutter-sm rounded-xl border border-primary/20 bg-primary-container/35 p-gutter-md">
              <button
                type="button"
                disabled={isPinRequestLocked}
                onClick={onAskCustomerForPin}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-primary/30 bg-surface-container-lowest px-gutter-md font-label text-label-sm text-primary transition-colors hover:bg-primary-container disabled:opacity-60"
              >
                <KeyRound className="size-4" aria-hidden="true" />
                <span>
                  {isPinRequestLocked
                    ? `Reminder sent · Retry in ${pinRequestRemainingSeconds}s`
                    : 'Remind customer to ready PIN'}
                </span>
              </button>

              <label htmlFor="delivery-pin" className="font-label text-label-md text-on-surface">
                Enter 4-digit Pickup PIN
              </label>
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-gutter-sm">
                <input
                  id="delivery-pin"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="off"
                  placeholder="0000"
                  aria-label="Enter the customer’s 4-digit delivery PIN"
                  value={deliveryPin}
                  disabled={isPinLocked}
                  onChange={(event) =>
                    onDeliveryPinChange(event.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  aria-describedby={[
                    'delivery-pin-attempts',
                    pinError?.orderId === activeOrder.id ? 'delivery-pin-error' : undefined,
                    isPinLocked ? 'delivery-pin-lockout' : undefined,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  className="min-h-[56px] w-full rounded-xl border-2 border-primary/35 bg-surface-container-lowest px-2 text-center font-mono text-headline-lg font-bold tracking-[0.22em] text-on-surface tabular-nums focus:border-primary disabled:opacity-60"
                />
                <button
                  type="button"
                  disabled={isPinLocked}
                  onClick={onConfirmDelivery}
                  className="min-h-[56px] w-full rounded-xl bg-secondary font-headline text-title-md text-on-secondary shadow-[var(--shadow-xs)] transition-colors hover:bg-secondary-hover disabled:opacity-60"
                >
                  Complete
                </button>
              </div>
              <p className="font-body text-xs text-on-surface-variant">
                Ask customer to show it in person — not in chat.
              </p>
              <p
                id="delivery-pin-attempts"
                className={`font-label text-xs font-semibold ${
                  remainingPinAttempts <= 2 ? 'text-error' : 'text-on-surface-variant'
                }`}
              >
                {remainingPinAttempts === 1
                  ? '1 attempt remaining'
                  : `${remainingPinAttempts} attempts remaining`}
              </p>
              {pinError?.orderId === activeOrder.id && (
                <p
                  id="delivery-pin-error"
                  role="alert"
                  className="rounded-md bg-error-container px-gutter-sm py-2 font-label text-label-sm text-on-error-container"
                >
                  {pinError.message}
                </p>
              )}
              {isPinLocked && (
                <p
                  id="delivery-pin-lockout"
                  role="status"
                  className="rounded-md bg-error-container px-gutter-sm py-2 font-label text-label-sm text-on-error-container"
                >
                  Too many failed attempts. Try again in {remainingLockSeconds} seconds.
                </p>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={isStep4}
              onClick={onAdvanceStep}
              className="min-h-[56px] w-full rounded-xl bg-secondary font-headline text-title-md text-on-secondary shadow-[var(--shadow-xs)] transition-colors hover:bg-secondary-hover disabled:opacity-60"
            >
              {advanceButtonLabel}
            </button>
          )}
        </footer>
      </article>
    </div>
  );
};
