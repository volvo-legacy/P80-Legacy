'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { FotoItem, GebruikerProfiel, VolvoCar } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { useLanguage } from '@/i18n/LanguageContext';

interface UserPhotoEntry {
  photo: FotoItem;
  car: VolvoCar | null;
  cleanKenteken: string;
}

export default function ToegevoegdeFotosPage() {
  const { tr, tVal } = useLanguage();
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<GebruikerProfiel | null>(null);
  const [items, setItems] = useState<UserPhotoEntry[]>([]);

  const load = () => {
    const current = VolvoStore.getCurrentUser();
    setProfile(current);
    if (current) {
      setItems(VolvoStore.getUserPhotos());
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
                "Log in om het overzicht van jouw toegevoegde foto's te bekijken.",
                'Sign in to view the overview of your added photos.'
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
              {tr("Foto's toegevoegd", 'Photos added')} ({items.length})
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
              "Je hebt nog geen foto's toegevoegd op dit profiel.",
              'You have not added any photos on this profile yet.'
            )}
          </p>
          <p className="text-xs text-neutral-500">
            {tr(
              'Open een autopagina en kies “Bijdrage toevoegen → Foto” om beeldmateriaal aan het archief toe te voegen.',
              'Open a car page and choose “Add contribution → Photo” to add imagery to the archive.'
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map(({ photo, car, cleanKenteken }) => (
            <Link
              key={photo.id}
              href={`/auto/${cleanKenteken}?tab=fotos`}
              className="group border border-neutral-800 hover:border-neutral-600 bg-neutral-950 hover:bg-neutral-900/40 flex flex-col transition-colors"
            >
              <div className="relative aspect-[16/10] bg-neutral-900 overflow-hidden border-b border-neutral-800">
                <Image
                  src={photo.url}
                  alt={photo.titel || photo.carKenteken}
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
                <div className="absolute top-2.5 right-2.5 bg-neutral-950/85 border border-neutral-800 px-2 py-0.5 text-[11px] font-mono text-neutral-200">
                  {photo.jaar}
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <KentekenBadge kenteken={photo.carKenteken} size="sm" />
                    <span className="text-[11px] text-neutral-500 font-mono">{photo.datum}</span>
                  </div>

                  <div className="space-y-1">
                    <div className="text-sm text-white group-hover:underline underline-offset-4 decoration-neutral-600 line-clamp-1">
                      {photo.titel}
                    </div>
                    <div className="text-xs text-neutral-400 truncate">
                      {car
                        ? `Volvo ${car.model} ${tVal(car.uitvoering)}`
                        : `Volvo (${photo.carKenteken})`}
                    </div>
                  </div>

                  {photo.omschrijving && (
                    <p className="text-xs text-neutral-500 line-clamp-2">{photo.omschrijving}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-neutral-800/70 text-xs text-neutral-400">
                  <span className="group-hover:text-white transition-colors inline-flex items-center gap-1">
                    <span>{tr('Naar fotoarchief', 'View photo archive')}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      VolvoStore.deleteOwnPhoto(photo.id);
                      load();
                    }}
                    className="text-neutral-500 hover:text-rose-300 transition-colors"
                  >
                    {tr('Verwijderen', 'Delete')}
                  </button>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
