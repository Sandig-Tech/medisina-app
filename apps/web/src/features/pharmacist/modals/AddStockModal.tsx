import React, { useId, useMemo, useRef, useState } from 'react';
import { Camera, CheckCircle2, Package } from 'lucide-react';
import {
  MAX_BATCH_NUMBER_LENGTH,
  MAX_BRAND_NAME_LENGTH,
  MAX_DOSAGE_NOTE_LENGTH,
  MAX_MED_NAME_LENGTH,
  MAX_STOCK_COUNT,
  MAX_UNIT_PRICE,
} from '@medisina/shared';
import { uploadImage } from '../../../lib/api';
import type { PublishStockResult } from '../../../store/types';
import {
  DOSAGE_FORMS,
  DOSAGE_PRESET_CHIPS,
  PACKAGING_UNITS,
} from '../formConstants';
import { getDefaultExpiryDate } from '../utils';
import { Dialog } from '../../shared/Dialog';

interface AddStockModalProps {
  onClose: () => void;
  onPublish: (input: {
    medName: string;
    stockCount: number;
    unitPrice: number;
    dosage: string;
    attachToReminders: boolean;
    photoUrl?: string;
    genericName?: string;
    brandName?: string;
    dosageForm?: string;
    packagingUnit?: string;
    rxRequired?: boolean;
    expiryDate?: string;
    batchNumber?: string;
    reorderThreshold?: number;
  }) => Promise<PublishStockResult>;
  onNotify: (message: string) => void;
}

type FieldKey =
  | 'medName'
  | 'brandName'
  | 'stockCount'
  | 'unitPrice'
  | 'reorderThreshold'
  | 'batchNumber'
  | 'dosage';

type FieldErrors = Partial<Record<FieldKey, string>>;

function validateFields(values: {
  medName: string;
  brandName: string;
  stockCount: string;
  unitPrice: string;
  reorderThreshold: string;
  batchNumber: string;
  dosage: string;
}): FieldErrors {
  const errors: FieldErrors = {};

  const trimmedMed = values.medName.trim();
  if (!trimmedMed) {
    errors.medName = 'Enter the generic name and strength.';
  } else if (trimmedMed.length > MAX_MED_NAME_LENGTH) {
    errors.medName = `Must be ${MAX_MED_NAME_LENGTH} characters or fewer.`;
  }

  if (values.brandName.trim().length > MAX_BRAND_NAME_LENGTH) {
    errors.brandName = `Must be ${MAX_BRAND_NAME_LENGTH} characters or fewer.`;
  }

  const trimmedCount = values.stockCount.trim();
  const parsedCount = Number(trimmedCount);
  if (!trimmedCount || !Number.isInteger(parsedCount) || parsedCount < 1) {
    errors.stockCount = 'Enter a whole number greater than 0.';
  } else if (parsedCount > MAX_STOCK_COUNT) {
    errors.stockCount = `Maximum is ${MAX_STOCK_COUNT.toLocaleString()}.`;
  }

  const trimmedPrice = values.unitPrice.trim();
  const parsedPrice = Number(trimmedPrice);
  if (!trimmedPrice || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
    errors.unitPrice = 'Enter a price greater than ₱0.00.';
  } else if (parsedPrice > MAX_UNIT_PRICE) {
    errors.unitPrice = `Maximum is ₱${MAX_UNIT_PRICE.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`;
  } else if (!/^\d+(\.\d{1,2})?$/.test(trimmedPrice)) {
    errors.unitPrice = 'Use at most 2 decimal places.';
  }

  const trimmedThreshold = values.reorderThreshold.trim();
  const parsedThreshold = Number(trimmedThreshold);
  if (!trimmedThreshold || !Number.isInteger(parsedThreshold) || parsedThreshold < 1) {
    errors.reorderThreshold = 'Enter a whole number greater than 0.';
  } else if (parsedThreshold > MAX_STOCK_COUNT) {
    errors.reorderThreshold = `Maximum is ${MAX_STOCK_COUNT.toLocaleString()}.`;
  }

  if (values.batchNumber.trim().length > MAX_BATCH_NUMBER_LENGTH) {
    errors.batchNumber = `Must be ${MAX_BATCH_NUMBER_LENGTH} characters or fewer.`;
  }

  const trimmedDosage = values.dosage.trim();
  if (!trimmedDosage) {
    errors.dosage = 'Enter the recommended dosage.';
  } else if (trimmedDosage.length > MAX_DOSAGE_NOTE_LENGTH) {
    errors.dosage = `Must be ${MAX_DOSAGE_NOTE_LENGTH} characters or fewer.`;
  }

  return errors;
}

