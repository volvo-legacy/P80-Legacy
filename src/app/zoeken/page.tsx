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
  Zap,
  Palette,
  Database,
  Users
} from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { VolvoCar, VolvoModel, RdwP80Stats, RdwColor } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { HistorieScoreMeter } from '@/components/HistorieScoreMeter';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';
import { RDW_KLEUREN, P80_COLORS, getP80ColorsForRdw } from '@/data/p80Colors';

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
  const [selectedRdwKleur, setSelectedRdwKleur] = useState<string>(searchParams.get('kleur')?.toUpperCase() || 'ALL');
  const [selectedP80KleurCode, setSelectedP80KleurCode] = useState<string>(searchParams.get('p80code') || 'ALL');
  const [selectedScope, setSelectedScope] = useState<'ALL' | 'COMMUNITY' | 'RDW_REGISTER'>('ALL');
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

  // Update queries van URL indien aanwezig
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
    const kleur = searchParams.get('kleur') || searchParams.get('color');
    if (kleur) setSelectedRdwKleur(kleur.toUpperCase());
    const p80code = searchParams.get('p80code');
    if (p80code) setSelectedP80KleurCode(p80code);
    const scope = searchParams.get('scope');
    if (scope === 'community') setSelectedScope('COMMUNITY');
    if (scope === 'rdw') setSelectedScope('RDW_REGISTER');
  }, [searchParams]);

  // Gefilterde auto's uit het complete overlevingsregister
  const filteredCars = useMemo(() => {
    let result = [...cars];

    // Scope filter (Alles, Alleen community verrijkt, Alleen puur RDW register)
    if (selectedScope === 'COMMUNITY') {
      result = result.filter((c) => !c.isRdwRegisterOnly);
    } else if (selectedScope === 'RDW_REGISTER') {
      result = result.filter((c) => c.isRdwRegisterOnly);
    }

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

    // RDW Kleur filter (BLAUW, ROOD, ZWART, GRIJS, GROEN, WIT, GEEL, ORANJE, BRUIN, PAARS)
    if (selectedRdwKleur !== 'ALL') {
      const targetRdw = selectedRdwKleur.toUpperCase();
      result = result.filter((c) => {
        if (c.rdwKleur && c.rdwKleur.toUpperCase() === targetRdw) {
          return true;
        }
        // Fallback matching op kleur string of P80 code
        const p80ColorsForThisRdw = getP80ColorsForRdw(targetRdw);
        const matchesCode = p80ColorsForThisRdw.some(
          (p) => c.p80KleurCode === p.code || c.kleur.includes(p.code) || c.kleur.toLowerCase().includes(p.naam.toLowerCase())
        );
        return matchesCode;
      });
    }

    // Specifieke P80 Fabriekskleurcode filter (bv. 607 T-Gul, 417 Laser Blue, 435 Saffron...)
    if (selectedP80KleurCode !== 'ALL') {
      result = result.filter((c) => {
        return c.p80KleurCode === selectedP80KleurCode || c.kleur.includes(selectedP80KleurCode);
      });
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

    // Zoekterm filter (kenteken, model, uitvoering, motor, kleur, kleurcode)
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
          c.kleur.toLowerCase().includes(q) ||
          (c.rdwKleur && c.rdwKleur.toLowerCase().includes(q)) ||
          (c.p80KleurCode && c.p80KleurCode.includes(q))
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
    selectedScope,
    searchTerm,
    selectedModel,
    selectedApk,
    selectedRdwKleur,
    selectedP80KleurCode,
    selectedSpecialeEditie,
    selectedMotorType,
    selectedTransmissie,
    selectedAandrijving,
    selectedYear,
    sortBy
  ]);

  // Is de zoekterm een potentieel nieuw kenteken dat nog niet in de lijst zit?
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

  // Kleur-tellingen voor de filterchips
  const colorCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const car of cars) {
      if (car.rdwKleur) {
        map[car.rdwKleur] = (map[car.rdwKleur] || 0) + 1;
      }
    }
    return map;
  }, [cars]);

  const activeFilterCount = [
    selectedModel !== 'ALL',
    selectedApk !== 'ALL',
    selectedRdwKleur !== 'ALL',
    selectedP80KleurCode !== 'ALL',
    selectedScope !== 'ALL',
    selectedSpecialeEditie !== 'ALL',
    selectedMotorType !== 'ALL',
    selectedTransmissie !== 'ALL',
    selectedAandrijving !== 'ALL',
    selectedYear !== 'ALL',
    Boolean(searchTerm)
  ].filter(Boolean).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 flex-1 w-full">
      {/* 1. Pagina Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs uppercase font-bold tracking-wider px-2.5 py-1 rounded bg-yellow-400/10 text-yellow-400 border border-yellow-400/30">
            P80 Platform Overlevingsregister
          </span>
          <span className="text-xs text-neutral-400 font-medium">
            850 • S70 • V70 • C70 • Alle RDW Gegevens & Kleuren
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-3">
          <Search className="w-7 h-7 text-yellow-400" />
          <span>Zoeken & Overleving in het Complete P80 Archief</span>
        </h1>
        <p className="text-sm text-neutral-400 max-w-3xl leading-relaxed">
          Doorzoek het complete Nederlandse register van klassieke P80 Volvo&apos;s. Filter op officiële <strong>RDW-kleuren gekoppeld aan fabriekskleuren</strong> (zoals <em>Laser Blue 417</em>, <em>T-Gul 607</em> en <em>Saffron 435</em>), motorisering, APK-overlevingsstatus en speciale edities.
        </p>
      </div>

      {/* 2. RDW Overlevingsmonitor (Live data & Kleurendistributie) */}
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
                Overleving van alle in Nederland geregistreerde P80 Volvo&apos;s op basis van geldige APK en RDW-kentekenhistorie.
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
          <div className="space-y-5">
            {/* Hoofd tellers */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-neutral-950/80 border border-neutral-800 rounded-xl p-3 text-center space-y-0.5">
                <div className="text-xl sm:text-2xl font-black text-white font-mono">
                  {rdwStats.totaalGeregistreerd.toLocaleString('nl-NL')}
                </div>
                <div className="text-[11px] text-neutral-400">Totaal in RDW register</div>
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
                <div className="text-[11px] text-amber-400/80 font-medium">Niet op weg (Geschorst/Project)</div>
              </div>

              <div className="bg-neutral-950/80 border border-blue-900/40 rounded-xl p-3 text-center space-y-0.5">
                <div className="text-xl sm:text-2xl font-black text-blue-400 font-mono">
                  {rdwStats.overlevingsPercentage}%
                </div>
                <div className="text-[11px] text-blue-300 font-medium">P80 Overlevingsgraad</div>
              </div>
            </div>

            {/* Speciale Zeldzame Uitvoeringen (V70 R, 850 T-5R, etc.) */}
            <div className="pt-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
                <span>Overleving Speciale P80 Versies in Nederland (Klik om te filteren):</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {rdwStats.specialeVersies.map((versie) => {
                  const isSelected =
                    (versie.code === 'V70 R' && selectedSpecialeEditie === 'R') ||
                    (versie.code === '850 R' && selectedSpecialeEditie === 'R') ||
                    (versie.code === 'T-5R' && selectedSpecialeEditie === 'T-5R') ||
                    (versie.code === 'V70 XC' && selectedSpecialeEditie === 'AWD / Cross Country');

                  return (
                    <button
                      key={versie.code}
                      onClick={() => {
                        if (isSelected) {
                          setSelectedSpecialeEditie('ALL');
                        } else if (versie.code === 'V70 R' || versie.code === '850 R') {
                          setSelectedSpecialeEditie('R');
                        } else if (versie.code === 'T-5R') {
                          setSelectedSpecialeEditie('T-5R');
                        } else if (versie.code === 'V70 XC') {
                          setSelectedSpecialeEditie('AWD / Cross Country');
                        }
                      }}
                      className={`p-2.5 rounded-xl text-left transition-all group ${
                        isSelected
                          ? 'bg-yellow-400/10 border-yellow-400 text-yellow-300 shadow-md ring-1 ring-yellow-400/30'
                          : 'bg-neutral-950/90 border border-neutral-800 hover:border-yellow-400/60'
                      }`}
                    >
                      <div className="font-bold text-white group-hover:text-yellow-400 transition-colors truncate">
                        {versie.code}
                      </div>
                      <div className="text-[11px] text-emerald-400 font-mono mt-0.5">
                        {versie.metApk} van {versie.totaal} op de weg ({versie.percentage}%)
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* NIEUW: RDW Overleving & Distributie per Kleur (Interactief gekoppeld aan P80 fabriekskleuren) */}
            {rdwStats.kleuren && rdwStats.kleuren.length > 0 && (
              <div className="pt-2 border-t border-neutral-800/80">
                <div className="flex items-center justify-between mb-2.5 flex-wrap gap-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-yellow-400" />
                    <span>Overleving per RDW-Kleur & Fabriekskleur (Klik om direct te filteren):</span>
                  </div>
                  {selectedRdwKleur !== 'ALL' && (
                    <button
                      onClick={() => {
                        setSelectedRdwKleur('ALL');
                        setSelectedP80KleurCode('ALL');
                      }}
                      className="text-[11px] text-yellow-400 hover:underline flex items-center gap-1"
                    >
                      <X className="w-3 h-3" />
                      <span>Wis kleurfilter</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                  {rdwStats.kleuren.map((kStat) => {
                    const isSelected = selectedRdwKleur === kStat.rdwKleur;
                    const p80Examples = kStat.p80Kleuren.slice(0, 2).map((p) => p.code).join(', ');

                    return (
                      <button
                        key={kStat.rdwKleur}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedRdwKleur('ALL');
                          } else {
                            setSelectedRdwKleur(kStat.rdwKleur);
                            setSelectedP80KleurCode('ALL');
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all relative overflow-hidden group ${
                          isSelected
                            ? 'bg-neutral-900 border-yellow-400 ring-2 ring-yellow-400/40 shadow-lg'
                            : 'bg-neutral-950/90 border-neutral-800 hover:border-neutral-600'
                        }`}
                      >
                        {/* Bovenste rij: Kleurenbol + Naam */}
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0 shadow-sm"
                            style={{ backgroundColor: kStat.hex }}
                          />
                          <span className="text-xs font-bold text-white group-hover:text-yellow-400 transition-colors truncate">
                            {kStat.naam}
                          </span>
                        </div>

                        {/* Overlevingsstatistieken RDW */}
                        <div className="mt-1 text-[11px] font-mono text-emerald-400 font-semibold">
                          {kStat.metApk.toLocaleString('nl-NL')} met APK ({kStat.percentage}%)
                        </div>

                        <div className="text-[10px] text-neutral-400 truncate mt-0.5">
                          Totaal {kStat.totaal.toLocaleString('nl-NL')} geregistreerd
                        </div>

                        {/* Bekende Volvo P80 kleurcodes */}
                        {p80Examples && (
                          <div className="text-[9px] text-neutral-400 font-mono mt-1 pt-1 border-t border-neutral-800/80 truncate">
                            P80: {p80Examples}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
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
            placeholder="Zoek op kenteken (TJ-FD-82, LS-NB-44), kleur (Laser Blue, Saffron, 607, 417), model (850, V70), uitvoering..."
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

        {/* Tab-selector: Compleet RDW Register vs Community Verrijkt */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-neutral-800/80">
          <button
            onClick={() => setSelectedScope('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              selectedScope === 'ALL'
                ? 'bg-yellow-400 text-neutral-950 shadow-md'
                : 'bg-neutral-950 text-neutral-300 hover:text-white border border-neutral-800'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Compleet P80 Overlevingsregister ({cars.length})</span>
          </button>

          <button
            onClick={() => setSelectedScope('COMMUNITY')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              selectedScope === 'COMMUNITY'
                ? 'bg-yellow-400 text-neutral-950 shadow-md'
                : 'bg-neutral-950 text-neutral-300 hover:text-white border border-neutral-800'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-blue-400" />
            <span>Met Community Historie ({cars.filter((c) => !c.isRdwRegisterOnly).length})</span>
          </button>

          <button
            onClick={() => setSelectedScope('RDW_REGISTER')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              selectedScope === 'RDW_REGISTER'
                ? 'bg-yellow-400 text-neutral-950 shadow-md'
                : 'bg-neutral-950 text-neutral-300 hover:text-white border border-neutral-800'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Puur RDW Register • Wacht op Claim ({cars.filter((c) => c.isRdwRegisterOnly).length})</span>
          </button>
        </div>

        {/* Filterrij: RDW-KLEUREN & P80 FABRIEKSKLEUREN */}
        <div className="space-y-2.5 pt-2 border-t border-neutral-800/80">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-neutral-300 flex items-center gap-1.5">
              <Palette className="w-4 h-4 text-yellow-400" />
              <span>Zoek & Filter op Kleur (Gekoppeld aan RDW & Volvo P80 Kleurcodes):</span>
            </span>
            {selectedRdwKleur !== 'ALL' && (
              <span className="text-yellow-400 text-[11px] font-semibold">
                Actieve kleur: {RDW_KLEUREN[selectedRdwKleur as RdwColor]?.label || selectedRdwKleur}
              </span>
            )}
          </div>

          {/* Kleurchips voor directe RDW-kleurselectie */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={() => {
                setSelectedRdwKleur('ALL');
                setSelectedP80KleurCode('ALL');
              }}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                selectedRdwKleur === 'ALL'
                  ? 'bg-white text-neutral-950 shadow-sm'
                  : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800'
              }`}
            >
              Alle kleuren ({cars.length})
            </button>

            {(Object.keys(RDW_KLEUREN) as RdwColor[])
              .filter((k) => k !== 'DIVERSEN' && (colorCounts[k] || 0) > 0)
              .map((rdwKey) => {
                const def = RDW_KLEUREN[rdwKey];
                const count = colorCounts[rdwKey] || 0;
                const isSelected = selectedRdwKleur === rdwKey;

                return (
                  <button
                    key={rdwKey}
                    onClick={() => {
                      if (isSelected) {
                        setSelectedRdwKleur('ALL');
                      } else {
                        setSelectedRdwKleur(rdwKey);
                        setSelectedP80KleurCode('ALL');
                      }
                    }}
                    className={`px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-2 transition-all border ${
                      isSelected
                        ? 'bg-neutral-800 text-white border-yellow-400 ring-1 ring-yellow-400'
                        : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-neutral-600'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                      style={{ backgroundColor: def.dotColor }}
                    />
                    <span>{def.label}</span>
                    <span className="text-[10px] text-neutral-400 font-mono">({count})</span>
                  </button>
                );
              })}
          </div>

          {/* Subfilter: Specifieke Volvo P80 Fabriekskleurnaam of Code */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1 text-xs">
            <label className="text-neutral-400 shrink-0 font-medium">
              Of kies specifieke P80 lakcode:
            </label>
            <select
              value={selectedP80KleurCode}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedP80KleurCode(val);
                if (val !== 'ALL') {
                  const p80 = P80_COLORS.find((p) => p.code === val);
                  if (p80) setSelectedRdwKleur(p80.rdwKleur);
                }
              }}
              className="bg-neutral-950 border border-neutral-700 text-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-yellow-400 max-w-md text-xs"
            >
              <option value="ALL">Alle specifieke Volvo fabriekskleuren</option>
              {P80_COLORS.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.code} — {p.naam} (RDW {p.rdwKleur}) {p.populairOp ? `• ${p.populairOp}` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Filterrij: APK-Status (Wel / Geen APK op de weg) */}
        <div className="space-y-2 pt-2 border-t border-neutral-800/80">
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

        {/* Filterrij: P80 Modellen (850, S70, V70, C70) */}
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

        {/* Filterrij: Speciale Uitvoeringen & Technische Eigenschappen */}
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

          {/* Aandrijving & Sortering */}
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
        {activeFilterCount > 0 && (
          <div className="pt-2 flex items-center justify-between border-t border-neutral-800/80">
            <span className="text-xs text-neutral-400">
              {activeFilterCount} {activeFilterCount === 1 ? 'actief filter' : 'actieve filters'}
            </span>
            <button
              onClick={() => {
                setSelectedModel('ALL');
                setSelectedApk('ALL');
                setSelectedRdwKleur('ALL');
                setSelectedP80KleurCode('ALL');
                setSelectedScope('ALL');
                setSelectedSpecialeEditie('ALL');
                setSelectedMotorType('ALL');
                setSelectedTransmissie('ALL');
                setSelectedAandrijving('ALL');
                setSelectedYear('ALL');
                setSearchTerm('');
              }}
              className="text-xs text-yellow-400 hover:underline flex items-center gap-1 font-semibold"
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
                  <span>Kenteken {formatKenteken(cleanTerm)} nog niet geladen in lokaal archief</span>
                  <span className="text-[10px] bg-blue-900 text-blue-200 px-2 py-0.5 rounded-full font-mono">
                    RDW Open Data
                  </span>
                </h3>
                <p className="text-xs text-neutral-300">
                  We bevragen direct het officiële RDW-voertuigregister om de specificaties en kleur van deze auto in te laden.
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
                  Succesvol ingeladen vanuit RDW: <strong>Volvo {rdwResult.car.model} {rdwResult.car.uitvoering}</strong> ({rdwResult.car.bouwjaar}) — Kleur: {rdwResult.car.kleur} — {rdwResult.car.apkStatus}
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
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-bold text-white">{filteredCars.length} klassieke P80 Volvo&apos;s gevonden</span>
            <span>•</span>
            <span className="text-emerald-400 font-semibold">{countWithApk} met geldige APK ({percentOnRoad}% op de weg)</span>
            {countWithoutApk > 0 && (
              <>
                <span>•</span>
                <span className="text-amber-400 font-semibold">{countWithoutApk} zonder APK (stilstaand/project)</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            {selectedRdwKleur !== 'ALL' && (
              <span className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-200 font-medium">
                Kleur: {selectedRdwKleur}
              </span>
            )}
            {searchTerm && <span>Zoekterm: &ldquo;{searchTerm}&rdquo;</span>}
          </div>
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
                setSelectedRdwKleur('ALL');
                setSelectedP80KleurCode('ALL');
                setSelectedScope('ALL');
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
                    {car.isRdwRegisterOnly && (
                      <span className="bg-blue-900/90 text-blue-200 border border-blue-700/60 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shadow-md backdrop-blur-sm">
                        RDW Register
                      </span>
                    )}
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
                  <div className="space-y-2">
                    <div className="text-xs uppercase font-bold tracking-wider text-neutral-400 flex items-center justify-between">
                      <span>Volvo {car.model} • {car.generatie}</span>
                      <span className="text-[10px] text-neutral-400 font-mono">
                        {car.aandrijving} • {car.transmissie.includes('Hand') ? 'Handbak' : 'Automaat'}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-white group-hover:text-yellow-400 transition-colors">
                      {car.uitvoering}
                    </h3>

                    <p className="text-xs text-neutral-300 font-mono">
                      {car.motor}
                    </p>

                    {/* Kleurenindicator met kleurenpunt & RDW/Fabriekskleurnaam */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-neutral-950 text-neutral-200 border border-neutral-800 font-medium">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
                          style={{ backgroundColor: car.kleurcode || '#94a3b8' }}
                        />
                        <span>{car.kleur}</span>
                      </span>

                      {car.rdwKleur && (
                        <span className="px-2 py-1 rounded bg-neutral-950 text-neutral-400 border border-neutral-800 font-mono text-[10px]">
                          RDW: {car.rdwKleur}
                        </span>
                      )}

                      <span className="px-2 py-1 rounded bg-neutral-950 text-neutral-400 border border-neutral-800">
                        {car.motorType}
                      </span>
                    </div>
                  </div>

                  {/* Historie Score Bar of Claim CTA voor puur RDW-auto's */}
                  <div className="pt-3 border-t border-neutral-800">
                    {car.isRdwRegisterOnly ? (
                      <div className="flex items-center justify-between text-xs text-neutral-400">
                        <span className="text-blue-400 font-medium flex items-center gap-1">
                          <Database className="w-3.5 h-3.5" />
                          <span>RDW Register • Wacht op claim</span>
                        </span>
                        <span className="text-yellow-400 group-hover:translate-x-0.5 transition-transform font-semibold flex items-center gap-1">
                          <span>Bekijk details</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    ) : (
                      <HistorieScoreMeter score={car.historieScore} size="sm" />
                    )}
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
