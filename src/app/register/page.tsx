'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  CheckCircle,
  AlertCircle,
  Camera,
  ArrowRight,
  X,
  ChevronLeft,
  ChevronRight,
  Database,
  RefreshCw,
} from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { KentekenBadge } from '@/components/KentekenBadge';
import {
  RdwRegisterFilters,
  RdwRegisterResponse,
  RdwRegisterVehicle,
  VolvoModel,
} from '@/types/volvo';
import {
  mapLocalCarToRegisterVehicle,
  matchesRegisterFilters,
} from '@/utils/rdwRegister';

const MODELS: { value: 'ALL' | VolvoModel; label: string }[] = [
  { value: 'ALL', label: 'Alle P80' },
  { value: '850', label: 'Volvo 850' },
  { value: 'S70', label: 'Volvo S70' },
  { value: 'V70', label: 'Volvo V70 Classic' },
  { value: 'C70', label: 'Volvo C70 (1e gen)' },
];

const RDW_COLOR_OPTIONS = [
  { value: 'ALL', label: 'Alle kleuren' },
  { value: 'GRIJS', label: 'Grijs / Zilver' },
  { value: 'BLAUW', label: 'Blauw' },
  { value: 'ZWART', label: 'Zwart' },
  { value: 'GROEN', label: 'Groen' },
  { value: 'ROOD', label: 'Rood' },
  { value: 'GEEL', label: 'Geel' },
  { value: 'WIT', label: 'Wit' },
  { value: 'BRUIN', label: 'Bruin / Goud' },
  { value: 'BEIGE', label: 'Beige' },
  { value: 'ORANJE', label: 'Oranje / Saffraan' },
  { value: 'PAARS', label: 'Paars' },
];

const YEARS = Array.from({ length: 15 }, (_, i) => String(1991 + i));

