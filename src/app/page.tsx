'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Search,
  Clock,
  Bookmark,
  Camera,
  Wrench,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Car,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { VolvoCar, TimelineEvent } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { HistorieScoreMeter } from '@/components/HistorieScoreMeter';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';

export default function HomePage() {
  const router = useRouter();
  const [cars, setCars] = useState<VolvoCar[]>([]);
  const [followedCars, setFollowedCars] = useState<VolvoCar[]>([]);
  const [recentTimeline, setRecentTimeline] = useState<TimelineEvent[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchingRdw, setIsSearchingRdw] = useState(false);
  const [rdwMessage, setRdwMessage] = useState<{ text: string; type: 'info' | 'error' | 'success' } | null>(null);

  useEffect(() => {
    const load = () => {
      const allCars = VolvoStore.getCars();
      setCars(allCars);

      const profile = VolvoStore.getUserProfile();
      const followed = allCars.filter((c) =>
        profile.gevolgdeKentekens.some((k) => cleanKenteken(k) === c.cleanKenteken)
      );
      setFollowedCars(followed);

      // Verzamel recente tijdlijn items
      const events: TimelineEvent[] = [];
      allCars.forEach((c) => {
        const tl = VolvoStore.getTimeline(c.kenteken);
        if (tl.length > 0) {
          events.push(...tl.slice(0, 2));
        }
      });
      events.sort((a, b) => b.jaar - a.jaar);
      setRecentTimeline(events.slice(0, 6));
    };

    load();
    window.addEventListener('p80legacy_storage_updated', load);
    return () => window.removeEventListener('p80legacy_storage_updated', load);
  }, []);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchQuery.trim();
    if (!query) return;

    const clean = cleanKenteken(query);

    // Als het lijkt op een kenteken (5-8 tekens)
    if (clean.length >= 5 && clean.length <= 8) {
      const existing = cars.find((c) => c.cleanKenteken === clean);
      if (existing) {
        router.push(`/auto/${clean}`);
        return;
      }

      // Probeer via RDW live API
      setIsSearchingRdw(true);
      setRdwMessage({ text: `RDW voertuigregister bevragen voor ${formatKenteken(clean)}...`, type: 'info' });

      try {
        const res = await fetch(`/api/rdw/${clean}`);
        const data = await res.json();

        if (res.ok && data.car) {
          VolvoStore.saveCar(data.car);
          setRdwMessage({ text: `Gevonden in RDW! Volvo ${data.car.model} wordt geopend...`, type: 'success' });
          setTimeout(() => {
            router.push(`/auto/${clean}`);
          }, 800);
          return;
        } else {
          setRdwMessage({ text: data.error || 'Geen geldige klassieke Volvo gevonden.', type: 'error' });
          setIsSearchingRdw(false);
        }
      } catch {
        setRdwMessage({ text: 'Kon RDW niet bereiken. Probeer de zoekpagina.', type: 'error' });
        setIsSearchingRdw(false);
      }
      return;
    }

    // Anders reguliere zoektocht naar model / kleur / tekst
    router.push(`/zoeken?q=${encodeURIComponent(query)}`);
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-neutral-900 via-neutral-950 to-neutral-950 border-b border-neutral-800/80 py-16 sm:py-24">
        {/* Subtiel Zweeds Blauw gloedeffect */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-blue-900/15 blur-3xl pointer-events-none -z-10" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-neutral-900/90 border border-neutral-700 text-xs font-medium text-neutral-300 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>Digitaal archief voor klassieke Nederlandse Volvo&apos;s</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-tight">
            Het digitale levensverhaal van <span className="text-yellow-400">iedere</span> klassieke Volvo.
          </h1>

          <p className="text-base sm:text-lg text-neutral-400 max-w-2xl mx-auto font-light leading-relaxed">
            Iedere auto krijgt een eigen pagina. Iedere eigenaar kan een hoofdstuk toevoegen. De auto blijft bestaan, ook wanneer eigenaren veranderen.
          </p>

          {/* Zoekbalk Hero */}
          <div className="max-w-2xl mx-auto pt-2">
            <form onSubmit={handleSearchSubmit} className="relative">
              <div className="flex items-center bg-neutral-900/90 border-2 border-neutral-700 hover:border-neutral-500 focus-within:border-yellow-400 focus-within:ring-2 focus-within:ring-yellow-400/20 rounded-2xl p-2 shadow-xl shadow-black/50 transition-all">
                <Search className="w-6 h-6 text-neutral-400 ml-3 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (rdwMessage) setRdwMessage(null);
                  }}
                  placeholder="Zoek op kenteken (bijv. LS-NB-44) of model (850, V70, S70, C70)..."
                  className="w-full bg-transparent border-none text-white placeholder-neutral-500 text-base sm:text-lg px-3 py-2 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSearchingRdw || !searchQuery.trim()}
                  className="bg-yellow-400 hover:bg-yellow-300 text-neutral-950 font-bold px-5 py-3 rounded-xl flex items-center gap-2 text-sm transition-all disabled:opacity-50 shrink-0"
                >
                  {isSearchingRdw ? (
                    <span>Zoeken...</span>
                  ) : (
                    <>
                      <span>Zoeken</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* RDW status bericht */}
            {rdwMessage && (
              <div
                className={`mt-3 p-3 rounded-xl text-xs flex items-center gap-2 border text-left ${
                  rdwMessage.type === 'error'
                    ? 'bg-rose-950/60 border-rose-800 text-rose-200'
                    : rdwMessage.type === 'success'
                    ? 'bg-emerald-950/60 border-emerald-800 text-emerald-200'
                    : 'bg-blue-950/60 border-blue-800 text-blue-200'
                }`}
              >
                {rdwMessage.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                ) : (
                  <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
                )}
                <span>{rdwMessage.text}</span>
              </div>
            )}

            {/* Snelle suggesties */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4 text-xs text-neutral-400">
              <span className="text-neutral-500">Klassiekers in archief:</span>
              <button
                type="button"
                onClick={() => router.push('/auto/LSNB44')}
                className="hover:text-yellow-400 bg-neutral-900 border border-neutral-800 px-2 py-1 rounded font-mono"
              >
                LS-NB-44 (850 T-5R)
              </button>
              <button
                type="button"
                onClick={() => router.push('/auto/TJFD82')}
                className="hover:text-yellow-400 bg-neutral-900 border border-neutral-800 px-2 py-1 rounded font-mono"
              >
                TJ-FD-82 (V70 R)
              </button>
              <button
                type="button"
                onClick={() => router.push('/auto/RPTV19')}
                className="hover:text-yellow-400 bg-neutral-900 border border-neutral-800 px-2 py-1 rounded font-mono"
              >
                RP-TV-19 (S70 2.5T)
              </button>
              <button
                type="button"
                onClick={() => router.push('/auto/ZBGR55')}
                className="hover:text-yellow-400 bg-neutral-900 border border-neutral-800 px-2 py-1 rounded font-mono"
              >
                ZB-GR-55 (C70)
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Hoofdsecties Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16 flex-1 w-full">
        {/* 1. Recent Bijgewerkte Volvo's */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Clock className="w-5 h-5 text-yellow-400" />
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Recent bijgewerkte Volvo’s
              </h2>
            </div>
            <Link
              href="/zoeken"
              className="text-xs sm:text-sm font-medium text-neutral-400 hover:text-white flex items-center gap-1 transition-colors"
            >
              <span>Alle bekijken</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {cars.slice(0, 3).map((car) => (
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

                  {/* Kenteken linksboven */}
                  <div className="absolute top-3 left-3">
                    <KentekenBadge kenteken={car.kenteken} size="sm" />
                  </div>

                  {/* Bouwjaar badge rechtsboven */}
                  <div className="absolute top-3 right-3 bg-neutral-900/90 backdrop-blur-md border border-neutral-700 text-neutral-200 text-xs font-semibold px-2 py-0.5 rounded-full">
                    {car.bouwjaar}
                  </div>

                  {/* Update indicator */}
                  <div className="absolute bottom-3 left-3 flex items-center gap-1.5 text-xs text-neutral-300 font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span>Bijgewerkt: {car.laatstBijgewerkt}</span>
                  </div>
                </div>

                {/* Info Card */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="text-xs uppercase font-bold tracking-wider text-neutral-400 mb-1">
                      Volvo {car.model} • {car.generatie}
                    </div>
                    <h3 className="text-lg font-bold text-white group-hover:text-yellow-400 transition-colors">
                      {car.uitvoering}
                    </h3>
                    <p className="text-xs text-neutral-400 mt-1 line-clamp-1">
                      {car.motor} • {car.kleur}
                    </p>
                  </div>

                  {/* Historie score */}
                  <div className="pt-3 border-t border-neutral-800">
                    <HistorieScoreMeter score={car.historieScore} size="sm" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 2. Volvo's die de gebruiker volgt */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Bookmark className="w-5 h-5 text-blue-400" />
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Volvo’s die jij volgt
              </h2>
            </div>
            <span className="text-xs text-neutral-400">
              {followedCars.length} auto&apos;s op jouw volglijst
            </span>
          </div>

          {followedCars.length === 0 ? (
            <div className="bg-neutral-900/40 border border-neutral-800 rounded-2xl p-8 text-center space-y-3">
              <Car className="w-10 h-10 text-neutral-600 mx-auto" />
              <h3 className="text-base font-semibold text-neutral-300">
                Je volgt nog geen Volvo&apos;s
              </h3>
              <p className="text-xs text-neutral-500 max-w-md mx-auto">
                Open een willekeurige Volvo-pagina en klik op &ldquo;Volgen&rdquo; om op de hoogte te blijven van nieuwe eigenaren, foto&apos;s en onderhoud.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {followedCars.map((car) => (
                <Link
                  key={car.cleanKenteken}
                  href={`/auto/${car.cleanKenteken}`}
                  className="bg-neutral-900/60 hover:bg-neutral-800/80 border border-neutral-800 rounded-xl p-4 flex items-center justify-between gap-4 transition-all group"
                >
                  <div className="space-y-1">
                    <KentekenBadge kenteken={car.kenteken} size="sm" />
                    <div className="text-sm font-bold text-white group-hover:text-yellow-400 transition-colors">
                      Volvo {car.model} {car.uitvoering}
                    </div>
                    <div className="text-xs text-neutral-400">
                      Bouwjaar {car.bouwjaar} • {car.statistieken.aantalFotos} foto&apos;s
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-800/80 px-2 py-1 rounded-md">
                      {car.historieScore}%
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* 3. Nieuwe bijdragen & Recente Gebeurtenissen */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-emerald-400" />
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Nieuwe bijdragen uit het archief
              </h2>
            </div>
            <span className="text-xs text-neutral-400">
              Geverifieerde toevoegingen
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentTimeline.map((item) => {
              const car = cars.find((c) => c.kenteken === item.carKenteken);
              const getIcon = () => {
                switch (item.type) {
                  case 'foto':
                    return <Camera className="w-4 h-4 text-sky-400" />;
                  case 'onderhoud':
                    return <Wrench className="w-4 h-4 text-emerald-400" />;
                  case 'verhaal':
                    return <BookOpen className="w-4 h-4 text-amber-400" />;
                  default:
                    return <ShieldCheck className="w-4 h-4 text-blue-400" />;
                }
              };

              return (
                <div
                  key={item.id}
                  className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-4 flex gap-3.5 hover:border-neutral-700 transition-colors"
                >
                  <div className="p-2.5 rounded-lg bg-neutral-800 border border-neutral-700 h-fit shrink-0">
                    {getIcon()}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/auto/${cleanKenteken(item.carKenteken)}`}
                        className="text-xs font-bold text-yellow-400 hover:underline flex items-center gap-1.5"
                      >
                        <span>{item.carKenteken}</span>
                        {car && <span className="text-neutral-400 font-normal">({car.model} {car.uitvoering})</span>}
                      </Link>
                      <span className="text-[11px] text-neutral-500">{item.datum}</span>
                    </div>

                    <h4 className="text-sm font-semibold text-white truncate">
                      {item.titel}
                    </h4>

                    <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed">
                      {item.omschrijving}
                    </p>

                    <div className="pt-1 text-[11px] text-neutral-500 flex items-center gap-2">
                      <span>Door: {item.auteur}</span>
                      {item.badge && (
                        <>
                          <span>•</span>
                          <span className="text-neutral-400">{item.badge}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Filosofie Callout */}
        <section className="bg-gradient-to-r from-neutral-900 to-neutral-950 border border-neutral-800 rounded-2xl p-8 sm:p-10 space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-bold text-yellow-400">
            <Car className="w-4 h-4" />
            <span>De Kern van P80 Legacy</span>
          </div>

          <h3 className="text-xl sm:text-2xl font-bold text-white max-w-xl">
            P80 Legacy bouwt geen sociaal netwerk. Het bouwt een digitaal archief.
          </h3>

          <p className="text-sm text-neutral-400 max-w-2xl leading-relaxed">
            Alles is gekoppeld aan een Volvo. Niet aan een gebruiker, forum, club of marktplaats. Iedere eigenaar voegt een hoofdstuk toe en de auto blijft bewaard voor de volgende generatie.
          </p>

          <div className="pt-2 flex flex-wrap gap-4 text-xs">
            <div className="bg-neutral-950 border border-neutral-800 px-3 py-2 rounded-lg text-neutral-300">
              ✓ Officiële RDW koppeling
            </div>
            <div className="bg-neutral-950 border border-neutral-800 px-3 py-2 rounded-lg text-neutral-300">
              ✓ Eigendomsverificatie (Niveau 1 t/m 3)
            </div>
            <div className="bg-neutral-950 border border-neutral-800 px-3 py-2 rounded-lg text-neutral-300">
              ✓ Geen likes, geen algoritmes
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
