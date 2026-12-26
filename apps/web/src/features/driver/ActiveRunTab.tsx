import React from 'react';
import type { DriverQueueTicket, ResetaOrder } from '../../store/medisinaStore';
import { displayOrderNumber } from '../../store/mappers';

const DELIVERY_STEP_DETAILS = [
  'Go to the pickup botica and collect the order.',
  'Head to the customer drop-off with the order.',
  'At drop-off, ask the customer to confirm in the app or provide their 4-digit PIN.',
  'Delivery confirmation received.',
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
  confirmationPending: boolean;
  requestingConfirmation: boolean;
  remainingPinAttempts: number;
  onDeliveryPinChange: (value: string) => void;
  onConfirmDelivery: () => void;
  onRequestCustomerConfirmation: () => void;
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
  confirmationPending,
  requestingConfirmation,
  remainingPinAttempts,
  onDeliveryPinChange,
  onConfirmDelivery,
  onRequestCustomerConfirmation,
  onAdvanceStep,
  onOpenChat,
  onSelectActiveRun,
  onWithdrawRun,
}) => (
  <div role="tabpanel" className="mt-gutter-lg flex flex-col gap-gutter-lg">
    <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between gap-gutter-sm">
        <span title={activeOrder.orderNumber} className="font-mono text-mono-sm text-primary tabular-nums">
          ORDER {displayOrderNumber(activeOrder.orderNumber)}
        </span>
        <span className="font-label text-label-sm text-secondary whitespace-nowrap">
          {stepLabel}
        </span>
      </div>
      {activeRuns.length > 1 && (
        <div className="flex flex-col gap-gutter-xs">
          <p className="font-label text-label-sm text-on-surface-variant">
            Active runs ({activeRuns.length})
          </p>
          <div
            role="group"
            aria-label="Select active run"
            className="flex gap-gutter-xs overflow-x-auto pb-gutter-xs"
          >
            {activeRuns.map((run) => (
              <button
                key={run.id}
                type="button"
                aria-pressed={run.id === activeOrder.id}
                title={run.orderNumber}
                onClick={() => onSelectActiveRun(run.id)}
                className={`min-h-[44px] shrink-0 rounded-md border px-gutter-sm text-left transition-colors ${
                  run.id === activeOrder.id
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant bg-surface-container-low text-on-surface'
                }`}
              >
                <span className="block font-label text-label-sm">
                  {displayOrderNumber(run.orderNumber.replace(/^Order\s+/i, ''))}
                </span>
                <span className="block max-w-40 truncate font-body text-label-sm">
                  {run.patientName}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="grid grid-cols-4 gap-gutter-xs">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-2 rounded-full transition-colors ${
              step <= activeOrder.deliveryStep
                ? 'bg-secondary'
                : 'bg-surface-container-high'
            }`}
          />
        ))}
      </div>
      <p className="font-body text-label-sm text-on-surface-variant">
        {DELIVERY_STEP_DETAILS[activeOrder.deliveryStep - 1]}
      </p>
    </div>

    <article className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="min-w-0">
            <span className="font-label text-label-sm text-on-surface-variant">
              Pickup location
            </span>
            <h3 className="font-headline text-title-md text-on-surface">
              {activeOrder.boticaName}
            </h3>
            <p className="font-body text-body-md text-on-surface-variant">
              {activeOrder.boticaAddress} · {activeOrder.medSummary}
            </p>
          </div>
          {activeOrder.deliveryStep === 1 && (
            <button
              type="button"
              onClick={onWithdrawRun}
              aria-label="Withdraw this run"
              title="Withdraw this run"
              className="grid size-11 shrink-0 place-items-center rounded-full border border-error/30 bg-error-container/50 text-error transition-colors hover:bg-error-container"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                assignment_return
              </span>
            </button>
          )}
        </div>

        <div className="border-t border-outline-variant pt-gutter-md flex items-start justify-between gap-gutter-sm">
          <div className="min-w-0">
            <span className="font-label text-label-sm text-on-surface-variant">
              Delivery recipient
            </span>
            <h4 className="font-headline text-title-md text-on-surface">
              {activeOrder.patientName}
            </h4>
            <p className="font-body text-body-md text-on-surface-variant">
              {activeOrder.dropoffAddress}
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="money-amount text-mono-md text-primary">
              ₱{activeOrder.totalPrice.toFixed(2)}
            </span>
            <p className="font-body text-label-sm text-on-surface-variant">
              {activeOrder.paymentNote}
            </p>
          </div>
        </div>

        <a
          href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${activeOrder.boticaAddress}, ${activeOrder.boticaName}`)}&destination=${encodeURIComponent(activeOrder.dropoffAddress)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[44px] items-center justify-center gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-label text-label-sm text-primary"
        >
          <span className="material-symbols-outlined" aria-hidden="true">map</span>
          Open route in Google Maps
        </a>
        <p className="font-body text-label-sm text-on-surface-variant">Route link uses the saved delivery address. Live rider location is not shared.</p>
      </div>

      <footer className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
        {activeOrder.deliveryStep === 3 ? (
          <>
            {confirmationPending ? (
              <p role="status" className="rounded-md bg-primary-container px-gutter-md py-gutter-sm font-label text-label-md text-on-primary-container">
                Waiting for customer confirmation… The request expires after 15 minutes.
              </p>
            ) : (
              <button
                type="button"
                disabled={requestingConfirmation}
                onClick={onRequestCustomerConfirmation}
                className="min-h-[48px] w-full rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-65"
              >
                {requestingConfirmation
                  ? 'Requesting confirmation…'
                  : activeOrder.confirmationRequestedAt
                    ? 'Request app confirmation again'
                    : 'Ask customer to confirm in app'}
              </button>
            )}
            <label
              htmlFor="delivery-pin"
              className="font-label text-label-sm text-on-surface"
            >
              PIN fallback (if the customer cannot confirm in app)
            </label>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-gutter-sm">
              <input
                id="delivery-pin"
                type="text"
                inputMode="numeric"
                maxLength={4}
                autoComplete="off"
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
                ].filter(Boolean).join(' ')}
                className="min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm text-center font-mono text-mono-md tabular-nums tracking-[0.35em] text-on-surface disabled:opacity-65"
              />
              <button
                type="button"
                disabled={isPinLocked}
                onClick={onConfirmDelivery}
                className="min-h-[48px] w-full rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-65 transition-colors duration-state-change ease-state-change"
              >
                Complete Delivery
              </button>
            </div>
            <p
              id="delivery-pin-attempts"
              className={`font-body text-label-sm ${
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
                className="font-body text-label-sm text-error"
              >
                {pinError.message}
              </p>
            )}
            {isPinLocked && (
              <p id="delivery-pin-lockout" role="status" className="font-body text-label-sm text-error">
                Too many failed attempts. Try again in {remainingLockSeconds} seconds.
              </p>
            )}
          </>
        ) : (
          <button
            type="button"
            disabled={activeOrder.deliveryStep >= 4}
            onClick={onAdvanceStep}
            className="min-h-[48px] w-full rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-65 transition-colors duration-state-change ease-state-change"
          >
            {advanceButtonLabel}
          </button>
        )}
        {activeOrder.deliveryStep === 4 && (
          <p role="status" className="font-label text-label-sm text-success">
            {activeOrder.confirmationMethod === 'app' ? 'Confirmed by customer in app' : 'PIN verified'}
          </p>
        )}
        <button
          type="button"
          onClick={onOpenChat}
          className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant text-primary font-label text-label-lg hover:bg-surface-container-low transition-colors"
        >
          Message Customer
        </button>
      </footer>
    </article>
  </div>
);
