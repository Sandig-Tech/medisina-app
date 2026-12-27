import React from 'react';
import { ShieldCheck } from 'lucide-react';
import type { ResetaOrder } from '../../../store/medisinaStore';
import { SignedImage } from '../../shared/SignedImage';
import { Dialog } from '../../shared/Dialog';
import { StatusBadge } from '../../shared/StatusBadge';

interface PrescriptionPreviewModalProps {
  order: ResetaOrder;
  onClose: () => void;
}

export const PrescriptionPreviewModal: React.FC<PrescriptionPreviewModalProps> = ({
  order,
  onClose,
}) => (
  <Dialog
    open
    eyebrow="℞ Prescription Slip"
    title={`Reseta ${order.orderNumber}`}
    subtitle={order.patientName}
    closeLabel="Close reseta preview"
    onClose={onClose}
    footer={
      <button
        type="button"
        onClick={onClose}
        className="min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary transition-colors hover:bg-primary-hover"
      >
        Close
      </button>
    }
  >
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <span className="font-label text-label-sm text-on-surface-variant">Uploaded Reseta</span>
          {order.seniorDiscountApplied && (
            <StatusBadge tone="success">Senior / PWD 20%</StatusBadge>
          )}
        </div>
        <p className="font-body text-body-md text-on-surface">
          {order.rxImageUrl
            ? 'Photo on file — compare with the original at pickup.'
            : 'No photo uploaded — original reseta required at pickup.'}
        </p>
        {order.rxImageUrl && (
          <SignedImage
            path={order.rxImageUrl}
            alt={`Reseta photo for order ${order.orderNumber}`}
            className="mt-1 max-h-72 w-full rounded-md border border-outline-variant bg-surface-container-lowest object-contain"
            fallback={
              <p className="mt-1 font-label text-label-sm text-on-surface-variant">
                Loading reseta photo…
              </p>
            }
          />
        )}

        <div className="border-t border-outline-variant pt-gutter-sm">
          <p className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Patient
          </p>
          <p className="mt-0.5 font-body text-body-md text-on-surface">{order.patientName}</p>
        </div>

        <div className="border-t border-outline-variant pt-gutter-sm">
          <p className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Drug &amp; Sig
          </p>
          <p className="mt-0.5 font-headline text-title-md text-on-surface">{order.medSummary}</p>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-warning/25 bg-warning-container p-gutter-sm text-on-warning-container">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p className="font-label text-label-sm">
          Original reseta &amp; Senior/PWD ID verified at counter / per store terms.
        </p>
      </div>
    </div>
  </Dialog>
);
