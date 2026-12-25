import React from 'react';
import { ResetaOrder } from '../../../store/medisinaStore';
import { formatOrderNumber } from '../../../lib/format';
import { SignedImage } from '../../shared/SignedImage';

interface PrescriptionPreviewModalProps {
  order: ResetaOrder;
  onClose: () => void;
}

/** Accessible zoom modal for inspecting a digital reseta slip with FDA counter-verification guardrail. */
export const PrescriptionPreviewModal: React.FC<PrescriptionPreviewModalProps> = ({
  order,
  onClose,
}) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={`Reseta ${order.orderNumber} full slip`}
    onClick={onClose}
    className="fixed inset-0 z-40 bg-on-surface/60 flex items-center justify-center p-page-margin"
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
    >
      <div className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-sm">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-mono-sm text-primary uppercase">℞ Prescription Slip</p>
          <h3
            title={order.orderNumber}
            className="font-headline text-headline-md text-on-surface truncate"
          >
            Reseta {formatOrderNumber(order.orderNumber)}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close reseta preview"
          className="min-h-[44px] min-w-[44px] shrink-0 inline-flex items-center justify-center rounded-md bg-surface-container text-on-surface hover:bg-surface-container-high"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      <div className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-label text-label-sm text-on-surface-variant">Uploaded Reseta</span>
          {order.seniorDiscountApplied && (
            <span className="px-gutter-sm py-gutter-xs rounded-sm bg-secondary-container text-on-secondary-container font-label text-label-sm">
              Senior / PWD 20%
            </span>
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
            className="mt-gutter-sm w-full max-h-64 rounded-DEFAULT border border-outline-variant object-contain bg-surface-container-lowest"
            fallback={
              <p className="mt-gutter-sm font-label text-label-sm text-on-surface-variant">
                Loading reseta photo…
              </p>
            }
            errorFallback={
              <p className="mt-gutter-sm font-label text-label-sm text-on-error-container bg-error-container rounded-DEFAULT px-gutter-sm py-gutter-xs">
                Could not load reseta photo — verify the original at pickup.
              </p>
            }
          />
        )}

        <div className="border-t border-outline-variant pt-gutter-sm">
          <p className="font-label text-label-sm text-on-surface-variant">Order ID</p>
          <p className="font-mono text-mono-sm text-on-surface break-all">
            {order.orderNumber}
          </p>
        </div>

        <div className="border-t border-outline-variant pt-gutter-sm">
          <p className="font-label text-label-sm text-on-surface-variant">Patient</p>
          <p className="font-body text-body-md text-on-surface">
            {order.patientName}
          </p>
        </div>

        <div className="border-t border-outline-variant pt-gutter-sm">
          <p className="font-label text-label-sm text-on-surface-variant">Drug &amp; Sig</p>
          <p className="font-headline text-title-md text-on-surface">{order.medSummary}</p>
        </div>
      </div>

      <div className="bg-warning-container text-on-warning-container rounded-DEFAULT p-gutter-sm flex items-start gap-gutter-xs">
        <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
          verified_user
        </span>
        <p className="font-label text-label-sm">
          Original reseta &amp; Senior/PWD ID verified at counter / per store terms
        </p>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="min-h-[44px] w-full rounded-md bg-primary text-on-primary font-label text-label-lg"
      >
        Close
      </button>
    </div>
  </div>
);
