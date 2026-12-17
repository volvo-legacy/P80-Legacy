'use client';

import { useEffect } from 'react';
import { VolvoStore } from '@/lib/store';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

const SYNC_COOLDOWN_MS = 12_000;

export function CloudSyncProvider() {
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let lastSyncAt = Date.now();
    VolvoStore.syncFromCloud().catch(() => {});

    const triggerThrottledSync = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastSyncAt < SYNC_COOLDOWN_MS) return;
      lastSyncAt = now;
      VolvoStore.syncFromCloud().catch(() => {});
    };

    window.addEventListener('focus', triggerThrottledSync);
    document.addEventListener('visibilitychange', triggerThrottledSync);

    let unsubscribeAuth: (() => void) | null = null;
    getSupabaseClient()
      .then((client) => {
        if (!client) return;
        const { data } = client.auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
            VolvoStore.syncFromCloud().catch(() => {});
          }
        });
        unsubscribeAuth = () => data.subscription.unsubscribe();
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('focus', triggerThrottledSync);
      document.removeEventListener('visibilitychange', triggerThrottledSync);
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  return null;
}
