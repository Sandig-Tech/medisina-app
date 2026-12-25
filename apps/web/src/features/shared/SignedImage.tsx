import React, { useEffect, useState } from 'react';

import { signedImageUrl } from '../../lib/api';

/**
 * Renders an image stored in the private bucket. `path` is the storage path
 * from the API; it is exchanged for a short-lived signed URL on mount (the
 * URL lives one hour, so the component re-resolves whenever the path changes).
 * Returns `null` while loading or when the URL cannot be resolved, so callers
 * keep their placeholder fallback.
 */
export const SignedImage: React.FC<{
  path: string;
  alt: string;
  className?: string;
  /** Rendered while the signed URL resolves (and on error when `errorFallback` is omitted). */
  fallback?: React.ReactNode;
  /** Rendered when resolving the signed URL fails (denied, offline, missing). */
  errorFallback?: React.ReactNode;
}> = ({ path, alt, className, fallback, errorFallback }) => {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setUrl(null);
    setFailed(false);
    signedImageUrl(path, controller.signal)
      .then((signed) => {
        if (!controller.signal.aborted) setUrl(signed);
      })
      .catch(() => {
        // Access denied or backend not configured — show error fallback instead of hanging.
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
    };
  }, [path]);

  if (failed) return <>{errorFallback ?? fallback ?? null}</>;
  if (!url) return <>{fallback ?? null}</>;
  return <img src={url} alt={alt} className={className} />;
};
