import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
}) => (
  <div className="card-surface flex flex-col items-center gap-gutter-sm px-gutter-xl py-section text-center">
    <div className="grid size-12 place-items-center rounded-full bg-primary-container text-primary">
      <Icon className="size-6" aria-hidden="true" />
    </div>
    <h3 className="font-headline text-title-md text-on-surface">{title}</h3>
    <p className="max-w-xs font-body text-body-md text-on-surface-variant">{description}</p>
    {action && <div className="mt-gutter-xs">{action}</div>}
  </div>
);
