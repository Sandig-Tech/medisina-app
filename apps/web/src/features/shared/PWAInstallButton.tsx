import React, { useState } from 'react';
import { Download, Share } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { Dialog } from './Dialog';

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
        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md bg-primary px-gutter-md font-label text-label-sm text-on-primary transition-colors hover:bg-primary-hover whitespace-nowrap"
      >
        <Download className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">Install app</span>
        <span className="sm:hidden">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-sm text-primary transition-colors hover:bg-primary-container whitespace-nowrap"
        >
          <Share className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Install on iOS</span>
          <span className="sm:hidden">Install</span>
        </button>

        <Dialog
          open={showIOSGuide}
          title="Install on iPhone or iPad"
          subtitle="Add Medisina to your home screen for quick offline access."
          closeLabel="Close iOS install guide"
          maxWidthClass="max-w-sm"
          onClose={() => setShowIOSGuide(false)}
          footer={
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary transition-colors hover:bg-primary-hover"
            >
              Got it
            </button>
          }
        >
          <ol className="flex flex-col gap-gutter-md font-body text-body-md text-on-surface">
            <li className="flex items-start gap-gutter-sm">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-container font-mono text-mono-sm font-semibold text-primary">
                1
              </span>
              <span>
                Tap the <strong className="font-semibold">Share</strong> button in Safari&apos;s toolbar.
              </span>
            </li>
            <li className="flex items-start gap-gutter-sm">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-container font-mono text-mono-sm font-semibold text-primary">
                2
              </span>
              <span>
                Scroll down and select <strong className="font-semibold">Add to Home Screen</strong>.
              </span>
            </li>
          </ol>
        </Dialog>
      </>
    );
  }

  return null;
};
