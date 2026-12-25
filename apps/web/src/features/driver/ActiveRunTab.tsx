import React from 'react';
import { formatOrderNumber } from '../../lib/format';
import type { DriverQueueTicket, ResetaOrder } from '../../store/medisinaStore';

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
  onDeliveryPinChange,
  onConfirmDelivery,
  onAskCustomerForPin,
  onAdvanceStep,
  onOpenChat,
  onSelectActiveRun,
  onWithdrawRun,
}) => (
  <div role="tabpanel" className="mt-gutter-lg flex flex-col gap-gutter-lg">
    <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
      <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
        <span
          title={activeOrder.orderNumber}
          className="font-mono text-mono-sm text-primary tabular-nums"
        >
          ORDER {formatOrderNumber(activeOrder.orderNumber)}
        </span>
        <span className="font-label text-label-sm text-secondary whitespace-nowrap">
          {stepLabel}
        </span>
      </div>
      {activeRuns.length > 1 && (
        <label className="flex min-w-0 flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
          Switch active run
          <select
            value={activeOrder.id}
            onChange={(event) => onSelectActiveRun(event.target.value)}
            aria-label="Select active delivery run"
            className="min-h-[44px] w-full min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface"
          >
            {activeRuns.map((run) => (
              <option key={run.id} value={run.id}>{formatOrderNumber(run.orderNumber)} · {run.patientName}</option>
            ))}
          </select>
        </label>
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
    </div>

    <article className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-gutter-md">
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="min-w-0">
            <span className="font-label text-label-sm text-on-surface-variant">
              Pickup Botica
            </span>
            <h3 className="font-headline text-title-md text-on-surface">
              {activeOrder.boticaName}
            </h3>
            <p className="font-body text-body-md text-on-surface-variant">
              {activeOrder.boticaAddress} · {activeOrder.medSummary}
            </p>
          </div>
        </div>

        <div className="border-t border-outline-variant pt-gutter-md flex items-start justify-between gap-gutter-sm">
          <div className="min-w-0">
            <span className="font-label text-label-sm text-on-surface-variant">
              Drop-off Patient
            </span>
            <h4 className="font-headline text-title-md text-on-surface">
              {activeOrder.patientName}
            </h4>
            <p className="font-body text-body-md text-on-surface-variant">
              {activeOrder.dropoffAddress}
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="font-mono text-mono-md text-primary tabular-nums">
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
            <label
              htmlFor="delivery-pin"
              className="font-label text-label-sm text-on-surface"
            >
              Customer&apos;s delivery PIN
            </label>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-gutter-sm">
              <input
                id="delivery-pin"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={deliveryPin}
                disabled={isPinLocked}
                onChange={(event) =>
                  onDeliveryPinChange(event.target.value.replace(/\D/g, '').slice(0, 4))
                }
                aria-describedby={
                  pinError?.orderId === activeOrder.id
                    ? 'delivery-pin-error'
                    : undefined
                }
                className="min-h-[48px] w-full px-gutter-md rounded-md bg-surface-container-low border border-outline-variant text-body-md text-on-surface disabled:opacity-65"
              />
              <button
                type="button"
                disabled={isPinRequestLocked}
                onClick={onAskCustomerForPin}
                className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant text-primary font-label text-label-sm hover:bg-surface-container-low disabled:opacity-65 transition-colors"
              >
                {isPinRequestLocked
                  ? `Request sent (${pinRequestRemainingSeconds}s)`
                  : 'Ask customer for PIN'}
              </button>
            </div>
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
              <p role="status" className="font-body text-label-sm text-error">
                Too many failed attempts. Try again in {remainingLockSeconds} seconds.
              </p>
            )}
            <button
              type="button"
              disabled={isPinLocked}
              onClick={onConfirmDelivery}
              className="min-h-[48px] w-full rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary/90 disabled:opacity-65 transition-colors duration-state-change ease-state-change"
            >
              Complete Delivery
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={activeOrder.deliveryStep >= 4}
            onClick={onAdvanceStep}
            className="min-h-[48px] w-full rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary/90 disabled:opacity-65 transition-colors duration-state-change ease-state-change"
          >
            {advanceButtonLabel}
          </button>
        )}
        {activeOrder.deliveryStep === 4 && (
          <p role="status" className="font-label text-label-sm text-success">
            PIN verified
          </p>
        )}
        <button
          type="button"
          onClick={onOpenChat}
          className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant text-primary font-label text-label-lg hover:bg-surface-container-low transition-colors"
        >
          Message Customer
        </button>
        {activeOrder.deliveryStep === 1 && (
          <button
            type="button"
            onClick={onWithdrawRun}
            className="min-h-[44px] self-center rounded-md border border-error/40 bg-surface-container-lowest px-gutter-lg font-label text-label-sm text-error hover:bg-error-container"
          >
            Withdraw this run
          </button>
        )}
      </footer>
    </article>
  </div>
);
