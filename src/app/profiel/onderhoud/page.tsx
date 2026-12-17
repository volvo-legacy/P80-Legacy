'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { GebruikerProfiel, OnderhoudRecord, VolvoCar } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { useLanguage } from '@/i18n/LanguageContext';

interface UserMaintenanceEntry {
  record: OnderhoudRecord;
  car: VolvoCar | null;
  cleanKenteken: string;
}

export default function OnderhoudsRegistratiesPage() {
  const { lang, tr, tVal } = useLanguage();
  const numLocale = lang === 'en' ? 'en-GB' : 'nl-NL';
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<GebruikerProfiel | null>(null);
  const [items, setItems] = useState<UserMaintenanceEntry[]>([]);

  const load = () => {
    const current = VolvoStore.getCurrentUser();
    setProfile(current);
    if (current) {
      setItems(VolvoStore.getUserMaintenance());
    } else {
      setItems([]);
    }
  };

  useEffect(() => {
    setMounted(true);
    load();
    VolvoStore.syncFromCloud().catch(() => {});
    window.addEventListener('p80legacy_storage_updated', load);
    return () => window.removeEventListener('p80legacy_storage_updated', load);
  }, []);

  useEffect(() => {
    if (!mounted || items.length === 0) return;

    const missingPlates = Array.from(
      new Set(items.filter((i) => !i.car).map((i) => i.cleanKenteken))
    );
    if (missingPlates.length === 0) return;

    missingPlates.forEach((plate) => {
      fetch(`/api/rdw/${plate}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { car?: VolvoCar } | null) => {
          if (data?.car) {
            VolvoStore.saveCar({ ...data.car, isRdwRegisterOnly: false });
          }
        })
        .catch(() => {});
    });
  }, [mounted, items]);

  if (!mounted) {
    return (
      <div className="flex-1 p-16 text-center text-sm text-neutral-500">
        {tr('Laden...', 'Loading...')}
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex-1 flex items-center justify-center px-4 py-20">
        <div className="max-w-md w-full border border-neutral-800 p-8 sm:p-10 space-y-6">
          <div className="space-y-2">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {tr('Profiel', 'Profile')}
            </div>
            <h1 className="text-2xl font-light tracking-tight text-white">
              {tr('Niet ingelogd', 'Not signed in')}
            </h1>
            <p className="text-sm text-neutral-400">
              {tr(
                'Log in om het overzicht van jouw onderhoudsregistraties te bekijken.',
                'Sign in to view the overview of your maintenance entries.'
              )}
            </p>
          </div>
          <Link
            href="/profiel"
            className="inline-flex items-center gap-2 bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-5 py-2.5 rounded-sm text-xs transition-colors"
          >
            <span>{tr('Naar inloggen', 'Go to sign in')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-8 flex-1 w-full">
      <div className="space-y-4">
        <Link
          href="/profiel"
          className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{tr('Terug naar profiel', 'Back to profile')}</span>
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-800 pb-5">
          <div className="space-y-1">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {profile.naam}
            </div>
            <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
              {tr('Onderhoudsregistraties', 'Maintenance entries')} ({items.length})
            </h1>
          </div>

          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 text-xs text-neutral-300 hover:text-white transition-colors self-start sm:self-auto"
          >
            <span>{tr('Kenteken opzoeken', 'Look up license plate')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="py-12 border-b border-neutral-800 space-y-3">
          <p className="text-sm text-neutral-400">
            {tr(
              'Je hebt nog geen onderhoudsregistraties toegevoegd op dit profiel.',
              'You have not added any maintenance entries on this profile yet.'
            )}
          </p>
          <p className="text-xs text-neutral-500">
            {tr(
              'Open een autopagina en kies “Bijdrage toevoegen → Onderhoud” om uitgevoerd onderhoud en kilometerstanden vast te leggen.',
              'Open a car page and choose “Add contribution → Maintenance” to log completed maintenance and mileage.'
            )}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-neutral-800 border-b border-neutral-800">
          {items.map(({ record, car, cleanKenteken }) => (
            <li key={record.id}>
              <Link
                href={`/auto/${cleanKenteken}?tab=historie&filter=onderhoud`}
                className="group py-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center hover:bg-neutral-900/40 transition-colors"
              >
                <div className="md:col-span-3 space-y-1">
                  <KentekenBadge kenteken={record.carKenteken} size="sm" />
                  <div className="text-xs text-neutral-400 truncate">
                    {car
                      ? `Volvo ${car.model} ${tVal(car.uitvoering)}`
                      : `Volvo (${record.carKenteken})`}
                  </div>
                </div>

                <div className="md:col-span-5 min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-white group-hover:underline underline-offset-4 decoration-neutral-600 truncate">
                      {tVal(record.onderdeel)}
                    </span>
                    {record.heeftFactuur && (
                      <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 border border-neutral-700 text-neutral-300 shrink-0">
                        {tr('Factuur', 'Invoice')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-400 line-clamp-1">{record.omschrijving}</p>
                </div>

                <div className="md:col-span-2 text-xs space-y-0.5">
                  <div className="text-neutral-200 font-mono tabular-nums">
                    {record.kilometerstand > 0
                      ? `${record.kilometerstand.toLocaleString(numLocale)} km`
                      : tr('Km-stand onbekend', 'Mileage unknown')}
                  </div>
                  <div className="text-neutral-500 font-mono">{record.datum}</div>
                </div>

                <div className="md:col-span-2 flex items-center md:justify-end gap-3 text-xs">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      VolvoStore.deleteOwnMaintenance(record.id);
                      load();
                    }}
                    className="text-neutral-500 hover:text-rose-300 transition-colors py-1"
                  >
                    {tr('Verwijderen', 'Delete')}
                  </button>
                  <ArrowRight className="w-4 h-4 hidden md:inline text-neutral-500 group-hover:text-white transition-colors" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
