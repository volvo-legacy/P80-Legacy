'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  Car,
  ArrowRight,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  X,
  Database,
} from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { VolvoCar, VolvoModel } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { HistorieScoreMeter } from '@/components/HistorieScoreMeter';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';

const SUPPORTED_MODELS: VolvoModel[] = ['850', 'S70', 'V70', 'C70'];

function SearchContent() {
  const searchParams = useSearchParams();

  const [cars, setCars] = useState<VolvoCar[]>([]);
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [selectedModel, setSelectedModel] = useState<string>(searchParams.get('model') || 'ALL');
  const [sortBy, setSortBy] = useState<'historie' | 'bouwjaar' | 'fotos'>('historie');

  // RDW Live kenteken lookup state (voor het opzoeken/aanmaken van een archiefpagina)
  const [isRdwLoading, setIsRdwLoading] = useState(false);
  const [rdwResult, setRdwResult] = useState<{ car?: VolvoCar; error?: string } | null>(null);

  useEffect(() => {
    const loadData = () => {
      // Toon op de zoekpagina de auto's met een actieve archiefpagina op de webapp
      const all = VolvoStore.getCars().filter((c) => !c.isRdwRegisterOnly);
      setCars(all);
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
        setRdwResult({ error: data.error || 'Geen geldige klassieke Volvo gevonden.' });
      }
    } catch {
      setRdwResult({ error: 'Kon RDW voertuigregister niet bereiken.' });
    } finally {
      setIsRdwLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 flex-1 w-full">
      {/* 1. Header + Directe verwijzing naar het Overlevingsregister */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white flex items-center gap-3">
            <Search className="w-7 h-7 text-sky-300" />
            <span>Zoeken in P80 Legacy Archief</span>
          </h1>
          <p className="text-sm text-neutral-400 max-w-2xl">
            Doorzoek de Volvo&apos;s die al verhalen, onderhoud en foto&apos;s op P80 Legacy hebben, of voer je eigen kenteken in om een pagina te openen.
          </p>
        </div>

        <Link
          href="/register"
          className="inline-flex items-center gap-2 bg-neutral-900 hover:bg-neutral-800 border border-sky-400/40 hover:border-sky-400 text-sky-300 font-bold text-xs px-4 py-3 rounded-sm transition-all shrink-0 self-start lg:self-auto"
        >
          <Database className="w-4 h-4 text-sky-300" />
          <span>Zoek in álle NL P80&apos;s (Overlevingsregister)</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* 2. Zoek- en filterbalk */}
      <div className="bg-neutral-900/90 border border-neutral-800 rounded-sm p-5 space-y-4">
        <div className="relative">
          <Search className="w-5 h-5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setRdwResult(null);
            }}
            placeholder="Zoek op kenteken (bijv. LS-NB-44), model, uitvoering of kleur..."
            className="w-full bg-neutral-950 border border-neutral-700 focus:border-white focus:outline-none text-white pl-11 pr-10 py-3 rounded-sm text-sm sm:text-base placeholder-neutral-500"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setRdwResult(null);
              }}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedModel('ALL')}
              className={`px-3 py-1.5 rounded-sm text-xs font-semibold transition-all ${
                selectedModel === 'ALL'
                  ? 'bg-white text-neutral-950'
                  : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
              }`}
            >
              Alle modellen ({cars.length})
            </button>
            {SUPPORTED_MODELS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedModel(m)}
                className={`px-3 py-1.5 rounded-sm text-xs font-semibold transition-all ${
                  selectedModel === m
                    ? 'bg-white text-neutral-950'
                    : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                }`}
              >
                Volvo {m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-neutral-400">Sorteer op:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'historie' | 'bouwjaar' | 'fotos')}
              className="bg-neutral-950 border border-neutral-700 rounded-sm px-2.5 py-1.5 text-white focus:outline-none focus:border-white"
            >
              <option value="historie">Historie-score</option>
              <option value="bouwjaar">Bouwjaar</option>
              <option value="fotos">Aantal foto&apos;s</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. Nieuw kenteken opzoeken bij RDW om auto-pagina te openen */}
      {isLikelyPlate && !plateExistsInWebapp && (
        <div className="bg-neutral-900 border border-blue-800/80 rounded-sm p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-900/60 rounded-sm text-blue-300">
                <Car className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Kenteken {formatKenteken(cleanTerm)} opzoeken en openen op P80 Legacy
                </h3>
                <p className="text-xs text-neutral-300">
                  Haal de RDW-gegevens op om een archiefpagina aan te maken en foto&apos;s of historie toe te voegen.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRdwLookup}
              disabled={isRdwLoading}
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2.5 rounded-sm flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              {isRdwLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>RDW bevragen...</span>
                </>
              ) : (
                <>
                  <span>Ophalen bij RDW</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>

          {rdwResult?.error && (
            <div className="p-3 bg-rose-950/60 border border-rose-800 text-rose-200 text-xs rounded-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{rdwResult.error}</span>
            </div>
          )}

          {rdwResult?.car && (
            <div className="p-3 bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs rounded-sm flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>
                  Gevonden: <strong>Volvo {rdwResult.car.model} {rdwResult.car.uitvoering}</strong> ({rdwResult.car.bouwjaar})
                </span>
              </div>
              <Link
                href={`/auto/${rdwResult.car.cleanKenteken}`}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-sm text-xs shrink-0"
              >
                Open Pagina
              </Link>
            </div>
          )}
        </div>
      )}

      {/* 4. Overzicht van auto's met archiefpagina */}
      {filteredCars.length === 0 ? (
        <div className="bg-neutral-900/40 border border-neutral-800 rounded-sm p-12 text-center space-y-3">
          <Car className="w-10 h-10 text-neutral-600 mx-auto" />
          <h3 className="text-base font-bold text-neutral-200">
            Geen archiefpagina&apos;s gevonden voor deze zoekopdracht
          </h3>
          <p className="text-xs text-neutral-500 max-w-md mx-auto">
            Zoek je tussen alle in Nederland geregistreerde P80&apos;s? Gebruik dan het{' '}
            <Link href="/register" className="text-sky-300 hover:underline font-semibold">
              P80 Overlevingsregister
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCars.map((car) => (
            <Link
              key={car.cleanKenteken}
              href={`/auto/${car.cleanKenteken}`}
              className="group bg-neutral-900/80 hover:bg-neutral-800/80 border border-neutral-800 hover:border-neutral-700 rounded-sm overflow-hidden flex flex-col transition-all duration-200"
            >
              <div className="relative h-48 w-full bg-neutral-950 overflow-hidden">
                <Image
                  src={car.heroImage}
                  alt={`${car.model} ${car.uitvoering}`}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-90 group-hover:opacity-100"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-transparent to-black/40" />

                <div className="absolute top-3 left-3">
                  <KentekenBadge kenteken={car.kenteken} size="sm" />
                </div>

                <div className="absolute top-3 right-3 bg-neutral-900/90 backdrop-blur-md border border-neutral-700 text-neutral-200 text-xs font-semibold px-2 py-0.5 rounded-sm">
                  {car.bouwjaar}
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="text-xs uppercase font-bold tracking-wider text-neutral-400 mb-1">
                    Volvo {car.model} • {car.generatie}
                  </div>
                  <h3 className="text-lg font-bold text-white group-hover:text-sky-300 transition-colors">
                    {car.uitvoering}
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1 line-clamp-1">
                    {car.motor} • {car.kleur}
                  </p>
                </div>

                <div className="pt-3 border-t border-neutral-800">
                  <HistorieScoreMeter score={car.historieScore} size="sm" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ZoekenPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-neutral-500">Laden van zoekarchief...</div>}>
      <SearchContent />
    </Suspense>
  );
}
