'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { VolvoStore } from '@/lib/store';

export type AppTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'volvo_p80_theme';

interface ThemeContextValue {
  theme: AppTheme;
  setTheme: (next: AppTheme) => void;
  isLight: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  setTheme: () => {},
  isLight: true,
});

export function applyDomTheme(next: AppTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = next;
  if (next === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>('light');

  const evaluateTheme = useCallback(() => {
    if (typeof window === 'undefined') return;
    const user = VolvoStore.getCurrentUser();

    // Als de bezoeker NIET is ingelogd: altijd gegarandeerd STANDAARD Wit met zwarte letters
    if (!user) {
      setThemeState('light');
      applyDomTheme('light');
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
      profileTheme === 'dark' || profileTheme === 'light'
        ? profileTheme
        : savedLocal === 'dark'
        ? 'dark'
        : 'light';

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
