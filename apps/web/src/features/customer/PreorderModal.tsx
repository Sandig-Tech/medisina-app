import React, { useRef } from 'react';
import { CheckCircle2, FileUp, ShieldAlert } from 'lucide-react';
import type { CheckoutDetails, StockItem } from '../../store/medisinaStore';
import { uploadImage } from '../../lib/api';
import { Dialog } from '../shared/Dialog';

interface PreorderModalProps {
  item: StockItem;
  preorderQty: number;
  quantityChoices: number[];
  seniorDiscount: boolean;
  resetaFilename: string;
  resetaUploadPath: string | null;
  checkoutDetails: CheckoutDetails;
  orderSubmitting: boolean;
  checkoutFailed: boolean;
  error: string | null;
  onClose: () => void;
  onQtyChange: (qty: number) => void;
  onDetailsChange: (updater: (current: CheckoutDetails) => CheckoutDetails) => void;
  onResetaStateChange: (filename: string, path: string | null) => void;
  onNotify: (msg: string) => void;
  onConfirm: () => void;
}

export const PreorderModal: React.FC<PreorderModalProps> = ({
  item,
  preorderQty,
  quantityChoices,
  seniorDiscount,
  resetaFilename,
  resetaUploadPath,
  checkoutDetails,
  orderSubmitting,
  checkoutFailed,
  error,
  onClose,
  onQtyChange,
  onDetailsChange,
  onResetaStateChange,
  onNotify,
  onConfirm,
}) => {
  const uploadSeqRef = useRef(0);
  const unitPrice = seniorDiscount ? item.basePrice * 0.8 : item.basePrice;
  const totalEstimate = unitPrice * Math.max(0, preorderQty);
  const invalidQty = !Number.isInteger(preorderQty) || preorderQty < 1 || preorderQty > item.stockCount;
  const missingRx = item.rxRequired && !resetaUploadPath;

  return (
    <Dialog
      open
      title={item.medName}
      subtitle={item.boticaName}
      eyebrow={item.rxRequired ? 'Rx Pre-Order' : 'OTC Pre-Order'}
      closeLabel="Close pre-order sheet"
      disableClose={orderSubmitting}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex items-baseline justify-between gap-gutter-md">
            <span className="font-body text-label-sm text-on-surface-variant">
              Estimated total ({Math.max(0, preorderQty)} tabs{seniorDiscount ? ', -20% est.' : ''})
            </span>
            <span className="money-amount text-headline-md text-primary">
              ₱{totalEstimate.toFixed(2)}
            </span>
          </div>
          <button
            type="button"
            disabled={orderSubmitting || item.stockCount === 0 || invalidQty || missingRx}
            onClick={onConfirm}
            className="min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
          >
            {orderSubmitting ? 'Submitting order…' : 'Confirm Pre-Order'}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-gutter-md">
        {/* Reseta Photo Dropzone */}
        <label
          className={`flex cursor-pointer flex-col gap-gutter-sm rounded-lg border border-dashed p-gutter-md transition-colors sm:flex-row sm:items-center sm:gap-gutter-md ${
            resetaUploadPath
              ? 'border-secondary bg-success-container/40'
              : item.rxRequired
                ? 'border-primary/45 bg-primary-container/35 hover:bg-primary-container/55'
                : 'border-outline-variant bg-surface-container-low hover:bg-surface-container'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-gutter-md">
            <span
              className={`grid size-11 shrink-0 place-items-center rounded-md ${
                resetaUploadPath
                  ? 'bg-secondary text-on-secondary'
                  : 'bg-primary-container text-primary'
              }`}
            >
              {resetaUploadPath ? (
                <CheckCircle2 className="size-5" aria-hidden="true" />
              ) : (
                <FileUp className="size-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-label text-label-sm text-on-surface">
                {resetaFilename}
                {item.rxRequired && !resetaUploadPath && (
                  <span className="ml-1.5 rounded-sm bg-error-container px-1.5 py-0.5 font-label text-xs font-semibold text-on-error-container">
                    Required
                  </span>
                )}
              </p>
              <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                {item.rxRequired
                  ? 'Tap “Upload photo” to attach a clear image of your prescription (JPG/PNG). Stored privately for pharmacy verification.'
                  : 'Optional: tap “Upload photo” to attach a clear image of your prescription. Original checked at counter.'}
              </p>
            </div>
          </div>
          <span
            className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-md px-gutter-md font-label text-xs font-semibold whitespace-nowrap ${
              resetaUploadPath
                ? 'border border-secondary/30 bg-surface-container-lowest text-secondary'
                : 'bg-primary text-on-primary shadow-[var(--shadow-xs)]'
            }`}
          >
            <FileUp className="size-4" aria-hidden="true" />
            <span>{resetaUploadPath ? 'Change photo' : 'Upload photo'}</span>
          </span>
          <input
            type="file"
            accept="image/*"
            aria-label={item.rxRequired ? 'Upload required prescription photo' : 'Upload optional prescription photo'}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              if (!file.type.startsWith('image/')) {
                onNotify('Please select an image file (JPG, PNG, or WebP).');
                return;
              }
              const seq = ++uploadSeqRef.current;
              onResetaStateChange(`Uploading ${file.name}…`, null);
              uploadImage(file, 'reseta')
                .then((path) => {
                  if (seq !== uploadSeqRef.current) return;
                  onResetaStateChange(`Reseta: ${file.name}`, path);
                })
                .catch(() => {
                  if (seq !== uploadSeqRef.current) return;
                  onResetaStateChange('Upload failed — tap to try again', null);
                  onNotify("The photo couldn't be uploaded. Try again.");
                });
            }}
          />
        </label>

        {/* Quantity */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-on-surface">Quantity</span>
            <span className="font-body text-xs text-on-surface-variant tabular-nums">
              {item.stockCount} available
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {quantityChoices.map((qty) => (
              <button
                key={qty}
                type="button"
                onClick={() => onQtyChange(qty)}
                className={`min-h-[44px] rounded-md border px-gutter-md font-mono text-mono-sm tabular-nums transition-colors ${
                  preorderQty === qty
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                }`}
              >
                {qty} tabs
              </button>
            ))}
            <label className="flex items-center gap-2 font-label text-label-sm text-on-surface-variant">
              <span>Other</span>
              <input
                type="number"
                min={1}
                max={item.stockCount}
                inputMode="numeric"
                value={quantityChoices.includes(preorderQty) ? '' : preorderQty || ''}
                placeholder={`1–${item.stockCount}`}
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  onQtyChange(Number.isFinite(parsed) ? parsed : 0);
                }}
                className="min-h-[44px] w-24 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-mono text-mono-sm text-on-surface tabular-nums focus:border-primary"
              />
            </label>
          </div>
          {invalidQty && (
            <p role="alert" className="font-body text-xs text-error">
              Enter a whole number quantity between 1 and {item.stockCount}.
            </p>
          )}
        </div>

        {/* Recipient Details */}
        <div className="grid gap-gutter-sm border-t border-outline-variant pt-gutter-md sm:grid-cols-2">
          <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
            Patient or recipient
            <input
              required
              value={checkoutDetails.patientName}
              onChange={(event) =>
                onDetailsChange((current) => ({ ...current, patientName: event.target.value }))
              }
              className="min-h-[46px] min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
            Caregiver
            <input
              value={checkoutDetails.caregiverName}
              onChange={(event) =>
                onDetailsChange((current) => ({ ...current, caregiverName: event.target.value }))
              }
              className="min-h-[46px] min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
            Contact number
            <input
              required
              type="tel"
              value={checkoutDetails.phone}
              onChange={(event) =>
                onDetailsChange((current) => ({ ...current, phone: event.target.value }))
              }
              className="min-h-[46px] min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
            Payment method
            <select
              value={checkoutDetails.paymentNote}
              onChange={(event) =>
                onDetailsChange((current) => ({ ...current, paymentNote: event.target.value }))
              }
              className="min-h-[46px] min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            >
              <option>Cash on delivery</option>
              <option>Pay at pharmacy</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface sm:col-span-2">
            Delivery address
            <input
              required
              value={checkoutDetails.dropoffAddress}
              onChange={(event) =>
                onDetailsChange((current) => ({ ...current, dropoffAddress: event.target.value }))
              }
              className="min-h-[46px] min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
          </label>
        </div>

        <p className="flex items-start gap-2 rounded-md border border-outline-variant bg-surface-container-low p-gutter-sm font-body text-xs text-on-surface-variant">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>
            No payment is processed online. Pharmacy staff verify the original prescription and any Senior/PWD ID eligibility before release.
          </span>
        </p>

        {item.stockCount === 0 && (
          <p role="alert" className="rounded-md bg-error-container p-gutter-sm font-body text-label-sm text-on-error-container">
            No stock is currently available for this item.
          </p>
        )}
        {missingRx && (
          <p role="alert" className="rounded-md bg-error-container p-gutter-sm font-body text-label-sm text-on-error-container">
            A prescription photo is required for this medicine. Upload it above to continue.
          </p>
        )}
        {checkoutFailed && (
          <p role="alert" className="rounded-md bg-error-container p-gutter-sm font-body text-label-sm text-on-error-container">
            {error ?? 'The order could not be placed. Check stock availability and try again.'}
          </p>
        )}
      </div>
    </Dialog>
  );
};
