'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Download, Copy, Check } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

const ASSETS = [
  {
    id: 'avatar',
    title: 'Facebook Profielfoto (Rond & Vierkant)',
    dimensions: '800 × 800 px · PNG',
    description:
      'Speciaal uitgelijnd voor de ronde uitsnede op Facebook en Instagram, zodat het P80 Legacy-embleem en het NL-accent perfect gecentreerd blijven.',
    url: '/branding/facebook-avatar.png',
    filename: 'p80-legacy-facebook-avatar.png',
    previewClass: 'aspect-square max-w-[260px] mx-auto rounded-full overflow-hidden border border-neutral-700',
  },
  {
    id: 'cover',
    title: 'Facebook Omslagfoto / Banner',
    dimensions: '1640 × 924 px · PNG (Retina)',
    description:
      'Exact op 2× Facebook-formaat met ruime marges, zodat er zowel op mobiele telefoons als op brede computerschermen geen enkele letter wegvalt.',
    url: '/branding/facebook-cover.png',
    filename: 'p80-legacy-facebook-cover.png',
    previewClass: 'aspect-[1640/924] w-full overflow-hidden border border-neutral-800 rounded-sm',
  },
  {
    id: 'post',
    title: 'Eerste Aankondigingspost',
    dimensions: '1200 × 630 px · PNG',
    description:
      'Kant-en-klaar beeld voor je eerste welkomstbericht op de nieuwe Facebook-pagina of om te delen in Nederlandse Volvo 850 / V70 / C70 groepen.',
    url: '/branding/facebook-post.png',
    filename: 'p80-legacy-facebook-post.png',
    previewClass: 'aspect-[1200/630] w-full overflow-hidden border border-neutral-800 rounded-sm',
  },
  {
    id: 'logo',
    title: 'Transparant Logo / Watermerk',
    dimensions: '1000 × 1000 px · Transparante PNG',
    description:
      'Los logo zonder achtergrond — ideaal om klein in een hoekje van eigen meeting- of autofoto’s te plaatsen.',
    url: '/branding/p80-logo-transparent.png',
    filename: 'p80-logo-transparent.png',
    previewClass:
      'aspect-square max-w-[260px] mx-auto overflow-hidden border border-dashed border-neutral-700 bg-neutral-900/40 rounded-sm',
  },
];

const SUGGESTED_POST_TEXT = `Nieuw voor alle liefhebbers van de Volvo 850, S70, V70 en C70 (1e generatie): P80 Legacy! 🇸🇪

Op https://p80legacy.nl vind je het live Nederlandse P80 Overlevingsregister én ons gezamenlijke erfgoedarchief:
• Bekijk hoeveel 850, S70, V70 en C70 modellen (zoals de T-5R en R) er nog op Nederlands kenteken staan
• Zoek je huidige of vroegere Volvo op kenteken en bekijk direct de RDW- en APK-historie
• Meld je gratis aan als (oud-)eigenaar en voeg foto’s, onderhoud en verhalen toe zodat de historie van jouw Volvo bewaard blijft!

Staat jouw P80 er al met foto tussen? Neem een kijkje op https://p80legacy.nl`;

export default function BrandingPage() {
  const { tr } = useLanguage();
  const [copied, setCopied] = useState(false);

  const handleCopyText = () => {
    navigator.clipboard.writeText(SUGGESTED_POST_TEXT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12 flex-1 w-full">
      <div className="space-y-4 border-b border-neutral-800 pb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{tr('Terug naar voorpagina', 'Back to homepage')}</span>
        </Link>

        <div className="space-y-2">
          <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
            Social Media & Promotie
          </div>
          <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
            P80 Legacy — Facebook & Logo Pakket
          </h1>
          <p className="text-sm text-neutral-400 max-w-2xl leading-relaxed">
            Download hieronder direct de kant-en-klare afbeeldingen op de officiële Facebook-formaten voor je profielfoto, omslagfoto, eerste post en watermerk.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {ASSETS.map((item) => (
          <div
            key={item.id}
            className="border border-neutral-800 p-6 rounded-sm flex flex-col justify-between gap-6 bg-neutral-950"
          >
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono text-neutral-500">{item.dimensions}</div>
                <h2 className="text-lg font-medium text-white">{item.title}</h2>
                <p className="text-xs text-neutral-400 leading-relaxed">{item.description}</p>
              </div>

              <div className={item.previewClass}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-neutral-800 flex items-center justify-between gap-3">
              <a
                href={item.url}
                download={item.filename}
                className="inline-flex items-center gap-2 bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2.5 rounded-sm text-xs transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </a>

              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-neutral-400 hover:text-white underline underline-offset-4"
              >
                Open op volledig formaat
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Kant-en-klare tekst voor eerste Facebook-post */}
      <div className="border border-neutral-800 p-6 sm:p-8 rounded-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              Kant-en-klare tekst
            </div>
            <h2 className="text-lg font-medium text-white">
              Voorbeeldtekst voor je eerste Facebook-bericht
            </h2>
          </div>

          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex items-center gap-2 border border-neutral-700 hover:border-white text-neutral-200 hover:text-white px-4 py-2 rounded-sm text-xs transition-colors self-start sm:self-auto cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Tekst gekopieerd!' : 'Kopieer berichttekst'}</span>
          </button>
        </div>

        <pre className="text-xs sm:text-sm text-neutral-300 whitespace-pre-wrap font-sans leading-relaxed bg-neutral-900/50 border border-neutral-800 p-4 rounded-sm">
          {SUGGESTED_POST_TEXT}
        </pre>
      </div>
    </div>
  );
}