function mapServerErrorToField(message: string): { field?: FieldKey; message: string } {
  const lower = message.toLowerCase();
  if (lower.includes('numeric') && lower.includes('overflow')) {
    return {
      field: 'unitPrice',
      message: `Price is too large. Enter up to ₱${MAX_UNIT_PRICE.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`,
    };
  }
  if (lower.includes('unit price') || lower.includes('unit_price')) {
    return { field: 'unitPrice', message };
  }
  if (lower.includes('quantity') || lower.includes('stock_count')) {
    return { field: 'stockCount', message };
  }
  if (lower.includes('medicine name') || lower.includes('generic name') || lower.includes('med_name')) {
    return { field: 'medName', message };
  }
  if (lower.includes('brand name') || lower.includes('brand_name')) {
    return { field: 'brandName', message };
  }
  if (lower.includes('batch')) {
    return { field: 'batchNumber', message };
  }
  if (lower.includes('dosage')) {
    return { field: 'dosage', message };
  }
  return { message };
}

/** Picture-to-Stock modal (<15s flow) with full Philippine botica fields. */
export const AddStockModal: React.FC<AddStockModalProps> = ({
  onClose,
  onPublish,
  onNotify,
}) => {
  const formId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [snapStatus, setSnapStatus] = useState('Camera ready · no photo yet');
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [serverFieldError, setServerFieldError] = useState<{ field: FieldKey; message: string } | null>(null);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [captureStartedAt, setCaptureStartedAt] = useState<number | null>(null);

  const [medName, setMedName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [dosageForm, setDosageForm] = useState<string>('Tablet');
  const [packagingUnit, setPackagingUnit] = useState<string>('Per Tab/Cap');
  const [rxRequired, setRxRequired] = useState<boolean>(true);
  const [stockCount, setStockCount] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [reorderThreshold, setReorderThreshold] = useState<string>('15');
  const [expiryDate, setExpiryDate] = useState<string>(getDefaultExpiryDate);
  const [batchNumber, setBatchNumber] = useState<string>('');
  const [dosage, setDosage] = useState<string>('');
  const [attachReminders, setAttachReminders] = useState(true);

  const validationErrors = useMemo(
    () =>
      validateFields({
        medName,
        brandName,
        stockCount,
        unitPrice,
        reorderThreshold,
        batchNumber,
        dosage,
      }),
    [medName, brandName, stockCount, unitPrice, reorderThreshold, batchNumber, dosage]
  );

  const getFieldError = (field: FieldKey): string | undefined => {
    if (serverFieldError?.field === field) return serverFieldError.message;
    if (submitted || touched[field]) return validationErrors[field];
    return undefined;
  };

  const clearServerFieldError = (field: FieldKey) => {
    if (serverFieldError?.field === field) setServerFieldError(null);
    if (publishError) setPublishError(null);
  };

  const markTouched = (field: FieldKey) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const inputClass = (field: FieldKey, extra = '') =>
    `min-h-[46px] w-full rounded-md border px-gutter-md transition-colors focus:bg-surface-container-lowest ${
      getFieldError(field)
        ? 'border-error bg-error-container/25 focus:border-error'
        : 'border-outline-variant bg-surface-container-low focus:border-primary'
    } ${extra}`;

  const handleFileCapture = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setCapturedFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedPhotoUrl(reader.result);
        setCaptureStartedAt(Date.now());
        setSnapStatus('Photo captured · timer running');
        onNotify('Packaging photo captured — verify fields & publish');
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (uploading || publishing) return;
    setSubmitted(true);
    setServerFieldError(null);

    if (Object.keys(validationErrors).length > 0) {
      setPublishError('Fix the highlighted fields above before publishing.');
      return;
    }
    setPublishError(null);

    const parsedCount = Number(stockCount);
    const parsedPrice = Number(unitPrice);
    const parsedThreshold = Number(reorderThreshold);

    let photoUrl: string | undefined;
    if (capturedFile) {
      setUploading(true);
      try {
        photoUrl = await uploadImage(capturedFile, 'stock-photos');
      } catch (error) {
        setPublishError(error instanceof Error ? error.message : 'Photo upload failed.');
        return;
      } finally {
        setUploading(false);
      }
    }

    setPublishing(true);
    try {
      const result = await onPublish({
        medName: medName.trim(),
        genericName: medName.trim(),
        brandName: brandName.trim() || undefined,
        dosageForm,
        packagingUnit,
        rxRequired,
        stockCount: parsedCount,
        unitPrice: parsedPrice,
        reorderThreshold: parsedThreshold,
        expiryDate: expiryDate || undefined,
        batchNumber: batchNumber.trim() || undefined,
        dosage: dosage.trim(),
        attachToReminders: attachReminders,
        photoUrl,
      });
      if (!result.success) {
        const mapped = mapServerErrorToField(result.error);
        if (mapped.field) {
          setServerFieldError({ field: mapped.field, message: mapped.message });
          setPublishError('Check the highlighted field above and try again.');
        } else {
          setPublishError(mapped.message);
        }
        return;
      }

      const elapsedSec =
        captureStartedAt === null ? null : ((Date.now() - captureStartedAt) / 1000).toFixed(1);
      onNotify(
        elapsedSec === null
          ? `${medName.trim()} (${result.stockCode}) published.`
          : `${medName.trim()} (${result.stockCode}) published in ${elapsedSec}s.`
      );
      onClose();
    } catch (error) {
      const raw = error instanceof Error ? error.message : 'Stock could not be published. Try again.';
      const mapped = mapServerErrorToField(raw);
      if (mapped.field) {
        setServerFieldError({ field: mapped.field, message: mapped.message });
        setPublishError('Check the highlighted field above and try again.');
      } else {
        setPublishError(mapped.message);
      }
    } finally {
      setPublishing(false);
    }
  };

  const medNameError = getFieldError('medName');
  const brandNameError = getFieldError('brandName');
  const stockCountError = getFieldError('stockCount');
  const unitPriceError = getFieldError('unitPrice');
  const reorderError = getFieldError('reorderThreshold');
  const batchError = getFieldError('batchNumber');
  const dosageError = getFieldError('dosage');

  return (
    <Dialog
      open
      eyebrow="Picture-to-Stock"
      title="Add Stock"
      subtitle="Fast FEFO shelf entry (<15s)"
      closeLabel="Close Add Stock modal"
      maxWidthClass="max-w-lg"
      disableClose={uploading || publishing}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          {publishError && (
            <p role="alert" className="rounded-md bg-error-container px-gutter-md py-2 font-label text-label-sm text-on-error-container">
              {publishError}
            </p>
          )}
          <button
            type="submit"
            form={formId}
            disabled={uploading || publishing}
            className="min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover disabled:opacity-60"
          >
            {uploading ? 'Uploading photo…' : publishing ? 'Publishing…' : 'Publish to Live Stock'}
          </button>
        </div>
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileCapture}
        className="hidden"
      />

      <div className="flex flex-col gap-gutter-md">
        {/* Capture Card */}
        <div className="flex items-center justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md">
          <div className="flex min-w-0 items-center gap-gutter-sm">
            {capturedPhotoUrl ? (
              <img
                src={capturedPhotoUrl}
                alt="Captured medicine packaging"
                className="size-14 shrink-0 rounded-md border border-outline-variant object-cover"
              />
            ) : (
              <div className="grid size-14 shrink-0 place-items-center rounded-md bg-primary-container text-primary">
                <Package className="size-6" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-label text-label-sm text-on-surface">
                <span>Box Photo</span>
                {capturedPhotoUrl && (
                  <CheckCircle2 className="size-4 text-secondary" aria-hidden="true" />
                )}
              </p>
              <p className="truncate font-body text-xs text-on-surface-variant">{snapStatus}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md bg-primary px-gutter-md font-label text-label-sm text-on-primary transition-colors hover:bg-primary-hover"
          >
            <Camera className="size-4" aria-hidden="true" />
            <span>{capturedPhotoUrl ? 'Retake' : 'Snap'}</span>
          </button>
        </div>

        <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
          <div className="grid gap-gutter-sm sm:grid-cols-2">
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="flex items-baseline justify-between gap-2 font-label text-label-sm text-on-surface">
                <span>Generic Name &amp; Strength *</span>
                <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                  {medName.length}/{MAX_MED_NAME_LENGTH}
                </span>
              </span>
              <input
                type="text"
                required
                maxLength={MAX_MED_NAME_LENGTH}
                value={medName}
                aria-invalid={Boolean(medNameError)}
                aria-describedby={medNameError ? `${formId}-medName-err` : undefined}
                onChange={(event) => {
                  setMedName(event.target.value);
                  clearServerFieldError('medName');
                  markTouched('medName');
                }}
                onBlur={() => markTouched('medName')}
                placeholder="e.g. Amlodipine 5mg"
                className={inputClass('medName', 'font-body text-body-md text-on-surface')}
              />
              {medNameError && (
                <span id={`${formId}-medName-err`} role="alert" className="font-body text-xs text-error">
                  {medNameError}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="flex items-baseline justify-between gap-2 font-label text-label-sm text-on-surface">
                <span>Brand Name (optional)</span>
                <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                  {brandName.length}/{MAX_BRAND_NAME_LENGTH}
                </span>
              </span>
              <input
                type="text"
                maxLength={MAX_BRAND_NAME_LENGTH}
                value={brandName}
                aria-invalid={Boolean(brandNameError)}
                aria-describedby={brandNameError ? `${formId}-brandName-err` : undefined}
                onChange={(event) => {
                  setBrandName(event.target.value);
                  clearServerFieldError('brandName');
                  markTouched('brandName');
                }}
                onBlur={() => markTouched('brandName')}
                placeholder="e.g. Norvasc, Biogesic"
                className={inputClass('brandName', 'font-body text-body-md text-on-surface')}
              />
              {brandNameError && (
                <span id={`${formId}-brandName-err`} role="alert" className="font-body text-xs text-error">
                  {brandNameError}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface">Dosage Form</span>
              <select
                value={dosageForm}
                onChange={(event) => setDosageForm(event.target.value)}
                className="min-h-[46px] w-full rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface focus:border-primary"
              >
                {DOSAGE_FORMS.map((form) => (
                  <option key={form} value={form}>
                    {form}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface">Packaging Unit</span>
              <select
                value={packagingUnit}
                onChange={(event) => setPackagingUnit(event.target.value)}
                className="min-h-[46px] w-full rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface focus:border-primary"
              >
                {PACKAGING_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-col gap-2 rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div>
                <span className="block font-label text-label-sm text-on-surface">
                  Prescription Requirement
                </span>
                <span className="block font-body text-xs text-on-surface-variant">
                  {rxRequired
                    ? 'Customers must upload a prescription photo to pre-order.'
                    : 'Over-the-counter: no prescription photo required.'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Prescription requirement">
                {[
                  { value: true, label: 'Rx Required' },
                  { value: false, label: 'OTC' },
                ].map((opt) => (
                  <button
                    key={String(opt.value)}
                    type="button"
                    aria-pressed={rxRequired === opt.value}
                    onClick={() => setRxRequired(opt.value)}
                    className={`min-h-[44px] rounded-md px-gutter-md font-label text-label-sm transition-colors ${
                      rxRequired === opt.value
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface">Quantity *</span>
              <input
                type="number"
                min={1}
                max={MAX_STOCK_COUNT}
                step={1}
                required
                value={stockCount}
                aria-invalid={Boolean(stockCountError)}
                aria-describedby={stockCountError ? `${formId}-stockCount-err` : undefined}
                onChange={(event) => {
                  setStockCount(event.target.value);
                  clearServerFieldError('stockCount');
                  markTouched('stockCount');
                }}
                onBlur={() => markTouched('stockCount')}
                className={inputClass('stockCount', 'px-gutter-sm font-mono text-mono-md text-on-surface tabular-nums')}
              />
              {stockCountError && (
                <span id={`${formId}-stockCount-err`} role="alert" className="font-body text-xs text-error">
                  {stockCountError}
                </span>
              )}
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface">Unit price (₱) *</span>
              <input
                type="number"
                min={0.01}
                max={MAX_UNIT_PRICE}
                step={0.01}
                required
                value={unitPrice}
                aria-invalid={Boolean(unitPriceError)}
                aria-describedby={unitPriceError ? `${formId}-unitPrice-err` : undefined}
                onChange={(event) => {
                  setUnitPrice(event.target.value);
                  clearServerFieldError('unitPrice');
                  markTouched('unitPrice');
                }}
                onBlur={() => markTouched('unitPrice')}
                className={inputClass('unitPrice', 'money-amount px-gutter-sm text-mono-md text-on-surface')}
              />
              {unitPriceError && (
                <span id={`${formId}-unitPrice-err`} role="alert" className="font-body text-xs text-error">
                  {unitPriceError}
                </span>
              )}
            </label>
            <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
              <span className="font-label text-label-sm text-on-surface">Low Alert</span>
              <input
                type="number"
                min={1}
                max={MAX_STOCK_COUNT}
                step={1}
                value={reorderThreshold}
                aria-invalid={Boolean(reorderError)}
                aria-describedby={reorderError ? `${formId}-reorder-err` : undefined}
                onChange={(event) => {
                  setReorderThreshold(event.target.value);
                  clearServerFieldError('reorderThreshold');
                  markTouched('reorderThreshold');
                }}
                onBlur={() => markTouched('reorderThreshold')}
                className={inputClass('reorderThreshold', 'px-gutter-sm font-mono text-mono-md text-on-surface tabular-nums')}
              />
              {reorderError && (
                <span id={`${formId}-reorder-err`} role="alert" className="font-body text-xs text-error">
                  {reorderError}
                </span>
              )}
            </label>
          </div>

          <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface">FEFO Expiry</span>
              <input
                type="date"
                value={expiryDate}
                onChange={(event) => setExpiryDate(event.target.value)}
                className="min-h-[46px] w-full rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-mono text-mono-sm text-on-surface focus:border-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="flex items-baseline justify-between gap-2 font-label text-label-sm text-on-surface">
                <span>Batch / Lot #</span>
                <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                  {batchNumber.length}/{MAX_BATCH_NUMBER_LENGTH}
                </span>
              </span>
              <input
                type="text"
                maxLength={MAX_BATCH_NUMBER_LENGTH}
                value={batchNumber}
                aria-invalid={Boolean(batchError)}
                aria-describedby={batchError ? `${formId}-batch-err` : undefined}
                onChange={(event) => {
                  setBatchNumber(event.target.value);
                  clearServerFieldError('batchNumber');
                  markTouched('batchNumber');
                }}
                onBlur={() => markTouched('batchNumber')}
                placeholder="Optional"
                className={inputClass('batchNumber', 'px-gutter-sm font-mono text-mono-sm text-on-surface')}
              />
              {batchError && (
                <span id={`${formId}-batch-err`} role="alert" className="font-body text-xs text-error">
                  {batchError}
                </span>
              )}
            </label>
          </div>

          <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="flex items-baseline justify-between gap-2 font-label text-label-sm text-on-surface">
                <span>Recommended Dosage (for Reminders) *</span>
                <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                  {dosage.length}/{MAX_DOSAGE_NOTE_LENGTH}
                </span>
              </span>
              <input
                type="text"
                required
                maxLength={MAX_DOSAGE_NOTE_LENGTH}
                value={dosage}
                aria-invalid={Boolean(dosageError)}
                aria-describedby={dosageError ? `${formId}-dosage-err` : undefined}
                onChange={(event) => {
                  setDosage(event.target.value);
                  clearServerFieldError('dosage');
                  markTouched('dosage');
                }}
                onBlur={() => markTouched('dosage')}
                placeholder="e.g. 1 tab daily after breakfast"
                className={inputClass('dosage', 'font-body text-body-md text-on-surface')}
              />
              {dosageError && (
                <span id={`${formId}-dosage-err`} role="alert" className="font-body text-xs text-error">
                  {dosageError}
                </span>
              )}
            </label>
            <div className="flex flex-wrap gap-2" aria-label="Dosage quick presets">
              {DOSAGE_PRESET_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setDosage(chip);
                    clearServerFieldError('dosage');
                    markTouched('dosage');
                  }}
                  className="min-h-[44px] rounded-full border border-outline-variant bg-surface-container-low px-gutter-md font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container"
                >
                  {chip}
                </button>
              ))}
            </div>
            <label className="flex min-h-[46px] cursor-pointer items-center gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-low px-gutter-md">
              <input
                type="checkbox"
                checked={attachReminders}
                onChange={(event) => setAttachReminders(event.target.checked)}
                className="size-4 rounded-sm accent-primary"
              />
              <span className="font-body text-body-md text-on-surface">
                Attach dosage to patient&apos;s reminder queue
              </span>
            </label>
          </div>
        </form>
      </div>
    </Dialog>
  );
};
