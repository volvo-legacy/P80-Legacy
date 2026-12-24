'use client';

import React from 'react';
import Link from 'next/link';
import { FlagEN, FlagNL, useLanguage } from '@/i18n/LanguageContext';

export function Footer() {
  const { lang, setLang, tr } = useLanguage();

  return (
    <footer className="bg-neutral-950 border-t border-neutral-800 text-neutral-400 mt-auto pt-14 pb-24 sm:pb-12 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-10 sm:gap-8 mb-12 items-start">
          {/* 1. Links: P80 Legacy Merkblok */}
          <div className="sm:col-span-4 space-y-3">
            <Link href="/" className="inline-block">
              <span className="text-base font-semibold tracking-[0.18em] uppercase text-white">
                P80 Legacy
              </span>
            </Link>
            <p className="text-xs text-neutral-400 leading-relaxed max-w-sm">
              {tr(
                'Het onafhankelijke overlevingsregister en erfgoedarchief voor klassieke Volvo’s op het P80-platform in Nederland.',
                'The independent survival register and heritage archive for classic P80-platform Volvos in the Netherlands.'
              )}
            </p>
            <div className="text-[11px] text-neutral-500 font-mono tracking-wider pt-1">
              850 · S70 · V70 · C70
            </div>
          </div>

          {/* 2. Midden: Modellen (gecentreerd in het hart van de footer) */}
          <div className="sm:col-span-4 sm:text-center space-y-3">
            <h4 className="text-white font-medium text-xs uppercase tracking-[0.14em]">
              {tr('Modellen', 'Models')}
            </h4>
            <ul className="space-y-2 text-sm">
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
                  {tr('Volvo V70 (1e gen)', 'Volvo V70 (1st gen)')}
                </Link>
              </li>
              <li>
                <Link href="/register?model=C70" className="hover:text-white transition-colors">
                  {tr('Volvo C70 (1e gen)', 'Volvo C70 (1st gen)')}
                </Link>
              </li>
            </ul>
          </div>

          {/* 3. Rechts: Snelle Paginanavigatie & Contact (rechts uitgelijnd) */}
          <div className="sm:col-span-4 sm:text-right space-y-3">
            <h4 className="text-white font-medium text-xs uppercase tracking-[0.14em]">
              {tr('Navigatie & Contact', 'Navigation & Contact')}
            </h4>
            <ul className="space-y-2 text-sm sm:flex sm:flex-col sm:items-end">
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
                <Link href="/tips" className="hover:text-white transition-colors">
                  {tr('Tips & Handleiding', 'Tips & Guide')}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  {tr('Contactformulier', 'Contact form')}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  {tr('Privacyverklaring (AVG)', 'Privacy Policy (GDPR)')}
                </Link>
              </li>
              <li>
                <a href="mailto:info@p80legacy.nl" className="hover:text-white transition-colors font-mono text-xs text-neutral-400">
                  info@p80legacy.nl
                </a>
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
            <span className="hidden sm:inline text-neutral-700">·</span>
            <Link href="/privacy" className="block sm:inline hover:text-white transition-colors">
              {tr('Privacy & AVG', 'Privacy & GDPR')}
            </Link>
          </div>

          {/* Taalschakelaar met vlaggetjes helemaal onderaan alle pagina's */}
          <div
            className="inline-flex items-center border border-neutral-800 rounded-sm overflow-hidden"
            role="group"
            aria-label={tr('Taalkeuze', 'Language selector')}
          >
            <button
              type="button"
              onClick={() => setLang('nl')}
              title="Nederlands"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 transition-colors ${
                lang === 'nl'
                  ? 'bg-neutral-900 text-white font-medium'
                  : 'bg-neutral-950 text-neutral-500 hover:text-neutral-200'
              }`}
            >
              <FlagNL />
              <span>NL</span>
            </button>
            <span className="w-px h-4 bg-neutral-800" />
            <button
              type="button"
              onClick={() => setLang('en')}
              title="English"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 transition-colors ${
                lang === 'en'
                  ? 'bg-neutral-900 text-white font-medium'
                  : 'bg-neutral-950 text-neutral-500 hover:text-neutral-200'
              }`}
            >
              <FlagEN />
              <span>EN</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