function RegisterContent() {
  const searchParams = useSearchParams();

  // Zoekfilters (gesynchroniseerd met eventuele start-URL zoals ?model=850)
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(searchParams.get('q') || '');
  const [model, setModel] = useState<string>(searchParams.get('model')?.toUpperCase() || 'ALL');
  const [carrosserie, setCarrosserie] = useState<string>(
    searchParams.get('carrosserie')?.toLowerCase() || 'ALL'
  );
  const [apk, setApk] = useState<string>(searchParams.get('apk')?.toUpperCase() || 'ALL');
  const [kleur, setKleur] = useState<string>(searchParams.get('kleur')?.toUpperCase() || 'ALL');
  const [motor, setMotor] = useState<string>(searchParams.get('motor')?.toUpperCase() || 'ALL');
  const [bouwjaarVan, setBouwjaarVan] = useState<string>(searchParams.get('van') || '');
  const [bouwjaarTot, setBouwjaarTot] = useState<string>(searchParams.get('tot') || '');
  const [herkomst, setHerkomst] = useState<string>(
    searchParams.get('herkomst')?.toUpperCase() || 'ALL'
  );
  const [sort, setSort] = useState<string>('bouwjaar_asc');
  const [onlyWithPhotos, setOnlyWithPhotos] = useState<boolean>(
    searchParams.get('fotos') === 'true'
  );
  const [page, setPage] = useState<number>(1);

  // Data state
  const [data, setData] = useState<RdwRegisterResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [photosMap, setPhotosMap] = useState<Record<string, { count: number; coverUrl: string }>>(
    {}
  );
  const [localCarsWithPhotos, setLocalCarsWithPhotos] = useState<RdwRegisterVehicle[]>([]);

  // Debounce tekstzoekveld
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Update bij directe URL wijziging (bv. vanuit homepage snelknop)
  useEffect(() => {
    const m = searchParams.get('model');
    if (m) setModel(m.toUpperCase());
    const q = searchParams.get('q');
    if (q !== null) {
      setSearchInput(q);
      setDebouncedQuery(q);
    }
    const a = searchParams.get('apk');
    if (a === 'MET_APK' || a === 'ZONDER_APK') setApk(a);
    const k = searchParams.get('kleur');
    if (k) setKleur(k.toUpperCase());
    setPage(1);
  }, [searchParams]);

  // Laad webapp-foto's om auto's met gebruikersfoto's te herkennen en te linken
  useEffect(() => {
    const syncLocalPhotos = () => {
      const pMap = VolvoStore.getAllPhotosMap();
      setPhotosMap(pMap);

      const allLocal = VolvoStore.getCars();
      const withPhotos = allLocal
        .filter((c) => Boolean(pMap[c.cleanKenteken]?.count))
        .map(mapLocalCarToRegisterVehicle);
      setLocalCarsWithPhotos(withPhotos);
    };

    syncLocalPhotos();
    window.addEventListener('p80legacy_storage_updated', syncLocalPhotos);
    return () => window.removeEventListener('p80legacy_storage_updated', syncLocalPhotos);
  }, []);

  // Actieve filter-set
  const activeFilters: RdwRegisterFilters = useMemo(
    () => ({
      q: debouncedQuery,
      model,
      carrosserie,
      apk,
      kleur,
      motor,
      bouwjaarVan,
      bouwjaarTot,
      herkomst,
      sort,
    }),
    [debouncedQuery, model, carrosserie, apk, kleur, motor, bouwjaarVan, bouwjaarTot, herkomst, sort]
  );

  // Haal live RDW register op
  useEffect(() => {
    let cancelled = false;

    const fetchRegister = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (activeFilters.q) params.set('q', activeFilters.q);
        if (activeFilters.model && activeFilters.model !== 'ALL')
          params.set('model', activeFilters.model);
        if (activeFilters.carrosserie && activeFilters.carrosserie !== 'ALL')
          params.set('carrosserie', activeFilters.carrosserie);
        if (activeFilters.apk && activeFilters.apk !== 'ALL') params.set('apk', activeFilters.apk);
        if (activeFilters.kleur && activeFilters.kleur !== 'ALL')
          params.set('kleur', activeFilters.kleur);
        if (activeFilters.motor && activeFilters.motor !== 'ALL')
          params.set('motor', activeFilters.motor);
        if (activeFilters.bouwjaarVan) params.set('bouwjaarVan', activeFilters.bouwjaarVan);
        if (activeFilters.bouwjaarTot) params.set('bouwjaarTot', activeFilters.bouwjaarTot);
        if (activeFilters.herkomst && activeFilters.herkomst !== 'ALL')
          params.set('herkomst', activeFilters.herkomst);
        if (activeFilters.sort) params.set('sort', activeFilters.sort);
        params.set('page', String(page));
        params.set('limit', '50');

        const res = await fetch(`/api/rdw/register?${params.toString()}`);
        if (!res.ok) throw new Error('Kon register niet laden');
        const json = (await res.json()) as RdwRegisterResponse;
        if (!cancelled) {
          setData(json);
        }
      } catch {
        if (!cancelled) {
          setData(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    fetchRegister();
    return () => {
      cancelled = true;
    };
  }, [activeFilters, page]);

  // Combineer RDW-resultaten met eventuele webapp-auto's met gebruikersfoto's
  const displayedVehicles = useMemo(() => {
    const matchingPhotoCars = localCarsWithPhotos.filter((v) =>
      matchesRegisterFilters(v, activeFilters)
    );

    if (onlyWithPhotos) {
      const rdwWithPhotos = (data?.vehicles || []).filter((v) =>
        Boolean(photosMap[v.cleanKenteken]?.count)
      );
      const map = new Map<string, RdwRegisterVehicle>();
      for (const v of matchingPhotoCars) map.set(v.cleanKenteken, v);
      for (const v of rdwWithPhotos) map.set(v.cleanKenteken, v);
      return Array.from(map.values());
    }

    const rdwList = data?.vehicles || [];
    if (page === 1 && matchingPhotoCars.length > 0) {
      const rdwPlates = new Set(rdwList.map((v) => v.cleanKenteken));
      const extraFromWebapp = matchingPhotoCars.filter((v) => !rdwPlates.has(v.cleanKenteken));
      return [...extraFromWebapp, ...rdwList];
    }

    return rdwList;
  }, [data, localCarsWithPhotos, activeFilters, onlyWithPhotos, photosMap, page]);

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    model !== 'ALL' ||
    carrosserie !== 'ALL' ||
    apk !== 'ALL' ||
    kleur !== 'ALL' ||
    motor !== 'ALL' ||
    Boolean(bouwjaarVan) ||
    Boolean(bouwjaarTot) ||
    herkomst !== 'ALL' ||
    onlyWithPhotos;

  const resetAllFilters = () => {
    setSearchInput('');
    setDebouncedQuery('');
    setModel('ALL');
    setCarrosserie('ALL');
    setApk('ALL');
    setKleur('ALL');
    setMotor('ALL');
    setBouwjaarVan('');
    setBouwjaarTot('');
    setHerkomst('ALL');
    setOnlyWithPhotos(false);
    setPage(1);
  };

  const totalCount = onlyWithPhotos ? displayedVehicles.length : data?.totaal ?? 0;
  const apkCount = onlyWithPhotos
    ? displayedVehicles.filter((v) => v.apkIsGeldig).length
    : data?.metApk ?? 0;
  const noApkCount = onlyWithPhotos
    ? displayedVehicles.filter((v) => !v.apkIsGeldig).length
    : data?.zonderApk ?? 0;
  const totalPages = onlyWithPhotos ? 1 : data?.totalPages ?? 1;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6 flex-1 w-full">
      {/* 1. Compacte Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-300">
            <Database className="w-4 h-4" />
            <span>Officiële RDW Open Data • Compleet Nederlands Register</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            P80 Overlevingsregister
          </h1>
          <p className="text-sm text-neutral-400 max-w-2xl">
            Doorzoek alle geregistreerde Volvo 850, S70, V70 Classic en C70 modellen in Nederland.
            Heeft een gebruiker foto&apos;s toegevoegd op P80 Legacy? Dan kun je die direct openen vanuit de lijst.
          </p>
        </div>

        {/* Live Tellers van huidige selectie */}
        <div className="flex items-center gap-2 sm:gap-3 bg-neutral-900 border border-neutral-800 rounded-sm px-4 py-2.5 text-xs shrink-0">
          <div>
            <span className="text-neutral-400 block text-[11px]">Gevonden</span>
            <strong className="text-white font-mono text-sm sm:text-base">
              {isLoading ? '...' : totalCount.toLocaleString('nl-NL')}
            </strong>
          </div>
          <div className="h-7 w-px bg-neutral-800" />
          <div>
            <span className="text-emerald-400/80 block text-[11px]">Geldige APK</span>
            <strong className="text-emerald-400 font-mono text-sm sm:text-base">
              {isLoading ? '...' : apkCount.toLocaleString('nl-NL')}
            </strong>
          </div>
          <div className="h-7 w-px bg-neutral-800" />
          <div>
            <span className="text-amber-400/80 block text-[11px]">Zonder APK</span>
            <strong className="text-amber-400 font-mono text-sm sm:text-base">
              {isLoading ? '...' : noApkCount.toLocaleString('nl-NL')}
            </strong>
          </div>
        </div>
      </div>

      {/* 2. Simpel & Compleet Zoekpaneel */}
      <div className="bg-neutral-900/90 border border-neutral-800 rounded-sm p-4 sm:p-5 space-y-4">
        {/* Rij A: Zoekbalk + Model knoppen */}
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Zoek op kenteken (bijv. 19-HND-3) of uitvoering (T-5R, R, GLT, TDI, AWD)..."
              className="w-full bg-neutral-950 border border-neutral-700 focus:border-white focus:outline-none text-white pl-10 pr-9 py-2.5 rounded-sm text-sm placeholder-neutral-500"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedQuery('');
                  setPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {MODELS.map((m) => {
              const active = model === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => {
                    setModel(m.value);
                    setPage(1);
                  }}
                  className={`px-3 py-2 rounded-sm text-xs font-bold transition-colors ${
                    active
                      ? 'bg-white text-neutral-950'
                      : 'bg-neutral-950 text-neutral-300 hover:text-white border border-neutral-800'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rij B: Alle RDW Filteropties */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs pt-1">
          {/* Carrosserie */}
          <div className="space-y-1">
            <label className="text-neutral-400 font-medium block">Carrosserie</label>
            <select
              value={carrosserie}
              onChange={(e) => {
                setCarrosserie(e.target.value);
                setPage(1);
              }}
              className="w-full bg-neutral-950 border border-neutral-700 rounded-sm px-2.5 py-2 text-white focus:outline-none focus:border-white"
            >
              <option value="ALL">Alle carrosserieën</option>
              <option value="stationwagen">Stationwagen (Estate)</option>
              <option value="sedan">Sedan</option>
              <option value="coupe">Coupé</option>
              <option value="cabriolet">Cabriolet</option>
            </select>
          </div>

          {/* APK Status */}
          <div className="space-y-1">
            <label className="text-neutral-400 font-medium block">APK-status</label>
            <select
              value={apk}
              onChange={(e) => {
                setApk(e.target.value);
                setPage(1);
              }}
              className="w-full bg-neutral-950 border border-neutral-700 rounded-sm px-2.5 py-2 text-white focus:outline-none focus:border-white"
            >
              <option value="ALL">Alle (Met &amp; zonder APK)</option>
              <option value="MET_APK">Op de weg (Geldige APK)</option>
              <option value="ZONDER_APK">Geen APK / Geschorst</option>
            </select>
          </div>

          {/* Kleur */}
          <div className="space-y-1">
            <label className="text-neutral-400 font-medium block">Kleur (RDW)</label>
            <select
              value={kleur}
              onChange={(e) => {
                setKleur(e.target.value);
                setPage(1);
              }}
              className="w-full bg-neutral-950 border border-neutral-700 rounded-sm px-2.5 py-2 text-white focus:outline-none focus:border-white"
            >
              {RDW_COLOR_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Motor / Cilinderinhoud */}
          <div className="space-y-1">
            <label className="text-neutral-400 font-medium block">Motorisering</label>
            <select
              value={motor}
              onChange={(e) => {
                setMotor(e.target.value);
                setPage(1);
              }}
              className="w-full bg-neutral-950 border border-neutral-700 rounded-sm px-2.5 py-2 text-white focus:outline-none focus:border-white"
            >
              <option value="ALL">Alle motoren</option>
              <option value="2.3">2.3 Turbo / T5 / R</option>
              <option value="2.5">2.4 / 2.5 Benzine</option>
              <option value="2.0">2.0 Benzine / Turbo</option>
              <option value="TDI">2.5 TDI Diesel</option>
            </select>
          </div>

          {/* Bouwjaar Van - Tot */}
          <div className="space-y-1">
            <label className="text-neutral-400 font-medium block">Bouwjaar (van – tot)</label>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={bouwjaarVan}
                onChange={(e) => {
                  setBouwjaarVan(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-neutral-950 border border-neutral-700 rounded-sm px-2 py-2 text-white focus:outline-none focus:border-white"
              >
                <option value="">Van</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <select
                value={bouwjaarTot}
                onChange={(e) => {
                  setBouwjaarTot(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-neutral-950 border border-neutral-700 rounded-sm px-2 py-2 text-white focus:outline-none focus:border-white"
              >
                <option value="">Tot</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Herkomst & Sortering */}
          <div className="space-y-1">
            <label className="text-neutral-400 font-medium block">Herkomst &amp; Volgorde</label>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={herkomst}
                onChange={(e) => {
                  setHerkomst(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-neutral-950 border border-neutral-700 rounded-sm px-2 py-2 text-white focus:outline-none focus:border-white"
              >
                <option value="ALL">NL &amp; Import</option>
                <option value="NL">Orig. NL</option>
                <option value="IMPORT">Import</option>
              </select>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-neutral-950 border border-neutral-700 rounded-sm px-2 py-2 text-white focus:outline-none focus:border-white"
              >
                <option value="bouwjaar_asc">Oudste</option>
                <option value="bouwjaar_desc">Nieuwste</option>
                <option value="apk_desc">APK datum</option>
                <option value="kenteken_asc">Kenteken</option>
              </select>
            </div>
          </div>
        </div>

        {/* Rij C: Snelle foto-toggle & Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-800/80 text-xs">
          <button
            type="button"
            onClick={() => {
              setOnlyWithPhotos((prev) => !prev);
              setPage(1);
            }}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-sm font-semibold border transition-colors ${
              onlyWithPhotos
                ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
            }`}
          >
            <Camera className="w-3.5 h-3.5 text-sky-400" />
            <span>Alleen P80&apos;s met gebruikersfoto&apos;s op de webapp</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-sky-300 hover:underline font-semibold inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Wis alle filters</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Resultatenlijst */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-sm p-12 text-center space-y-3">
            <RefreshCw className="w-6 h-6 text-sky-300 animate-spin mx-auto" />
            <p className="text-sm text-neutral-400">RDW P80-register wordt geraadpleegd...</p>
          </div>
        ) : displayedVehicles.length === 0 ? (
          <div className="bg-neutral-900/40 border border-neutral-800 rounded-sm p-12 text-center space-y-3">
            <p className="text-base font-bold text-neutral-200">
              Geen P80 Volvo&apos;s gevonden met deze zoekfilters.
            </p>
            <p className="text-xs text-neutral-500">
              Pas een filter aan of wis de huidige selectie om alle geregistreerde P80&apos;s te zien.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs text-sky-300 hover:underline font-bold"
              >
                Wis alle filters
              </button>
            )}
          </div>
        ) : (
          <div className="bg-neutral-900/70 border border-neutral-800 rounded-sm overflow-hidden divide-y divide-neutral-800/80">
            {/* Kolomkoppen (Desktop) */}
            <div className="hidden md:grid md:grid-cols-12 gap-4 px-5 py-3 bg-neutral-950/70 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
              <div className="col-span-2">Kenteken</div>
              <div className="col-span-3">Model &amp; Uitvoering</div>
              <div className="col-span-2">Bouwjaar &amp; Kleur</div>
              <div className="col-span-2">Motor &amp; Carrosserie</div>
              <div className="col-span-3 text-right">APK &amp; Gebruikersfoto&apos;s</div>
            </div>

            {displayedVehicles.map((v) => {
              const photoInfo = photosMap[v.cleanKenteken];
              const hasUserPhotos = Boolean(photoInfo && photoInfo.count > 0);

              return (
                <div
                  key={v.cleanKenteken}
                  className={`px-4 sm:px-5 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center transition-colors ${
                    hasUserPhotos ? 'bg-sky-950/15 hover:bg-sky-950/25' : 'hover:bg-neutral-900'
                  }`}
                >
                  {/* 1. Kenteken */}
                  <div className="md:col-span-2 flex items-center justify-between md:justify-start">
                    <KentekenBadge kenteken={v.kenteken} size="sm" />
                    <span className="md:hidden text-xs font-mono text-neutral-400">
                      {v.bouwjaar} • {v.isOrigineelNL ? 'Orig. NL' : 'Import'}
                    </span>
                  </div>

                  {/* 2. Model & Handelsbenaming */}
                  <div className="md:col-span-3 min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {v.handelsbenaming}
                    </div>
                    <div className="text-xs text-neutral-400">
                      Volvo {v.model} • Toelating {v.datumEersteToelating}
                    </div>
                  </div>

                  {/* 3. Bouwjaar & Kleur */}
                  <div className="md:col-span-2 flex items-center gap-3 md:block space-y-0.5 text-xs">
                    <div className="hidden md:flex items-center gap-1.5 text-neutral-200 font-semibold">
                      <span>{v.bouwjaar}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400 font-normal">
                        {v.isOrigineelNL ? 'Orig. NL' : 'Import'}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-neutral-300">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
                        style={{ backgroundColor: v.kleurHex }}
                      />
                      <span>{v.kleurLabel}</span>
                    </div>
                  </div>

                  {/* 4. Motor & Carrosserie */}
                  <div className="md:col-span-2 text-xs text-neutral-300 space-y-0.5">
                    <div className="font-medium">{v.carrosserie}</div>
                    <div className="text-neutral-400 font-mono text-[11px]">
                      {v.cilinderinhoud ? `${v.cilinderinhoud.toLocaleString('nl-NL')} cc` : 'Onbekend'}
                      {v.aantalCilinders ? ` • ${v.aantalCilinders} cil.` : ''}
                    </div>
                  </div>

                  {/* 5. APK Status + Link ALLEEN indien er gebruikersfoto's zijn */}
                  <div className="md:col-span-3 flex flex-wrap items-center justify-between md:justify-end gap-2.5">
                    {v.apkIsGeldig ? (
                      <span className="inline-flex items-center gap-1 bg-emerald-950/80 border border-emerald-800/80 text-emerald-300 text-[11px] font-semibold px-2.5 py-1 rounded-sm">
                        <CheckCircle className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span>APK t/m {v.apkGeldigTot}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 bg-amber-950/60 border border-amber-900/70 text-amber-300 text-[11px] font-medium px-2.5 py-1 rounded-sm">
                        <AlertCircle className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>Geen geldige APK</span>
                      </span>
                    )}

                    {hasUserPhotos && photoInfo && (
                      <Link
                        href={`/auto/${v.cleanKenteken}?tab=fotos`}
                        className="inline-flex items-center gap-2 bg-white hover:bg-neutral-200 text-neutral-950 font-bold text-xs pl-1.5 pr-3 py-1 rounded-sm transition-colors shadow-sm"
                      >
                        <span className="relative w-6 h-6 rounded overflow-hidden bg-neutral-900 shrink-0">
                          <Image
                            src={photoInfo.coverUrl}
                            alt={`Foto ${v.kenteken}`}
                            fill
                            sizes="24px"
                            className="object-cover"
                          />
                        </span>
                        <Camera className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {photoInfo.count} {photoInfo.count === 1 ? 'foto' : "foto's"}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 4. Paginering */}
        {!isLoading && !onlyWithPhotos && totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-xs text-neutral-400">
            <span>
              Pagina <strong className="text-white">{page}</strong> van{' '}
              <strong className="text-white">{totalPages.toLocaleString('nl-NL')}</strong> (50 per pagina)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-sm bg-neutral-900 border border-neutral-800 text-white hover:bg-neutral-800 disabled:opacity-40 transition-colors font-semibold"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Vorige</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-sm bg-neutral-900 border border-neutral-800 text-white hover:bg-neutral-800 disabled:opacity-40 transition-colors font-semibold"
              >
                <span>Volgende</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function OverlevingsregisterPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-neutral-500">
          Laden van het P80 Overlevingsregister...
        </div>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}
