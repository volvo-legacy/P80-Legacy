'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  Filter,
  Car,
  ArrowRight,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  SlidersHorizontal,
  X,
  ShieldCheck,
  Activity,
  Gauge,
  Sparkles,
  Zap
} from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { VolvoCar, VolvoModel, RdwP80Stats } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { HistorieScoreMeter } from '@/components/HistorieScoreMeter';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';

const SUPPORTED_MODELS: VolvoModel[] = ['850', 'S70', 'V70', 'C70'];

function SearchContent() {
  const searchParams = useSearchParams();

  const [cars, setCars] = useState<VolvoCar[]>([]);
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [selectedModel, setSelectedModel] = useState<string>(searchParams.get('model') || 'ALL');
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedApk, setSelectedApk] = useState<'ALL' | 'MET_APK' | 'ZONDER_APK'>('ALL');
  const [selectedSpecialeEditie, setSelectedSpecialeEditie] = useState<string>('ALL');
  const [selectedMotorType, setSelectedMotorType] = useState<string>('ALL');
  const [selectedTransmissie, setSelectedTransmissie] = useState<string>('ALL');
  const [selectedAandrijving, setSelectedAandrijving] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'historie' | 'bouwjaar' | 'fotos'>('historie');

  // RDW Live overlevingsstatistieken
  const [rdwStats, setRdwStats] = useState<RdwP80Stats | null>(null);
  const [isStatsLoading, setIsStatsLoading] = useState(false);

  // RDW Live kenteken lookup state
  const [isRdwLoading, setIsRdwLoading] = useState(false);
  const [rdwResult, setRdwResult] = useState<{ car?: VolvoCar; error?: string } | null>(null);

  const loadData = () => {
    setCars(VolvoStore.getCars());
  };

  const loadRdwStats = async () => {
    setIsStatsLoading(true);
    try {
      const res = await fetch('/api/rdw/p80-stats');
      if (res.ok) {
        const data = await res.json();
        setRdwStats(data);
      }
    } catch {
      // Stil falen; fallback wordt gebruikt
    } finally {
      setIsStatsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    loadRdwStats();
    window.addEventListener('p80legacy_storage_updated', loadData);
    return () => window.removeEventListener('p80legacy_storage_updated', loadData);
  }, []);

  // Update query van URL indien aanwezig
  useEffect(() => {
    const q = searchParams.get('q');
    if (q) setSearchTerm(q);
    const m = searchParams.get('model');
    if (m) setSelectedModel(m);
    const apk = searchParams.get('apk');
    if (apk === 'true') setSelectedApk('MET_APK');
    if (apk === 'false') setSelectedApk('ZONDER_APK');
    const speciale = searchParams.get('speciale');
    if (speciale) setSelectedSpecialeEditie(speciale);
  }, [searchParams]);

  // Gefilterde auto's
  const filteredCars = useMemo(() => {
    let result = [...cars];

    // Model filter (850, S70, V70, C70)
    if (selectedModel !== 'ALL') {
      result = result.filter((c) => c.model === selectedModel);
    }

    // APK status filter (Op de weg vs niet op de weg)
    if (selectedApk === 'MET_APK') {
      result = result.filter((c) => c.apkIsGeldig);
    } else if (selectedApk === 'ZONDER_APK') {
      result = result.filter((c) => !c.apkIsGeldig);
    }

    // Speciale edities filter (T-5R, R, T5, AWD / Cross Country)
    if (selectedSpecialeEditie !== 'ALL') {
      result = result.filter((c) => c.specialeEditie === selectedSpecialeEditie);
    }

    // Motor type filter (Turbo HPT, LPT, Atmosferisch, Diesel)
    if (selectedMotorType !== 'ALL') {
      result = result.filter((c) => c.motorType === selectedMotorType);
    }

    // Transmissie filter (Handgeschakeld vs Automaat)
    if (selectedTransmissie !== 'ALL') {
      if (selectedTransmissie === 'Handgeschakeld') {
        result = result.filter((c) => c.transmissie.includes('Handgeschakeld'));
      } else if (selectedTransmissie === 'Automaat') {
        result = result.filter((c) => c.transmissie.includes('Automaat'));
      }
    }

    // Aandrijving filter (FWD vs AWD)
    if (selectedAandrijving !== 'ALL') {
      result = result.filter((c) => c.aandrijving === selectedAandrijving);
    }

    // Bouwjaar filter
    if (selectedYear !== 'ALL') {
      result = result.filter((c) => c.bouwjaar.toString() === selectedYear);
    }

    // Zoekterm filter (kenteken, model, uitvoering, motor, kleur)
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      const cleanQ = cleanKenteken(searchTerm);

      result = result.filter((c) => {
        return (
          c.cleanKenteken.toLowerCase().includes(cleanQ) ||
          c.kenteken.toLowerCase().includes(q) ||
          c.model.toLowerCase().includes(q) ||
          c.uitvoering.toLowerCase().includes(q) ||
          c.motor.toLowerCase().includes(q) ||
          c.kleur.toLowerCase().includes(q)
        );
      });
    }

    // Sortering
    result.sort((a, b) => {
      if (sortBy === 'historie') return b.historieScore - a.historieScore;
      if (sortBy === 'bouwjaar') return b.bouwjaar - a.bouwjaar;
      if (sortBy === 'fotos') return b.statistieken.aantalFotos - a.statistieken.aantalFotos;
      return 0;
    });

    return result;
  }, [
    cars,
    searchTerm,
    selectedModel,
    selectedApk,
    selectedSpecialeEditie,
    selectedMotorType,
    selectedTransmissie,
    selectedAandrijving,
    selectedYear,
    sortBy
  ]);

  // Is de zoekterm een potentieel nieuw kenteken dat nog niet in de lokale lijst zit?
  const cleanTerm = cleanKenteken(searchTerm);
  const isLikelyPlate = cleanTerm.length >= 5 && cleanTerm.length <= 8;
  const plateExistsLocally = cars.some((c) => c.cleanKenteken === cleanTerm);

  const handleRdwLookup = async () => {
    if (!cleanTerm) return;
    setIsRdwLoading(true);
    setRdwResult(null);

    try {
      const res = await fetch(`/api/rdw/${cleanTerm}`);
      const data = await res.json();

      if (res.ok && data.car) {
        VolvoStore.saveCar(data.car);
        setRdwResult({ car: data.car });
      } else {
        setRdwResult({ error: data.error || 'Geen geldige klassieke Volvo gevonden.' });
      }
    } catch {
      setRdwResult({ error: 'Kon RDW voertuigregister niet bereiken.' });
    } finally {
      setIsRdwLoading(false);
    }
  };

  // Tellers van huidige gefilterde set
  const countWithApk = filteredCars.filter((c) => c.apkIsGeldig).length;
  const countWithoutApk = filteredCars.filter((c) => !c.apkIsGeldig).length;
  const percentOnRoad = filteredCars.length > 0 ? Math.round((countWithApk / filteredCars.length) * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 flex-1 w-full">
      {/* 1. Pagina Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs uppercase font-bold tracking-wider px-2.5 py-1 rounded bg-yellow-400/10 text-yellow-400 border border-yellow-400/30">
            P80 Platform Archief
          </span>
          <span className="text-xs text-neutral-400 font-medium">
            850 • S70 • V70 • C70
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-3">
          <Search className="w-7 h-7 text-yellow-400" />
          <span>Zoeken & Overleving in het P80 Archief</span>
        </h1>
        <p className="text-sm text-neutral-400 max-w-3xl leading-relaxed">
          Filter op model, type motor (HPT, LPT, Atmosferisch), transmissie, zeldzame uitvoeringen zoals de <strong>V70 R</strong> en <strong>850 T-5R</strong>, én direct op wel/geen geldige APK om te zien hoeveel er nog daadwerkelijk op de weg zijn.
        </p>
      </div>

      {/* 2. RDW Overlevingsmonitor (Live data uit het RDW register) */}
      <div className="bg-gradient-to-br from-neutral-900 via-neutral-900 to-blue-950/40 border border-neutral-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-800/80 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-900/40 border border-blue-700/50 text-blue-300">
              <Activity className="w-5 h-5 text-blue-400 animate-pulse" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>RDW P80 Overlevingsmonitor (Nederland)</span>
                <span className="text-[10px] bg-blue-900/60 text-blue-300 border border-blue-700/40 px-2 py-0.5 rounded-full font-mono">
                  Officiële RDW Data
                </span>
              </h2>
              <p className="text-xs text-neutral-400">
                Hoeveel klassieke P80 Volvo’s zijn er nog op kenteken geregistreerd en hoeveel hebben een geldige APK?
              </p>
            </div>
          </div>

          <button
            onClick={loadRdwStats}
            disabled={isStatsLoading}
            className="text-xs text-neutral-400 hover:text-white flex items-center gap-1.5 self-start sm:self-auto bg-neutral-950 px-3 py-1.5 rounded-lg border border-neutral-800 disabled:opacity-50"
            title="Ververs RDW data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isStatsLoading ? 'animate-spin text-yellow-400' : ''}`} />
            <span>{isStatsLoading ? 'Laden...' : 'Ververs RDW'}</span>
          </button>
        </div>

        {rdwStats && (
          <div className="space-y-4">
            {/* Hoofd tellers */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-neutral-950/80 border border-neutral-800 rounded-xl p-3 text-center space-y-0.5">
                <div className="text-xl sm:text-2xl font-black text-white font-mono">
                  {rdwStats.totaalGeregistreerd.toLocaleString('nl-NL')}
                </div>
                <div className="text-[11px] text-neutral-400">Totaal geregistreerd in NL</div>
              </div>

              <div className="bg-neutral-950/80 border border-emerald-900/40 rounded-xl p-3 text-center space-y-0.5">
                <div className="text-xl sm:text-2xl font-black text-emerald-400 font-mono">
                  {rdwStats.totaalMetApk.toLocaleString('nl-NL')}
                </div>
                <div className="text-[11px] text-emerald-400/80 font-medium">Actief op de weg (APK)</div>
              </div>

              <div className="bg-neutral-950/80 border border-amber-900/40 rounded-xl p-3 text-center space-y-0.5">
                <div className="text-xl sm:text-2xl font-black text-amber-400 font-mono">
                  {rdwStats.totaalZonderApk.toLocaleString('nl-NL')}
                </div>
                <div className="text-[11px] text-amber-400/80 font-medium">Niet op de weg (Verlopen/Geschorst)</div>
              </div>

              <div className="bg-neutral-950/80 border border-blue-900/40 rounded-xl p-3 text-center space-y-0.5">
                <div className="text-xl sm:text-2xl font-black text-blue-400 font-mono">
                  {rdwStats.overlevingsPercentage}%
                </div>
                <div className="text-[11px] text-blue-300 font-medium">P80 Overlevingsgraad</div>
              </div>
            </div>

            {/* Speciale Zeldzame Uitvoeringen (V70 R, 850 T-5R, etc.) */}
            <div className="pt-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
                <span>Overleving Speciale P80 Versies in Nederland:</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {rdwStats.specialeVersies.map((versie) => (
                  <button
                    key={versie.code}
                    onClick={() => {
                      if (versie.code === 'V70 R' || versie.code === '850 R') {
                        setSelectedSpecialeEditie('R');
                      } else if (versie.code === 'T-5R') {
                        setSelectedSpecialeEditie('T-5R');
                      } else if (versie.code === 'V70 XC') {
                        setSelectedSpecialeEditie('AWD / Cross Country');
                      }
                    }}
                    className="p-2.5 rounded-xl bg-neutral-950/90 border border-neutral-800 hover:border-yellow-400/60 text-left transition-all group"
                  >
                    <div className="font-bold text-white group-hover:text-yellow-400 transition-colors truncate">
                      {versie.code}
                    </div>
                    <div className="text-[11px] text-emerald-400 font-mono mt-0.5">
                      {versie.metApk} van {versie.totaal} op de weg ({versie.percentage}%)
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Zoekbalk & Uitgebreid Filterpaneel */}
      <div className="bg-neutral-900/90 border border-neutral-800 rounded-2xl p-5 space-y-5 shadow-lg">
        {/* Zoekveld */}
        <div className="relative">
          <Search className="w-5 h-5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setRdwResult(null);
            }}
            placeholder="Zoek op kenteken (LS-NB-44, TJ-FD-82), model (850, V70), motor (T-5R, 2.5T), uitvoering (R AWD)..."
            className="w-full bg-neutral-950 border border-neutral-700 focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 text-white pl-11 pr-10 py-3 rounded-xl text-sm sm:text-base placeholder-neutral-500 transition-all font-sans"
          />
          {searchTerm && (
            <button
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

        {/* 1e Filterrij: APK-Status (Wel / Geen APK op de weg) */}
        <div className="space-y-2 pt-1 border-t border-neutral-800/80">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-neutral-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>APK & Overlevingsstatus (Op de weg):</span>
            </span>
            <span className="text-neutral-500 text-[11px]">
              Geverifieerd via RDW Open Data
            </span>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <button
              onClick={() => setSelectedApk('ALL')}
              className={`px-3 py-2 rounded-xl font-bold transition-all ${
                selectedApk === 'ALL'
                  ? 'bg-neutral-100 text-neutral-950 shadow-sm'
                  : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800'
              }`}
            >
              Alle APK statussen ({cars.length})
            </button>

            <button
              onClick={() => setSelectedApk('MET_APK')}
              className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-2 transition-all ${
                selectedApk === 'MET_APK'
                  ? 'bg-emerald-500 text-neutral-950 shadow-md shadow-emerald-500/20'
                  : 'bg-neutral-950 text-emerald-400 hover:bg-emerald-950/40 border border-emerald-900/60'
              }`}
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Op de weg (Geldige APK) ({cars.filter((c) => c.apkIsGeldig).length})</span>
            </button>

            <button
              onClick={() => setSelectedApk('ZONDER_APK')}
              className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-2 transition-all ${
                selectedApk === 'ZONDER_APK'
                  ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-500/20'
                  : 'bg-neutral-950 text-amber-400 hover:bg-amber-950/40 border border-amber-900/60'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Niet op de weg (Verlopen / Geschorst / Project) ({cars.filter((c) => !c.apkIsGeldig).length})</span>
            </button>
          </div>
        </div>

        {/* 2e Filterrij: P80 Modellen (850, S70, V70, C70) */}
        <div className="space-y-2 pt-2 border-t border-neutral-800/80">
          <div className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-yellow-400" />
            <span>P80 Model:</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setSelectedModel('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                selectedModel === 'ALL'
                  ? 'bg-yellow-400 text-neutral-950 shadow-sm'
                  : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
              }`}
            >
              Alle modellen
            </button>

            {SUPPORTED_MODELS.map((model) => {
              const count = cars.filter((c) => c.model === model).length;
              const isSelected = selectedModel === model;
              return (
                <button
                  key={model}
                  onClick={() => setSelectedModel(model)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-yellow-400 text-neutral-950 shadow-sm'
                      : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                  }`}
                >
                  Volvo {model} {count > 0 && `(${count})`}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3e Filterrij: Speciale Uitvoeringen & Liefhebbers Kenmerken */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-neutral-800/80 text-xs">
          {/* Speciale Versies */}
          <div className="space-y-1">
            <label className="text-neutral-400 font-medium flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-yellow-400" />
              <span>Speciale versie:</span>
            </label>
            <select
              value={selectedSpecialeEditie}
              onChange={(e) => setSelectedSpecialeEditie(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-yellow-400"
            >
              <option value="ALL">Alle uitvoeringen</option>
              <option value="R">R-modellen (850 R / V70 R / S70 R)</option>
              <option value="T-5R">T-5R (T-Gul)</option>
              <option value="T5">T5 (2.0 / 2.3 Turbo)</option>
              <option value="AWD / Cross Country">AWD / Cross Country</option>
              <option value="Classic">Standaard / Classic</option>
            </select>
          </div>

          {/* Type Motor */}
          <div className="space-y-1">
            <label className="text-neutral-400 font-medium flex items-center gap-1">
              <Zap className="w-3 h-3 text-blue-400" />
              <span>Type Motor:</span>
            </label>
            <select
              value={selectedMotorType}
              onChange={(e) => setSelectedMotorType(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-yellow-400"
            >
              <option value="ALL">Alle motoren</option>
              <option value="Turbo (HPT)">HPT Turbo (211 - 250 pk)</option>
              <option value="Turbo (LPT)">LPT Lagedrukturbo (193 pk)</option>
              <option value="Atmosferisch">Atmosferisch (140 - 170 pk)</option>
              <option value="Diesel (TDI)">2.5 TDI Diesel (140 pk)</option>
            </select>
          </div>

          {/* Versnellingsbak */}
          <div className="space-y-1">
            <label className="text-neutral-400 font-medium flex items-center gap-1">
              <Gauge className="w-3 h-3 text-purple-400" />
              <span>Versnellingsbak:</span>
            </label>
            <select
              value={selectedTransmissie}
              onChange={(e) => setSelectedTransmissie(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-yellow-400"
            >
              <option value="ALL">Alle transmissies</option>
              <option value="Handgeschakeld">Handgeschakeld (M56 5-bak)</option>
              <option value="Automaat">Automaat (4-/5-traps)</option>
            </select>
          </div>

          {/* Aandrijving */}
          <div className="space-y-1">
            <label className="text-neutral-400 font-medium flex items-center gap-1">
              <SlidersHorizontal className="w-3 h-3 text-emerald-400" />
              <span>Aandrijving & Sortering:</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={selectedAandrijving}
                onChange={(e) => setSelectedAandrijving(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1.5 text-white focus:outline-none focus:border-yellow-400"
              >
                <option value="ALL">FWD & AWD</option>
                <option value="FWD">FWD</option>
                <option value="AWD">AWD</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1.5 text-white focus:outline-none focus:border-yellow-400"
              >
                <option value="historie">Score</option>
                <option value="bouwjaar">Bouwjaar</option>
                <option value="fotos">Foto&apos;s</option>
              </select>
            </div>
          </div>
        </div>

        {/* Reset knop als er actieve filters zijn */}
        {(selectedModel !== 'ALL' ||
          selectedApk !== 'ALL' ||
          selectedSpecialeEditie !== 'ALL' ||
          selectedMotorType !== 'ALL' ||
          selectedTransmissie !== 'ALL' ||
          selectedAandrijving !== 'ALL' ||
          searchTerm) && (
          <div className="pt-2 flex justify-end">
            <button
              onClick={() => {
                setSelectedModel('ALL');
                setSelectedApk('ALL');
                setSelectedSpecialeEditie('ALL');
                setSelectedMotorType('ALL');
                setSelectedTransmissie('ALL');
                setSelectedAandrijving('ALL');
                setSelectedYear('ALL');
                setSearchTerm('');
              }}
              className="text-xs text-yellow-400 hover:underline flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset alle filters</span>
            </button>
          </div>
        )}
      </div>

      {/* RDW Live Lookup Banner als kenteken nog niet in de lijst staat */}
      {isLikelyPlate && !plateExistsLocally && (
        <div className="bg-gradient-to-r from-blue-950/80 to-neutral-900 border border-blue-800/80 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-900/60 rounded-lg text-blue-300">
                <Car className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>Kenteken {formatKenteken(cleanTerm)} nog niet in lokaal archief</span>
                  <span className="text-[10px] bg-blue-900 text-blue-200 px-2 py-0.5 rounded-full font-mono">
                    RDW Open Data
                  </span>
                </h3>
                <p className="text-xs text-neutral-300">
                  Gebruikers voegen geen auto&apos;s handmatig toe. We bevragen direct het officiële RDW-voertuigregister.
                </p>
              </div>
            </div>

            <button
              onClick={handleRdwLookup}
              disabled={isRdwLoading}
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2.5 rounded-xl flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              {isRdwLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>RDW bevragen...</span>
                </>
              ) : (
                <>
                  <span>Controleer bij RDW</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>

          {rdwResult?.error && (
            <div className="p-3 bg-rose-950/60 border border-rose-800 text-rose-200 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{rdwResult.error}</span>
            </div>
          )}

          {rdwResult?.car && (
            <div className="p-3 bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs rounded-xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>
                  Succesvol ingeladen vanuit RDW: <strong>Volvo {rdwResult.car.model} {rdwResult.car.uitvoering}</strong> ({rdwResult.car.bouwjaar}) — {rdwResult.car.apkStatus}
                </span>
              </div>
              <Link
                href={`/auto/${rdwResult.car.cleanKenteken}`}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs"
              >
                Open Pagina
              </Link>
            </div>
          )}
        </div>
      )}

      {/* 4. Resultaten Grid & Overlevingsstatistieken Indicator */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-400 bg-neutral-900/60 px-4 py-2.5 rounded-xl border border-neutral-800">
          <div className="flex items-center gap-3">
            <span className="font-bold text-white">{filteredCars.length} klassieke Volvo&apos;s gevonden</span>
            <span>•</span>
            <span className="text-emerald-400 font-semibold">{countWithApk} met geldige APK ({percentOnRoad}% op de weg)</span>
            {countWithoutApk > 0 && (
              <>
                <span>•</span>
                <span className="text-amber-400 font-semibold">{countWithoutApk} zonder APK (stilstaand/project)</span>
              </>
            )}
          </div>
          {searchTerm && <span>Zoekterm: &ldquo;{searchTerm}&rdquo;</span>}
        </div>

        {filteredCars.length === 0 ? (
          <div className="bg-neutral-900/40 border border-neutral-800 rounded-2xl p-12 text-center space-y-3">
            <Car className="w-12 h-12 text-neutral-600 mx-auto" />
            <h3 className="text-lg font-bold text-neutral-200">
              Geen P80 Volvo&apos;s gevonden met deze criteria
            </h3>
            <p className="text-xs text-neutral-500 max-w-md mx-auto">
              Probeer minder filters of controleer een specifiek Nederlands kenteken direct bij het RDW register hierboven.
            </p>
            <button
              onClick={() => {
                setSelectedModel('ALL');
                setSelectedApk('ALL');
                setSelectedSpecialeEditie('ALL');
                setSelectedMotorType('ALL');
                setSelectedTransmissie('ALL');
                setSelectedAandrijving('ALL');
                setSelectedYear('ALL');
                setSearchTerm('');
              }}
              className="mt-2 text-xs text-yellow-400 hover:underline font-bold"
            >
              Reset alle filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCars.map((car) => (
              <Link
                key={car.cleanKenteken}
                href={`/auto/${car.cleanKenteken}`}
                className="group bg-neutral-900/80 hover:bg-neutral-800/80 border border-neutral-800 hover:border-neutral-700 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 shadow-md hover:shadow-xl hover:-translate-y-1"
              >
                {/* Auto Afbeelding */}
                <div className="relative h-48 w-full bg-neutral-950 overflow-hidden">
                  <Image
                    src={car.heroImage}
                    alt={`${car.model} ${car.uitvoering}`}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-90 group-hover:opacity-100"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-transparent to-black/40" />

                  {/* Kenteken badge */}
                  <div className="absolute top-3 left-3">
                    <KentekenBadge kenteken={car.kenteken} size="sm" />
                  </div>

                  {/* Speciale versie badge of bouwjaar rechtsboven */}
                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    {car.specialeEditie && car.specialeEditie !== 'Classic' && (
                      <span className="bg-yellow-400 text-neutral-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-full shadow-md">
                        {car.specialeEditie}
                      </span>
                    )}
                    <span className="bg-neutral-900/90 backdrop-blur-md border border-neutral-700 text-neutral-200 text-xs font-semibold px-2 py-0.5 rounded-full">
                      {car.bouwjaar}
                    </span>
                  </div>

                  {/* APK Overlevingsstatus badge linksonder */}
                  <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                    {car.apkIsGeldig ? (
                      <span className="inline-flex items-center gap-1 bg-emerald-950/90 backdrop-blur-md border border-emerald-800 text-emerald-300 text-[11px] font-bold px-2 py-0.5 rounded-full">
                        <CheckCircle className="w-3 h-3 text-emerald-400" />
                        <span>APK Geldig (Op de weg)</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 bg-amber-950/90 backdrop-blur-md border border-amber-800 text-amber-300 text-[11px] font-bold px-2 py-0.5 rounded-full">
                        <AlertCircle className="w-3 h-3 text-amber-400" />
                        <span>Geen APK (Geschorst/Project)</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Details */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <div className="text-xs uppercase font-bold tracking-wider text-neutral-400 flex items-center justify-between">
                      <span>Volvo {car.model} • {car.generatie}</span>
                      <span className="text-[10px] text-neutral-400 font-mono">
                        {car.aandrijving} • {car.transmissie.includes('Hand') ? 'M56 Handbak' : 'Automaat'}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-white group-hover:text-yellow-400 transition-colors">
                      {car.uitvoering}
                    </h3>

                    <p className="text-xs text-neutral-300 font-mono">
                      {car.motor}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-neutral-950 text-neutral-400 border border-neutral-800">
                        {car.motorType}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-neutral-950 text-neutral-400 border border-neutral-800">
                        {car.kleur}
                      </span>
                    </div>
                  </div>

                  {/* Historie Score Bar */}
                  <div className="pt-3 border-t border-neutral-800">
                    <HistorieScoreMeter score={car.historieScore} size="sm" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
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
