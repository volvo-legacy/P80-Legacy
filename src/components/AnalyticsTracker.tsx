'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Privacyvriendelijke, cookieloze bezoekersregistratie (AVG-compliant, geen IP-opslag of cookies).
 */
export function AnalyticsTracker() {
  const pathname = usePathname();
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;
    if (lastTrackedPath.current === pathname) return;

    const isEntryHit = lastTrackedPath.current === null;
    lastTrackedPath.current = pathname;

    const referrer =
      isEntryHit && typeof document !== 'undefined' ? document.referrer || '' : '';
    const query =
      isEntryHit && typeof window !== 'undefined' ? window.location.search || '' : '';

    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: pathname,
        referrer,
        query,
        isEntry: isEntryHit,
      }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  return null;
}
