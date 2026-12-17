'use client';

import React from 'react';
import Link from 'next/link';
import { FlagEN, FlagNL, useLanguage } from '@/i18n/LanguageContext';
import { useTheme } from '@/components/ThemeContext';

export function Footer() {
  const { lang, setLang, tr } = useLanguage();
  const { theme, setTheme } = useTheme();

  return (
    <footer className="bg-neutral-950 border-t border-neutral-800 text-neutral-400 mt-auto pt-14 pb-24 sm:pb-12 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-10 mb-12">
          <div>
            <h4 className="text-white font-medium mb-4 text-xs uppercase tracking-[0.14em]">
              {tr('Modellen', 'Models')}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/register?model=850" className="hover:text-white transition-colors">
                  Volvo 850
                </Link>
              </li>
              <li>
                <Link href="/register?model=S70" className="hover:text-white transition-colors">
                  Volvo S70
                </Link>
              </li>
              <li>
                <Link href="/register?model=V70" className="hover:text-white transition-colors">
                  Volvo V70 (P80)
                </Link>
              </li>
              <li>
                <Link href="/register?model=C70" className="hover:text-white transition-colors">
                  {tr('Volvo C70 (1e generatie)', 'Volvo C70 (1st generation)')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-medium mb-4 text-xs uppercase tracking-[0.14em]">
              {tr('Archief', 'Archive')}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/register" className="hover:text-white transition-colors">
                  {tr('Overlevingsregister', 'Survival Register')}
                </Link>
              </li>
              <li>
                <Link href="/zoeken" className="hover:text-white transition-colors">
                  {tr('Zoeken in archief', 'Search archive')}
                </Link>
              </li>
              <li>
                <Link href="/profiel" className="hover:text-white transition-colors">
                  {tr('Profiel', 'Profile')}
                </Link>
              </li>
              <li>
                <Link href="/tips" className="hover:text-white transition-colors">
                  {tr('Tips', 'Tips & Guide')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-neutral-800 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-neutral-500">
          <div className="space-y-1 sm:space-y-0 sm:flex sm:items-center sm:gap-3">
            <span>
              &copy; 2026 P80 Legacy.{' '}
              {tr(
                "Archief voor P80 Volvo's in Nederland.",
                'Archive for Dutch P80 Volvos.'
              )}
            </span>
            <span className="hidden sm:inline text-neutral-700">·</span>
            <span className="block sm:inline">
              {tr('Gebaseerd op RDW Open Data', 'Powered by Dutch RDW Open Data')}
            </span>
          </div>

          {/* Taalschakelaar met vlaggetjes + recht daaronder de themaschakelaar */}
          <div className="inline-grid grid-cols-1 gap-1.5 min-w-[148px]">
            <div
              className="grid grid-cols-2 border border-neutral-800 rounded-sm overflow-hidden divide-x divide-neutral-800"
              role="group"
              aria-label={tr('Taalkeuze', 'Language selector')}
            >
              <button
                type="button"
                onClick={() => setLang('nl')}
                title="Nederlands"
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 transition-colors ${
                  lang === 'nl'
                    ? 'bg-neutral-900 text-white font-medium'
                    : 'bg-neutral-950 text-neutral-500 hover:text-neutral-200'
                }`}
              >
                <FlagNL />
                <span>NL</span>
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                title="English"
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 transition-colors ${
                  lang === 'en'
                    ? 'bg-neutral-900 text-white font-medium'
                    : 'bg-neutral-950 text-neutral-500 hover:text-neutral-200'
                }`}
              >
                <FlagEN />
                <span>EN</span>
              </button>
            </div>

            <div
              className="grid grid-cols-2 border border-neutral-800 rounded-sm overflow-hidden divide-x divide-neutral-800"
              role="group"
              aria-label={tr('Weergavethema', 'Display theme')}
            >
              <button
                type="button"
                onClick={() => setTheme('dark')}
                title={tr('Zwart thema met witte tekst', 'Black theme with white text')}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 transition-colors ${
                  theme === 'dark'
                    ? 'bg-neutral-900 text-white font-medium'
                    : 'bg-neutral-950 text-neutral-500 hover:text-neutral-200'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-[2px] bg-[#0b0b0c] border border-[#71717a] shrink-0"
                />
                <span>{tr('Zwart', 'Black')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                title={tr('Wit thema met zwarte tekst', 'White theme with black text')}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 transition-colors ${
                  theme === 'light'
                    ? 'bg-neutral-900 text-white font-medium'
                    : 'bg-neutral-950 text-neutral-500 hover:text-neutral-200'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-[2px] bg-[#ffffff] border border-[#71717a] shrink-0"
                />
                <span>{tr('Wit', 'White')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
