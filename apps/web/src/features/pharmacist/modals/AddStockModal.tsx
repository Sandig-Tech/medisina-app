import React, { useRef, useState } from 'react';
import { uploadImage } from '../../../lib/api';
import type { PublishStockResult } from '../../../store/types';
import {
  DOSAGE_FORMS,
  DOSAGE_PRESET_CHIPS,
  PACKAGING_UNITS,
} from '../formConstants';
import { getDefaultExpiryDate } from '../utils';
import { motion } from 'motion/react';
import { overlayMotion, sheetMotion } from '../../../lib/motion';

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

/** Accessible Picture-to-Stock modal (<15s flow) with full Philippine botica fields. */
export const AddStockModal: React.FC<AddStockModalProps> = ({
  onClose,
  onPublish,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [snapStatus, setSnapStatus] = useState('OCR ready · no photo yet');
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);
  /** The raw image; uploaded to POST /uploads when the pharmacist publishes. */
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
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

  const handleFileCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCapturedFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedPhotoUrl(reader.result);
        setCaptureStartedAt(Date.now());
        setSnapStatus('Photo captured · live timer running');
        onNotify('Packaging photo captured — verify fields & publish');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading || publishing) return;
    const errors: Record<string, string> = {};
    if (!medName.trim()) {
      errors.medName = 'Enter a generic medicine name and strength.';
    } else if (medName.trim().length > 120) {
      errors.medName = 'Use 120 characters or fewer.';
    }
    if (!dosage.trim()) {
      errors.dosage = 'Enter the recommended dosage.';
    } else if (dosage.trim().length > 120) {
      errors.dosage = 'Use 120 characters or fewer.';
    }
    const parsedCount = Number(stockCount);
    const parsedPrice = Number(unitPrice);
    const parsedThreshold = Number(reorderThreshold);
    if (!Number.isInteger(parsedCount) || parsedCount < 1) {
      errors.stockCount = 'Enter a whole-number quantity greater than zero.';
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 99999999.99) {
      errors.unitPrice = 'Enter a price from ₱0.01 to ₱99,999,999.99.';
    }
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 1) {
      errors.reorderThreshold = 'Enter a whole-number alert greater than zero.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setPublishError(null);

    // Shelf photo goes to the private bucket first; the API stores the path.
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
        setPublishError('error' in result ? result.error : 'Stock could not be published. Try again.');
        return;
      }

      const elapsedSec =
        captureStartedAt === null ? null : ((Date.now() - captureStartedAt) / 1000).toFixed(1);
      onNotify(
        elapsedSec === null
          ? `${medName} (${result.stockCode}) published.`
          : `${medName} (${result.stockCode}) published in ${elapsedSec}s.`
      );
      onClose();
    } catch (error) {
      setPublishError(
        error instanceof Error ? error.message : 'Stock could not be published. Try again.'
      );
    } finally {
      setPublishing(false);
    }
  };

  return (
    <motion.div {...overlayMotion}
      role="dialog"
      aria-modal="true"
      aria-label="Add Stock Picture-to-Stock"
      onClick={onClose}
      className="fixed inset-0 z-40 bg-on-surface/60 flex items-center justify-center p-page-margin"
    >
      <motion.div {...sheetMotion}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
      >
        <div className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-sm">
          <div className="min-w-0">
            <h3 className="font-headline text-headline-md text-on-surface">Add Stock</h3>
            <p className="font-body text-label-sm text-on-surface-variant">
              Picture-to-Stock &amp; FEFO shelf entry (&lt;15s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Add Stock modal"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md bg-surface-container text-on-surface hover:bg-surface-container-high shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileCapture}
          className="hidden"
        />

        {/* Capture Card */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-xs">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 inline-flex items-center justify-center gap-gutter-xs min-h-[44px] px-gutter-md rounded-md bg-primary text-on-primary font-label text-label-sm whitespace-nowrap hover:bg-primary/90 transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                photo_camera
              </span>
              <span>Snap</span>
            </button>
          </div>

          <div className="bg-surface-container-low border border-outline-variant rounded-DEFAULT p-gutter-sm flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              {capturedPhotoUrl ? (
                <img
                  src={capturedPhotoUrl}
                  alt="Captured medicine packaging"
                  className="w-11 h-11 rounded-DEFAULT object-cover shrink-0 border border-outline-variant"
                />
              ) : (
                <div className="w-11 h-11 rounded-DEFAULT bg-primary text-on-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    inventory_2
                  </span>
                </div>
              )}
              <div className="min-w-0">
                <p className="font-label text-label-sm text-on-surface">Box Photo</p>
                <p className="font-mono text-mono-sm text-on-surface-variant truncate">
                  {snapStatus}
                </p>
              </div>
            </div>
            <span
              className="material-symbols-outlined text-title-md text-primary shrink-0"
              aria-hidden="true"
            >
              check_circle
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          {/* Medicine Identity Card */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">
                Generic Name &amp; Strength
              </span>
              <input
                type="text"
                required
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                maxLength={120}
                aria-invalid={Boolean(fieldErrors.medName)}
                className="w-full min-h-[44px] px-gutter-md rounded-md bg-surface-container-low border border-outline-variant text-body-md text-on-surface"
              />
              {fieldErrors.medName && <span role="alert" className="font-body text-label-sm text-error">{fieldErrors.medName}</span>}
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">
                Brand Name (optional)
              </span>
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="e.g. Norvasc, Biogesic"
                className="w-full min-h-[44px] px-gutter-md rounded-md bg-surface-container-low border border-outline-variant text-body-md text-on-surface"
              />
            </label>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface">Dosage Form</span>
                <select
                  value={dosageForm}
                  onChange={(e) => setDosageForm(e.target.value)}
                  className="w-full min-h-[44px] px-gutter-sm rounded-md bg-surface-container-low border border-outline-variant text-body-md text-on-surface"
                >
                  {DOSAGE_FORMS.map((form) => (
                    <option key={form} value={form}>
                      {form}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface">Packaging Unit</span>
                <select
                  value={packagingUnit}
                  onChange={(e) => setPackagingUnit(e.target.value)}
                  className="w-full min-h-[44px] px-gutter-sm rounded-md bg-surface-container-low border border-outline-variant text-body-md text-on-surface"
                >
                  {PACKAGING_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">Dispensing Class</span>
              <div className="grid grid-cols-2 gap-gutter-xs">
                {[
                  { value: true, label: 'Rx Required' },
                  { value: false, label: 'OTC' },
                ].map((opt) => (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => setRxRequired(opt.value)}
                    className={`min-h-[36px] px-gutter-sm rounded-DEFAULT font-label text-label-sm transition-colors ${
                      rxRequired === opt.value
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container text-on-surface'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Pricing, Quantity & FEFO Card */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
            <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-3">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface">Quantity *</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={stockCount}
                  onChange={(e) => setStockCount(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.stockCount)}
                  className="w-full min-h-[44px] px-gutter-sm rounded-md bg-surface-container-low border border-outline-variant font-mono text-mono-md text-on-surface tabular-nums"
                />
                {fieldErrors.stockCount && <span role="alert" className="font-body text-label-sm text-error">{fieldErrors.stockCount}</span>}
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface">Unit price (₱) *</span>
                <input
                  type="number"
                  min={0.01}
                  step={0.01}
                  max={99999999.99}
                  required
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.unitPrice)}
                  className="w-full min-h-[44px] px-gutter-sm rounded-md bg-surface-container-low border border-outline-variant money-amount text-mono-md text-on-surface"
                />
                {fieldErrors.unitPrice && <span role="alert" className="font-body text-label-sm text-error">{fieldErrors.unitPrice}</span>}
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface">Low Alert</span>
                <input
                  type="number"
                  min={1}
                  value={reorderThreshold}
                  onChange={(e) => setReorderThreshold(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.reorderThreshold)}
                  className="w-full min-h-[44px] px-gutter-sm rounded-md bg-surface-container-low border border-outline-variant font-mono text-mono-md text-on-surface tabular-nums"
                />
                {fieldErrors.reorderThreshold && <span role="alert" className="font-body text-label-sm text-error">{fieldErrors.reorderThreshold}</span>}
              </label>
            </div>

            <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface">FEFO Expiry</span>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full min-h-[44px] px-gutter-sm rounded-md bg-surface-container-low border border-outline-variant font-mono text-mono-sm text-on-surface"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface">Batch / Lot #</span>
                <input
                  type="text"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] px-gutter-sm rounded-md bg-surface-container-low border border-outline-variant font-mono text-mono-sm text-on-surface"
                />
              </label>
            </div>
          </div>

          {/* Dosage & Reminder Card */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface">
                Recommended Dosage (for Reminders) *
              </span>
              <input
                type="text"
                required
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                maxLength={120}
                aria-invalid={Boolean(fieldErrors.dosage)}
                className="w-full min-h-[44px] px-gutter-md rounded-md bg-surface-container-low border border-outline-variant text-body-md text-on-surface"
              />
              {fieldErrors.dosage && <span role="alert" className="font-body text-label-sm text-error">{fieldErrors.dosage}</span>}
            </label>
            <div className="flex flex-wrap gap-gutter-xs" aria-label="Dosage quick presets">
              {DOSAGE_PRESET_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setDosage(chip)}
                  className="min-h-[36px] px-gutter-sm py-gutter-xs rounded-DEFAULT bg-surface-container border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-high transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-gutter-sm bg-surface-container-low rounded-DEFAULT p-gutter-sm cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={attachReminders}
                onChange={(e) => setAttachReminders(e.target.checked)}
                className="rounded-sm text-primary focus:ring-primary w-4 h-4"
              />
              <span className="font-body text-body-md text-on-surface">
                Attach dosage to patient&apos;s reminder queue
              </span>
            </label>
          </div>

          {publishError && (
            <p role="alert" className="rounded-md bg-error-container px-gutter-md py-gutter-sm font-label text-label-sm text-on-error-container">
              {publishError}
            </p>
          )}

          <button
            type="submit"
            disabled={uploading || publishing}
            className="min-h-[48px] w-full rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary/90 transition-colors duration-state-change ease-state-change disabled:opacity-60"
          >
            {uploading ? 'Uploading photo…' : publishing ? 'Publishing…' : 'Publish to Live Stock'}
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
};
