import React from 'react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-gutter-sm rounded-md bg-warning-container border border-outline-variant px-gutter-md py-gutter-sm text-on-warning-container font-label text-label-sm shadow-md"
    >
      <span className="material-symbols-outlined text-title-md" aria-hidden="true">cloud_off</span>
        <span>You're offline. Changes can't reach the server until the connection returns.</span>
    </div>
  );
};
