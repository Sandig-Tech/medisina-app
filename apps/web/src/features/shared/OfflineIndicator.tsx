import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

/** Non-overlapping slim status banner shown directly beneath the top header when offline. */
export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-14 z-20 flex items-center justify-center gap-gutter-sm border-b border-warning/25 bg-warning-container px-gutter-md py-2 text-on-warning-container"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden="true" />
      <span className="font-label text-xs font-semibold sm:text-label-sm">
        You&apos;re offline. Changes can&apos;t reach the server until connection returns.
      </span>
    </div>
  );
};
