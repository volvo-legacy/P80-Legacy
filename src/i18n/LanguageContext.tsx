'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Language, translateDynamicValue } from './translate';

export type { Language };
export { translateDynamicValue };

const LANG_STORAGE_KEY = 'volvo_p80_lang';

interface LanguageContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  isEn: boolean;
  tr: (nl: string, en: string) => string;
  tVal: (raw: string | undefined | null) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'nl',
  setLang: () => {},
  isEn: false,
  tr: (nl) => nl,
  tVal: (raw) => raw || '',
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>('nl');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'nl') {
        setLangState(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.title =
        lang === 'en'
          ? 'P80 Legacy — The digital life story of every Dutch P80 Volvo'
          : 'P80 Legacy — Het digitale levensverhaal van iedere Nederlandse P80 Volvo';
    }
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const tr = useCallback((nl: string, en: string) => (lang === 'en' ? en : nl), [lang]);
  const tVal = useCallback(
    (raw: string | undefined | null) => translateDynamicValue(raw, lang),
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, isEn: lang === 'en', tr, tVal }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function FlagNL({ className = 'w-4 h-3' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 16"
      aria-hidden="true"
      className={`${className} shrink-0 rounded-[1px] overflow-hidden border border-white/15`}
    >
      <rect width="24" height="5.34" y="0" fill="#AE1C28" />
      <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
      <rect width="24" height="5.34" y="10.66" fill="#21468B" />
    </svg>
  );
}

export function FlagEN({ className = 'w-4 h-3' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 16"
      aria-hidden="true"
      className={`${className} shrink-0 rounded-[1px] overflow-hidden border border-white/15`}
    >
      <rect width="24" height="16" fill="#012169" />
      <path d="M0,0 L24,16 M24,0 L0,16" stroke="#FFFFFF" strokeWidth="3.2" />
      <path d="M0,0 L24,16 M24,0 L0,16" stroke="#C8102E" strokeWidth="1.6" />
      <path d="M12,0 V16 M0,8 H24" stroke="#FFFFFF" strokeWidth="5" />
      <path d="M12,0 V16 M0,8 H24" stroke="#C8102E" strokeWidth="3" />
    </svg>
  );
}
