import React, { useEffect, useId, useRef, useState } from 'react';
import { Building2, CheckCircle2, Loader2, MapPin, ShieldCheck } from 'lucide-react';
import { Dialog } from './Dialog';

export interface PartnerInquiry {
  businessName: string;
  ownerName: string;
  email: string;
  phone: string;
  municipality: string;
  address: string;
  ltoStatus: string;
  ltoNumber: string;
  branches: string;
  notes: string;
}

const MUNICIPALITIES = [
  'Maramag, Bukidnon',
  'Valencia City, Bukidnon',
  'Malaybalay City, Bukidnon',
  'Don Carlos, Bukidnon',
  'Quezon, Bukidnon',
  'Other municipality',
] as const;

const LTO_STATUSES = [
  'Active FDA License to Operate (LTO)',
  'Renewal in progress',
  'Applying for FDA LTO',
] as const;

const INITIAL_FORM: PartnerInquiry = {
  businessName: '',
  ownerName: '',
  email: '',
  phone: '',
  municipality: MUNICIPALITIES[0],
  address: '',
  ltoStatus: LTO_STATUSES[0],
  ltoNumber: '',
  branches: '1',
  notes: '',
};

export const PartnerStoreModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSubmitInquiry?: (inquiry: PartnerInquiry) => Promise<void> | void;
}> = ({ open, onClose, onSubmitInquiry }) => {
  const formId = useId();
  const timerRef = useRef<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [form, setForm] = useState<PartnerInquiry>(INITIAL_FORM);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const update = (key: keyof PartnerInquiry, value: string) => {
    setSubmitError(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleClose = () => {
    if (submitting) return;
    if (submittedRef) {
      setForm(INITIAL_FORM);
    }
    setSubmitError(null);
    setSubmittedRef(null);
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!form.businessName.trim() || !form.ownerName.trim() || !form.email.trim() || !form.phone.trim() || !form.address.trim()) {
      setSubmitError('Please fill out all required business, contact, and address fields.');
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    try {
      await new Promise<void>((resolve) => {
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          resolve();
        }, 500);
      });
      await onSubmitInquiry?.({
        ...form,
        businessName: form.businessName.trim(),
        ownerName: form.ownerName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
      });
      setSubmittedRef(`PRT-${Math.floor(1000 + Math.random() * 9000)}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to send request right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      eyebrow="Business Onboarding"
      title={submittedRef ? 'Visit request received' : 'Partner your botica or company'}
      subtitle={
        submittedRef
          ? `Reference ${submittedRef}`
          : 'Tell us where you are located — our team will visit to verify and set up your owner & pharmacist accounts.'
      }
      closeLabel="Close partner inquiry dialog"
      maxWidthClass="max-w-lg"
      disableClose={submitting}
      onClose={handleClose}
      footer={
        submittedRef ? (
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary transition-colors hover:bg-primary-hover"
          >
            Done
          </button>
        ) : (
          <button
            type="submit"
            form={formId}
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-primary font-label text-label-lg text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover disabled:opacity-65"
          >
            {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            <span>{submitting ? 'Sending request…' : 'Request on-site visit'}</span>
          </button>
        )
      }
    >
      {submitting && (
        <div
          role="progressbar"
          aria-label="Submitting partner request"
          className="mb-gutter-md h-1 w-full overflow-hidden rounded-full bg-primary-container"
        >
          <div className="loading-bar-indicator h-full w-full rounded-full bg-primary" />
        </div>
      )}

      {submittedRef ? (
        <div className="flex flex-col items-center gap-gutter-md py-gutter-md text-center">
          <div className="grid size-14 place-items-center rounded-full bg-success-container text-secondary">
            <CheckCircle2 className="size-7" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-headline text-title-md text-on-surface">
              Thank you, {form.ownerName || 'Partner'}
            </h3>
            <p className="mt-1 max-w-sm font-body text-body-md text-on-surface-variant">
              We logged your inquiry for <strong className="text-on-surface">{form.businessName}</strong> in{' '}
              {form.municipality}. Our onboarding team will contact you to schedule a store visit.
            </p>
          </div>
          <div className="flex w-full items-start gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md text-left">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="font-body text-xs text-on-surface-variant">
              Pharmacist accounts are created only by the verified business owner or authorized personnel after on-site FDA LTO validation.
            </p>
          </div>
        </div>
      ) : (
        <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex items-start gap-2.5 rounded-lg border border-primary/15 bg-primary-container/50 p-gutter-md text-on-primary-container">
            <Building2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <p className="font-body text-label-sm">
              For security and FDA compliance, public pharmacist sign-up is disabled. Send your store details here so our team can visit and provision your authorized accounts.
            </p>
          </div>

          <div className="grid gap-gutter-sm sm:grid-cols-2">
            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface sm:col-span-2">
              Pharmacy / Company name *
              <input
                required
                value={form.businessName}
                onChange={(e) => update('businessName', e.target.value)}
                placeholder="e.g. Your Botica Name"
                className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
              />
            </label>

            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface sm:col-span-2">
              Authorized owner / contact person *
              <input
                required
                value={form.ownerName}
                onChange={(e) => update('ownerName', e.target.value)}
                placeholder="Full name"
                className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
              />
            </label>

            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
              Business email *
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                placeholder="owner@botica.ph"
                className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
              />
            </label>

            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
              Contact number *
              <input
                required
                type="tel"
                value={form.phone}
                onChange={(e) => update('phone', e.target.value)}
                placeholder="0917-XXX-XXXX"
                className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
              />
            </label>

            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
              Municipality / City *
              <select
                value={form.municipality}
                onChange={(e) => update('municipality', e.target.value)}
                className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface focus:border-primary"
              >
                {MUNICIPALITIES.map((city) => (
                  <option key={city}>{city}</option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
              Branches / Pharmacists
              <input
                type="number"
                min={1}
                value={form.branches}
                onChange={(e) => update('branches', e.target.value)}
                className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-mono text-mono-md text-on-surface tabular-nums focus:border-primary"
              />
            </label>

            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface sm:col-span-2">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 text-outline" aria-hidden="true" />
                Exact store address / landmark *
              </span>
              <input
                required
                value={form.address}
                onChange={(e) => update('address', e.target.value)}
                placeholder="Street, Barangay, nearby landmark"
                className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
              />
            </label>

            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
              FDA LTO status
              <select
                value={form.ltoStatus}
                onChange={(e) => update('ltoStatus', e.target.value)}
                className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface focus:border-primary"
              >
                {LTO_STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
              FDA LTO # (optional)
              <input
                value={form.ltoNumber}
                onChange={(e) => update('ltoNumber', e.target.value)}
                placeholder="e.g. LTO-3000001234"
                className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-mono text-mono-sm text-on-surface focus:border-primary"
              />
            </label>

            <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface sm:col-span-2">
              Preferred visit schedule or notes
              <textarea
                rows={2}
                maxLength={300}
                value={form.notes}
                onChange={(e) => update('notes', e.target.value)}
                placeholder="e.g. Weekdays 9 AM – 4 PM, ask for Dra. Reyes"
                className="rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
              />
            </label>
          </div>
          {submitError && (
            <p role="alert" className="rounded-md border border-error/20 bg-error-container px-gutter-md py-gutter-sm font-label text-label-sm text-on-error-container">
              {submitError}
            </p>
          )}
          <p className="font-body text-xs text-on-surface-variant">
            Preview UI — submitting stores your confirmation locally until the partner onboarding endpoint is connected.
          </p>
        </form>
      )}
    </Dialog>
  );
};
