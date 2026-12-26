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
  /** Rendered while the signed URL resolves and if it cannot (denied, offline). */
  fallback?: React.ReactNode;
}> = ({ path, alt, className, fallback }) => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setUrl(null);
    signedImageUrl(path)
      .then((signed) => {
        if (!cancelled) setUrl(signed);
      })
      .catch(() => {
        // Access denied or backend not configured — the caller shows its placeholder.
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (!url) return <>{fallback ?? null}</>;
  return <img src={url} alt={alt} className={className} />;
};
