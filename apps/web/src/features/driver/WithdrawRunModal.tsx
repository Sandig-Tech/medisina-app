import React, { useState } from 'react';
import { motion } from 'motion/react';
import { overlayMotion, sheetMotion } from '../../lib/motion';

const REASONS = [
  'Vehicle issue',
  'Health or emergency',
  'Route or safety concern',
  'Unable to reach the pickup location',
  'Other',
] as const;

interface WithdrawRunModalProps {
  orderNumber: string;
  error?: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<boolean>;
}

export const WithdrawRunModal: React.FC<WithdrawRunModalProps> = ({
  orderNumber,
  error,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState<(typeof REASONS)[number]>(REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [requestFailed, setRequestFailed] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const explanation = reason === 'Other' ? details.trim() : reason;
    if (!explanation || submitting) return;
    setSubmitting(true);
    try {
      if (await onConfirm(explanation)) {
        onClose();
      } else {
        setRequestFailed(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div {...overlayMotion}
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdraw-run-title"
      onClick={() => !submitting && onClose()}
      className="fixed inset-0 z-50 grid place-items-center bg-on-surface/60 p-page-margin"
    >
      <motion.form {...sheetMotion}
        onSubmit={submit}
        onClick={(event) => event.stopPropagation()}
        className="flex w-full max-w-md flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-lg shadow-xl"
      >
        <div>
          <h2 id="withdraw-run-title" className="font-headline text-headline-md text-on-surface">Withdraw {orderNumber}?</h2>
          <p className="mt-gutter-xs font-body text-body-md text-on-surface-variant">You can withdraw only before pickup. The delivery will return to the shared queue.</p>
        </div>
        {requestFailed && (
          <p role="alert" className="rounded-md bg-error-container p-gutter-sm font-body text-label-sm text-on-error-container">
            {error ?? 'Withdrawal was not completed. Check the run status and try again.'}
          </p>
        )}
        <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface">
          Reason
          <select
            value={reason}
            onChange={(event) => setReason(event.target.value as (typeof REASONS)[number])}
            className="min-h-[44px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md"
          >
            {REASONS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        {reason === 'Other' && (
          <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface">
            Explanation
            <textarea
              required
              maxLength={300}
              rows={3}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              className="rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
        )}
        <div className="flex gap-gutter-sm">
          <button type="button" disabled={submitting} onClick={onClose} className="min-h-[44px] flex-1 rounded-md border border-outline-variant font-label text-label-md text-on-surface disabled:opacity-60">Keep run</button>
          <button type="submit" disabled={submitting || (reason === 'Other' && !details.trim())} className="min-h-[44px] flex-1 rounded-md bg-error px-gutter-md font-label text-label-md text-on-error disabled:opacity-60">
            {submitting ? 'Withdrawing…' : 'Confirm withdrawal'}
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
};
