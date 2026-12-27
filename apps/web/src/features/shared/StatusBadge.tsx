import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  ShieldCheck,
  Truck,
  XCircle,
  type LucideIcon,
} from 'lucide-react';

export type BadgeTone = 'primary' | 'success' | 'warning' | 'error' | 'neutral';

const TONE_CLASSES: Record<BadgeTone, string> = {
  primary: 'bg-primary-container text-on-primary-container border-primary/15',
  success: 'bg-success-container text-on-success-container border-secondary/20',
  warning: 'bg-warning-container text-on-warning-container border-warning/20',
  error: 'bg-error-container text-on-error-container border-error/20',
  neutral: 'bg-surface-container text-on-surface-variant border-outline-variant',
};

const DEFAULT_ICON: Record<BadgeTone, LucideIcon> = {
  primary: Info,
  success: CheckCircle2,
  warning: Clock,
  error: XCircle,
  neutral: AlertCircle,
};

interface StatusBadgeProps {
  tone?: BadgeTone;
  icon?: LucideIcon;
  children: React.ReactNode;
  mono?: boolean;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  tone = 'neutral',
  icon,
  children,
  mono = false,
  className = '',
}) => {
  const Icon = icon ?? DEFAULT_ICON[tone];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 whitespace-nowrap ${
        mono ? 'font-mono text-mono-sm tabular-nums' : 'font-label text-xs font-semibold tracking-wide'
      } ${TONE_CLASSES[tone]} ${className}`}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
};

export const VerifiedBadge: React.FC<{ label?: string }> = ({ label = 'Verified' }) => (
  <StatusBadge tone="success" icon={ShieldCheck}>{label}</StatusBadge>
);

export const TransitBadge: React.FC<{ label?: string }> = ({ label = 'In transit' }) => (
  <StatusBadge tone="primary" icon={Truck}>{label}</StatusBadge>
);
