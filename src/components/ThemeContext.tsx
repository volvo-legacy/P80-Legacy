'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { VolvoStore } from '@/lib/store';

export type AppTheme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'volvo_p80_theme';

interface ThemeContextValue {
  theme: AppTheme;
  setTheme: (next: AppTheme) => void;
  isLight: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  setTheme: () => {},
  isLight: false,
});

export function applyDomTheme(next: AppTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = next;
  if (next === 'light') {
    root.classList.remove('dark');
  } else {
    root.classList.add('dark');
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>('dark');

  const evaluateTheme = useCallback(() => {
    if (typeof window === 'undefined') return;
    const user = VolvoStore.getCurrentUser();

    // Als de bezoeker NIET is ingelogd: altijd gegarandeerd Zwart met witte letters
    if (!user) {
      setThemeState('dark');
      applyDomTheme('dark');
      try {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } catch {
        // ignore
      }
      return;
    }

    // Als de gebruiker wél is ingelogd: volg zijn profielkeuze (of opgeslagen voorkeur)
    const profileTheme = user.thema;
    let savedLocal: string | null = null;
    try {
      savedLocal = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      // ignore
    }

    const resolved: AppTheme =
      profileTheme === 'light' || profileTheme === 'dark'
        ? profileTheme
        : savedLocal === 'light'
        ? 'light'
        : 'dark';

    setThemeState(resolved);
    applyDomTheme(resolved);
  }, []);

  useEffect(() => {
    evaluateTheme();
    window.addEventListener('p80legacy_storage_updated', evaluateTheme);
    return () => window.removeEventListener('p80legacy_storage_updated', evaluateTheme);
  }, [evaluateTheme]);

  const setTheme = useCallback((next: AppTheme) => {
    setThemeState(next);
    applyDomTheme(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
    const current = VolvoStore.getCurrentUser();
    if (current && current.thema !== next) {
      VolvoStore.updateUserProfile({ thema: next });
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, isLight: theme === 'light' }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
