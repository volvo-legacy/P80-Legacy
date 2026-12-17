'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { EigenaarRecord, GebruikerProfiel, VolvoCar } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { useLanguage } from '@/i18n/LanguageContext';

interface ClaimedCarEntry {
  claim: EigenaarRecord;
  car: VolvoCar | null;
  cleanKenteken: string;
}

export default function GeclaimdeVolvosPage() {
  const { tr, tVal } = useLanguage();
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<GebruikerProfiel | null>(null);
  const [items, setItems] = useState<ClaimedCarEntry[]>([]);
  const [photosMap, setPhotosMap] = useState<Record<string, { count: number; coverUrl: string }>>(
    {}
  );

  const load = () => {
    const current = VolvoStore.getCurrentUser();
    setProfile(current);
    if (current) {
      setItems(VolvoStore.getUserClaimedCars());
      setPhotosMap(VolvoStore.getAllPhotosMap());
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

    const missing = items.filter((i) => !i.car);
    if (missing.length === 0) return;

    missing.forEach((m) => {
      fetch(`/api/rdw/${m.cleanKenteken}`)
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
                "Log in om het overzicht van jouw geclaimde Volvo's te bekijken.",
                'Sign in to view the overview of your claimed Volvos.'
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

  const getRoleLabel = (claim: EigenaarRecord) => {
    if (claim.slotType === 'eerste_nl') return tr('1e Eigenaar (NL)', '1st Owner (NL)');
    if (claim.isHuidig || claim.slotType === 'huidig') {
      return tr('Huidige eigenaar', 'Current owner');
    }
    return tr('Voormalige eigenaar', 'Former owner');
  };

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
              {tr("Mijn Volvo's", 'My Volvos')} ({items.length})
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
              "Je hebt nog geen Volvo's aan jouw profiel gekoppeld.",
              'You have not linked any Volvos to your profile yet.'
            )}
          </p>
          <p className="text-xs text-neutral-500">
            {tr(
              'Zoek een P80 op kenteken en meld je als eigenaar om jouw bezitsperiode toe te voegen aan het archief.',
              'Look up a P80 by license plate and register as owner to add your ownership period to the archive.'
            )}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-neutral-800 border-b border-neutral-800">
          {items.map(({ claim, car, cleanKenteken }) => {
            const cover = photosMap[cleanKenteken]?.coverUrl || car?.heroImage;
            return (
              <li key={claim.id}>
                <Link
                  href={`/auto/${cleanKenteken}`}
                  className="group py-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center hover:bg-neutral-900/40 transition-colors"
                >
                  <div className="md:col-span-3 flex items-center gap-3">
                    {cover && (
                      <div className="relative w-12 h-9 bg-neutral-900 overflow-hidden shrink-0 border border-neutral-800">
                        <Image
                          src={cover}
                          alt={claim.carKenteken}
                          fill
                          unoptimized
                          sizes="48px"
                          className="object-cover"
                        />
                      </div>
                    )}
                    <KentekenBadge kenteken={claim.carKenteken} size="sm" />
                  </div>

                  <div className="md:col-span-5 min-w-0 space-y-0.5">
                    <div className="text-sm text-white group-hover:underline underline-offset-4 decoration-neutral-600 truncate">
                      {car
                        ? `Volvo ${car.model} ${tVal(car.uitvoering)}`
                        : `Volvo (${claim.carKenteken})`}
                    </div>
                    {car ? (
                      <div className="text-xs text-neutral-400 truncate">
                        {car.bouwjaar} · {tVal(car.motor)} · {tVal(car.kleur)}
                      </div>
                    ) : (
                      <div className="text-xs text-neutral-500">
                        {tr('Gegevens ophalen...', 'Fetching details...')}
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-2 text-xs space-y-0.5">
                    <div className="text-neutral-200">{getRoleLabel(claim)}</div>
                    <div className="text-neutral-500 font-mono truncate">{tVal(claim.periode)}</div>
                  </div>

                  <div className="md:col-span-2 flex items-center md:justify-end gap-3 text-xs">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        VolvoStore.deleteOwnClaim(claim.id);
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
            );
          })}
        </ul>
      )}
    </div>
  );
}
