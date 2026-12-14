'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { Search, ArrowRight, X } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { VolvoCar, VolvoModel } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { HistorieScoreMeter } from '@/components/HistorieScoreMeter';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';
import { useLanguage } from '@/i18n/LanguageContext';

const SUPPORTED_MODELS: VolvoModel[] = ['850', 'S70', 'V70', 'C70'];

function SearchContent() {
  const searchParams = useSearchParams();
  const { tr, tVal } = useLanguage();

  const [cars, setCars] = useState<VolvoCar[]>([]);
  const [photosMap, setPhotosMap] = useState<Record<string, { count: number; coverUrl: string }>>(
    {}
  );
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [selectedModel, setSelectedModel] = useState<string>(searchParams.get('model') || 'ALL');
  const [sortBy, setSortBy] = useState<'historie' | 'bouwjaar' | 'fotos'>('historie');

  const [isRdwLoading, setIsRdwLoading] = useState(false);
  const [rdwResult, setRdwResult] = useState<{ car?: VolvoCar; error?: string } | null>(null);

  useEffect(() => {
    const loadData = () => {
      const all = VolvoStore.getCars().filter((c) => !c.isRdwRegisterOnly);
      setCars(all);
      setPhotosMap(VolvoStore.getAllPhotosMap());
    };
    loadData();
    window.addEventListener('p80legacy_storage_updated', loadData);
    return () => window.removeEventListener('p80legacy_storage_updated', loadData);
  }, []);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearchTerm(q);
    const m = searchParams.get('model');
    if (m) setSelectedModel(m.toUpperCase());
  }, [searchParams]);

  const filteredCars = useMemo(() => {
    let result = [...cars];

    if (selectedModel !== 'ALL') {
      result = result.filter((c) => c.model === selectedModel);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      const cleanQ = cleanKenteken(searchTerm);
      result = result.filter(
        (c) =>
          c.cleanKenteken.toLowerCase().includes(cleanQ.toLowerCase()) ||
          c.kenteken.toLowerCase().includes(q) ||
          c.model.toLowerCase().includes(q) ||
          c.uitvoering.toLowerCase().includes(q) ||
          c.motor.toLowerCase().includes(q) ||
          c.kleur.toLowerCase().includes(q)
      );
    }

    result.sort((a, b) => {
      if (sortBy === 'historie') return b.historieScore - a.historieScore;
      if (sortBy === 'bouwjaar') return b.bouwjaar - a.bouwjaar;
      if (sortBy === 'fotos') return b.statistieken.aantalFotos - a.statistieken.aantalFotos;
      return 0;
    });

    return result;
  }, [cars, selectedModel, searchTerm, sortBy]);

  const cleanTerm = cleanKenteken(searchTerm);
  const isLikelyPlate = cleanTerm.length >= 5 && cleanTerm.length <= 8;
  const plateExistsInWebapp = cars.some((c) => c.cleanKenteken === cleanTerm);

  const handleRdwLookup = async () => {
    if (!cleanTerm) return;
    setIsRdwLoading(true);
    setRdwResult(null);

    try {
      const res = await fetch(`/api/rdw/${cleanTerm}`);
      const data = await res.json();

      if (res.ok && data.car) {
        const enrichedCar: VolvoCar = { ...data.car, isRdwRegisterOnly: false };
        VolvoStore.saveCar(enrichedCar);
        setRdwResult({ car: enrichedCar });
      } else {
        setRdwResult({
          error:
            data.error ||
            tr('Geen geldige klassieke Volvo gevonden.', 'No valid classic P80 Volvo found.'),
        });
      }
    } catch {
      setRdwResult({
        error: tr('Kon RDW voertuigregister niet bereiken.', 'Could not reach RDW register.'),
      });
    } finally {
      setIsRdwLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-10 flex-1 w-full">
      {/* 1. Kopsectie */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
            {tr('Archief', 'Archive')}
          </div>
          <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
            {tr('Zoeken in P80 Legacy', 'Search P80 Legacy')}
          </h1>
          <p className="text-sm text-neutral-400">
            {tr(
              "Doorzoek gedocumenteerde auto-pagina's of open een nieuw P80-kenteken via de RDW.",
              'Search documented car pages or open a new Dutch P80 license plate via RDW.'
            )}
          </p>
        </div>

        <Link
          href="/register"
          className="inline-flex items-center gap-2 text-xs text-neutral-300 hover:text-white border border-neutral-800 hover:border-neutral-600 px-4 py-2.5 rounded-sm self-start md:self-auto transition-colors"
        >
          <span>{tr('Volledig Overlevingsregister', 'Full Survival Register')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* 2. Zoek- en filterbalk */}
      <div className="border-y border-neutral-800 py-5 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setRdwResult(null);
            }}
            placeholder={tr(
              'Kenteken, model, motor of fabriekskleur...',
              'License plate, model, engine or factory paint...'
            )}
            className="w-full bg-neutral-950 border border-neutral-800 focus:border-white focus:outline-none text-white pl-10 pr-9 py-3 rounded-sm text-sm placeholder-neutral-500 transition-colors"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setRdwResult(null);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedModel('ALL')}
              className={`px-3.5 py-2 rounded-sm border transition-colors ${
                selectedModel === 'ALL'
                  ? 'bg-white text-neutral-950 border-white font-medium'
                  : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-600'
              }`}
            >
              {tr('Alle', 'All')} ({cars.length})
            </button>
            {SUPPORTED_MODELS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedModel(m)}
                className={`px-3.5 py-2 rounded-sm border transition-colors ${
                  selectedModel === m
                    ? 'bg-white text-neutral-950 border-white font-medium'
                    : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-600'
                }`}
              >
                Volvo {m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-neutral-500">{tr('Volgorde', 'Sort by')}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'historie' | 'bouwjaar' | 'fotos')}
              className="bg-neutral-950 border border-neutral-800 rounded-sm px-2.5 py-1.5 text-white focus:outline-none focus:border-white"
            >
              <option value="historie">{tr('Historie-score', 'History score')}</option>
              <option value="bouwjaar">{tr('Bouwjaar', 'Build year')}</option>
              <option value="fotos">{tr("Aantal foto's", 'Photo count')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. Nieuw kenteken direct opzoeken bij RDW */}
      {isLikelyPlate && !plateExistsInWebapp && (
        <div className="border border-neutral-800 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm text-white">
                {tr('Kenteken', 'Look up plate')}{' '}
                <span className="font-mono">{formatKenteken(cleanTerm)}</span>{' '}
                {tr('opzoeken bij RDW', 'in Dutch RDW register')}
              </div>
              <p className="text-xs text-neutral-400">
                {tr(
                  'Haal de RDW-gegevens op om deze auto-pagina te openen in het archief.',
                  'Fetch official RDW data to open this vehicle page in the archive.'
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={handleRdwLookup}
              disabled={isRdwLoading}
              className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium text-xs px-4 py-2.5 rounded-sm self-start sm:self-auto transition-colors disabled:opacity-40"
            >
              {isRdwLoading
                ? tr('RDW bevragen...', 'Querying RDW...')
                : tr('Ophalen bij RDW', 'Fetch from RDW')}
            </button>
          </div>

          {rdwResult?.error && (
            <p className="text-xs text-rose-300 border-t border-neutral-800 pt-3">
              {rdwResult.error}
            </p>
          )}

          {rdwResult?.car && (
            <div className="border-t border-neutral-800 pt-3 flex items-center justify-between gap-3 text-xs">
              <span className="text-neutral-200">
                {tr('Gevonden', 'Found')}: Volvo {rdwResult.car.model} {rdwResult.car.uitvoering} (
                {rdwResult.car.bouwjaar})
              </span>
              <Link
                href={`/auto/${rdwResult.car.cleanKenteken}`}
                className="text-white border-b border-white/60 hover:border-white pb-0.5 shrink-0"
              >
                {tr('Pagina openen', 'Open page')}
              </Link>
            </div>
          )}
        </div>
      )}

      {/* 4. Overzicht van auto-pagina's */}
      {filteredCars.length === 0 ? (
        <div className="py-16 text-center space-y-2 border-b border-neutral-800">
          <p className="text-sm text-neutral-300">
            {tr(
              "Geen archiefpagina's gevonden voor deze zoekopdracht.",
              'No documented archive pages found for this query.'
            )}
          </p>
          <p className="text-xs text-neutral-500">
            {tr("Zoek tussen alle Nederlandse P80's in het ", 'Search all Dutch P80s in the ')}
            <Link href="/register" className="text-neutral-200 underline underline-offset-4">
              {tr('Overlevingsregister', 'Survival Register')}
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-12">
          {filteredCars.map((car) => {
            const cover = photosMap[car.cleanKenteken]?.coverUrl || car.heroImage;
            return (
              <Link
                key={car.cleanKenteken}
                href={`/auto/${car.cleanKenteken}`}
                className="group block"
              >
                <div className="relative aspect-[16/10] w-full bg-neutral-900 overflow-hidden">
                  {cover ? (
                    <Image
                      src={cover}
                      alt={`Volvo ${car.model} ${car.uitvoering}`}
                      fill
                      unoptimized
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-xs text-neutral-600">
                      {tr('Nog geen foto', 'No photo yet')}
                    </div>
                  )}
                </div>

                <div className="pt-4 space-y-4">
                  <div>
                    <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                      {car.model} · {car.bouwjaar}
                    </div>
                    <h3 className="mt-1 text-lg text-white underline-offset-4 decoration-neutral-600 group-hover:underline">
                      {tVal(car.uitvoering)}
                    </h3>
                    <p className="mt-1 text-sm text-neutral-400 line-clamp-1">
                      {tVal(car.motor)} · {tVal(car.kleur)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs text-neutral-500">
                    <KentekenBadge kenteken={car.kenteken} size="sm" />
                    <span>{tVal(car.laatstBijgewerkt)}</span>
                  </div>

                  <HistorieScoreMeter score={car.historieScore} size="sm" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ZoekenPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 p-12 text-center text-sm text-neutral-500">Loading...</div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
