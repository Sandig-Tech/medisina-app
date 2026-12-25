import React, { useEffect, useState } from 'react';
import { formatOrderNumber } from '../../lib/format';

const REASONS = [
  'Vehicle issue',
  'Health or emergency',
  'Route or safety concern',
  'Unable to reach the pickup location',
  'Other',
] as const;

interface WithdrawRunModalProps {
  orderNumber: string;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<boolean>;
}

export const WithdrawRunModal: React.FC<WithdrawRunModalProps> = ({
  orderNumber,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState<(typeof REASONS)[number]>(REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [submitting, onClose]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const explanation = reason === 'Other' ? details.trim() : reason;
    if (!explanation || submitting) return;
    setSubmitting(true);
    try {
      if (await onConfirm(explanation)) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdraw-run-title"
      onClick={() => !submitting && onClose()}
      className="fixed inset-0 z-50 grid place-items-center bg-on-surface/60 p-page-margin"
    >
      <form
        onSubmit={submit}
        onClick={(event) => event.stopPropagation()}
        className="flex w-full min-w-0 max-w-md flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-lg shadow-xl"
      >
        <div className="min-w-0">
          <h2 id="withdraw-run-title" title={orderNumber} className="font-headline text-headline-md text-on-surface break-words">Withdraw {formatOrderNumber(orderNumber)}?</h2>
          <p className="mt-gutter-xs font-body text-body-md text-on-surface-variant">You can withdraw only before pickup. The delivery will return to the shared queue.</p>
        </div>
        <label className="flex w-full min-w-0 flex-col gap-gutter-xs font-label text-label-sm text-on-surface">
          Reason
          <select
            value={reason}
            onChange={(event) => setReason(event.target.value as (typeof REASONS)[number])}
            className="min-h-[44px] w-full min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md"
          >
            {REASONS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        {reason === 'Other' && (
          <label className="flex w-full min-w-0 flex-col gap-gutter-xs font-label text-label-sm text-on-surface">
            Explanation
            <textarea
              required
              maxLength={300}
              rows={3}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              className="w-full min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
        )}
        <div className="flex w-full min-w-0 flex-wrap gap-gutter-sm">
          <button type="button" disabled={submitting} onClick={onClose} className="min-h-[44px] flex-1 min-w-0 rounded-md border border-outline-variant px-gutter-sm font-label text-label-md text-on-surface disabled:opacity-60">Keep run</button>
          <button type="submit" disabled={submitting || (reason === 'Other' && !details.trim())} className="min-h-[44px] flex-1 min-w-0 rounded-md bg-error px-gutter-sm font-label text-label-md text-on-error disabled:opacity-60">
            {submitting ? 'Withdrawing…' : 'Confirm withdrawal'}
          </button>
        </div>
      </form>
    </div>
  );
};
