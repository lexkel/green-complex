'use client';

import { useEffect } from 'react';

// Registers the offline cache. Needs HTTPS (or localhost), so it is a no-op elsewhere.
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(error => {
      console.error('[ServiceWorker] Registration failed:', error);
    });
  }, []);

  return null;
}
