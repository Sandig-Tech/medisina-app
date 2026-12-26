import React, { useState } from 'react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-gutter-xs min-h-[40px] px-gutter-md rounded-md bg-primary text-on-primary font-label text-label-sm hover:bg-primary/90 transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">download</span>
        <span>Install PWA</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-gutter-xs min-h-[40px] px-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest text-primary font-label text-label-sm hover:bg-surface-container-low transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">ios_share</span>
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-gutter-lg">
            <div className="w-full max-w-sm rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-xl shadow-lg">
              <h3 className="font-headline text-headline-md text-on-surface">Install on iPhone or iPad</h3>
              <p className="mt-gutter-sm font-body text-body-md text-on-surface-variant">
                1. Tap the <strong>Share</strong> button in the Safari toolbar.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-gutter-lg w-full min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
