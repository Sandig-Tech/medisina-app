import React from 'react';
import { Check } from 'lucide-react';

const STEPS = ['Review', 'Pickup', 'In transit', 'Delivered'] as const;

/**
 * Compact 4-step delivery progress indicator.
 * `step`: 0 = waiting for pharmacy review, 1 = assigned/pickup, 2 = picked up, 3 = in transit, 4 = delivered.
 */
export const OrderStepper: React.FC<{
  step: number;
  rejected?: boolean;
  compact?: boolean;
}> = ({ step, rejected = false, compact = false }) => {
  const activeIndex = rejected ? -1 : step === 0 ? 0 : step === 1 ? 1 : step === 2 ? 1 : step === 3 ? 2 : 3;

  return (
    <ol aria-label="Order progress" className="grid grid-cols-4 gap-1.5">
      {STEPS.map((label, index) => {
        const done = !rejected && (step === 4 || index < activeIndex);
        const current = !rejected && step !== 4 && index === activeIndex;
        return (
          <li key={label} className="flex flex-col gap-1.5">
            <div
              className={`h-2 rounded-full transition-colors duration-200 ${
                rejected
                  ? 'bg-error-container'
                  : done
                    ? 'bg-secondary'
                    : current
                      ? 'bg-primary'
                      : 'bg-surface-container-high'
              }`}
            />
            {!compact && (
              <span
                className={`inline-flex items-center gap-1 font-label text-xs font-semibold ${
                  rejected
                    ? 'text-error'
                    : done
                      ? 'text-secondary'
                      : current
                        ? 'text-primary'
                        : 'text-on-surface-variant'
                }`}
              >
                {done && <Check className="size-3 shrink-0" aria-hidden="true" />}
                <span className="truncate">{label}</span>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
};
