import React, { useId, useState } from 'react';
import { Dialog } from '../shared/Dialog';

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
  const formId = useId();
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
    <Dialog
      open
      title={`Withdraw ${orderNumber}?`}
      subtitle="You can withdraw only before pickup. This returns the order to the shared queue and notifies the pharmacy and customer."
      closeLabel="Close withdrawal dialog"
      disableClose={submitting}
      onClose={onClose}
      footer={
        <div className="grid grid-cols-2 gap-gutter-sm">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
          >
            Keep run
          </button>
          <button
            type="submit"
            form={formId}
            disabled={submitting || (reason === 'Other' && !details.trim())}
            className="min-h-[48px] rounded-md bg-error px-gutter-md font-label text-label-md text-on-error transition-colors hover:bg-error-hover disabled:opacity-60"
          >
            {submitting ? 'Withdrawing…' : 'Confirm withdrawal'}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={submit} className="flex flex-col gap-gutter-md">
        {requestFailed && (
          <p role="alert" className="rounded-md bg-error-container p-gutter-sm font-body text-label-sm text-on-error-container">
            {error ?? 'Withdrawal was not completed. Check the run status and try again.'}
          </p>
        )}

        <label className="flex flex-col gap-1.5 font-label text-label-sm text-on-surface">
          Reason
          <select
            value={reason}
            onChange={(event) => setReason(event.target.value as (typeof REASONS)[number])}
            className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary"
          >
            {REASONS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>

        {reason === 'Other' && (
          <label className="flex flex-col gap-1.5 font-label text-label-sm text-on-surface">
            Explanation
            <textarea
              required
              maxLength={300}
              rows={3}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="Briefly describe why you need to withdraw…"
              className="rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
          </label>
        )}
      </form>
    </Dialog>
  );
};
