'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

interface AuthRequiredModalPromptProps {
  onClose: () => void;
  nextPath?: string;
}

export function AuthRequiredModalPrompt({
  onClose,
  nextPath,
}: AuthRequiredModalPromptProps) {
  const { tr } = useLanguage();
  const resolvedNext =
    nextPath ||
    (typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}`
      : '/');
  const loginHref = `/profiel?next=${encodeURIComponent(resolvedNext)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 overflow-y-auto">
      <div className="bg-neutral-950 border border-neutral-800 w-full max-w-md flex flex-col text-neutral-100 p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {tr('Lidmaatschap vereist', 'Account required')}
            </div>
            <h3 className="text-xl font-light tracking-tight text-white">
              {tr('Log eerst in met je account', 'Sign in with your account first')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-neutral-500 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-neutral-400 leading-relaxed">
          {tr(
            "Om een Volvo te claimen, foto's of onderhoud toe te voegen, of een project/sloopmelding door te geven, heb je een gratis P80 Legacy-account nodig. Zo blijft iedere bijdrage betrouwbaar gekoppeld.",
            'To claim a Volvo, add photos or maintenance records, or submit a project/scrapped report, you need a free P80 Legacy account so every contribution remains reliably linked.'
          )}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-800">
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-neutral-400 hover:text-white transition-colors py-2"
          >
            {tr('Annuleren', 'Cancel')}
          </button>
          <Link
            href={loginHref}
            onClick={onClose}
            className="inline-flex items-center gap-2 bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-5 py-2.5 rounded-sm text-xs transition-colors"
          >
            <span>{tr('Inloggen of registreren', 'Sign in or register')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
