'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Database, Search } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

export default function NotFoundPage() {
  const { tr } = useLanguage();

  return (
    <div className="flex-1 flex items-center justify-center px-4 py-20">
      <div className="max-w-lg w-full border border-neutral-800 p-8 sm:p-10 space-y-6 text-center rounded-sm">
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-[0.18em] text-neutral-500 font-mono">
            404 · P80 Legacy
          </div>
          <h1 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
            {tr('Deze pagina bestaat niet', 'Page not found')}
          </h1>
          <p className="text-sm text-neutral-400 leading-relaxed">
            {tr(
              'De opgevraagde link is verplaatst of verkeerd gespeld. Gebruik een van de knoppen hieronder om direct verder te gaan in het P80-archief.',
              'The requested link has moved or was mistyped. Use the links below to continue exploring the P80 archive.'
            )}
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3 text-xs">
          <Link
            href="/"
            className="inline-flex items-center gap-2 bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2.5 rounded-sm transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{tr('Voorpagina', 'Homepage')}</span>
          </Link>

          <Link
            href="/register"
            className="inline-flex items-center gap-2 border border-neutral-700 hover:border-white text-neutral-200 hover:text-white px-4 py-2.5 rounded-sm transition-colors"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{tr('Overlevingsregister', 'Survival Register')}</span>
          </Link>

          <Link
            href="/zoeken"
            className="inline-flex items-center gap-2 border border-neutral-800 hover:border-neutral-600 text-neutral-300 hover:text-white px-4 py-2.5 rounded-sm transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{tr('Zoek kenteken', 'Search plate')}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
