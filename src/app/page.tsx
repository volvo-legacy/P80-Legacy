'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Search, ArrowRight, CheckCircle, AlertCircle } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { VolvoCar, TimelineEvent, RdwP80Stats } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { HistorieScoreMeter } from '@/components/HistorieScoreMeter';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';
import { CURATED_P80_HERO_PHOTOS, P80HeroPhoto } from '@/data/p80HeroPhotos';

const TIMELINE_TYPE_LABEL: Record<TimelineEvent['type'], string> = {
  levering: 'Levering',
  eigenaar: 'Eigenaar',
  onderhoud: 'Onderhoud',
  modificatie: 'Modificatie',
  schade: 'Schade',
  verhaal: 'Verhaal',
  foto: 'Foto'
};

export default function HomePage() {
  const router = useRouter();
  const [cars, setCars] = useState<VolvoCar[]>([]);
  const [followedCars, setFollowedCars] = useState<VolvoCar[]>([]);
  const [recentTimeline, setRecentTimeline] = useState<TimelineEvent[]>([]);
  const [photosMap, setPhotosMap] = useState<Record<string, { count: number; coverUrl: string }>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchingRdw, setIsSearchingRdw] = useState(false);
  const [rdwMessage, setRdwMessage] = useState<{ text: string; type: 'info' | 'error' | 'success' } | null>(null);
  const [rdwStats, setRdwStats] = useState<RdwP80Stats | null>(null);
  const [heroPhotos, setHeroPhotos] = useState<P80HeroPhoto[]>(CURATED_P80_HERO_PHOTOS);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);

  useEffect(() => {
    // Kies direct een willekeurige startfoto op de client en ververs met willekeurige P80 internetfoto's
    setActivePhotoIndex(Math.floor(Math.random() * CURATED_P80_HERO_PHOTOS.length));

    fetch(`/api/p80-photos?seed=${Date.now()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { photos?: P80HeroPhoto[] } | null) => {
        if (data?.photos && data.photos.length > 0) {
          setHeroPhotos(data.photos);
          setActivePhotoIndex(0);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (heroPhotos.length <= 1) return;
    const interval = setInterval(() => {
      setActivePhotoIndex((prev) => (prev + 1) % heroPhotos.length);
    }, 9000);
    return () => clearInterval(interval);
  }, [heroPhotos.length]);

  useEffect(() => {
    fetch('/api/rdw/p80-stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setRdwStats(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const load = () => {
      const allCars = VolvoStore.getCars();
      setCars(allCars);
      setPhotosMap(VolvoStore.getAllPhotosMap());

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
      {/* Hero */}
      <section className="relative overflow-hidden bg-neutral-950 min-h-[560px] sm:min-h-[640px] flex items-end border-b border-neutral-800">
        <div className="absolute inset-0 z-0">
          {heroPhotos.map((photo, idx) => {
            const isActive = idx === activePhotoIndex;
            const isNext = idx === (activePhotoIndex + 1) % heroPhotos.length;
            if (!isActive && !isNext) return null;

            return (
              <Image
                key={photo.url}
                src={photo.url}
                alt={photo.label}
                fill
                unoptimized
                priority={idx === 0}
                sizes="100vw"
                onError={() => {
                  if (isActive && heroPhotos.length > 1) {
                    setActivePhotoIndex((prev) => (prev + 1) % heroPhotos.length);
                  }
                }}
                className={`object-cover object-center transition-opacity duration-1000 ease-in-out ${
                  isActive ? 'opacity-100' : 'opacity-0'
                }`}
              />
            );
          })}
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/40 to-neutral-950/10" />
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 pt-32">
          <div className="max-w-3xl space-y-5">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-light tracking-tight text-white leading-[1.08]">
              Het digitale levensverhaal van iedere klassieke Volvo.
            </h1>

            <p className="text-base sm:text-lg text-neutral-200 max-w-xl font-light leading-relaxed">
              Iedere auto krijgt een eigen pagina. Iedere eigenaar kan een hoofdstuk toevoegen. De auto blijft bestaan, ook wanneer eigenaren veranderen.
            </p>

            <form onSubmit={handleSearchSubmit} className="pt-3 max-w-xl">
              <div className="flex items-stretch bg-neutral-950/80 backdrop-blur-sm border border-neutral-500 hover:border-neutral-300 focus-within:border-white transition-colors rounded-sm">
                <Search className="w-5 h-5 text-neutral-400 ml-4 self-center shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (rdwMessage) setRdwMessage(null);
                  }}
                  placeholder="Kenteken of model (850, V70, S70, C70)"
                  className="w-full bg-transparent border-none text-white placeholder-neutral-400 text-base px-3 py-3.5 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSearchingRdw || !searchQuery.trim()}
                  className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-6 text-sm transition-colors disabled:opacity-40 shrink-0"
                >
                  {isSearchingRdw ? 'Zoeken...' : 'Zoeken'}
                </button>
              </div>

              {rdwMessage && (
                <div
                  className={`mt-3 p-3 rounded-sm text-xs flex items-center gap-2 border text-left ${
                    rdwMessage.type === 'error'
                      ? 'bg-rose-950/80 border-rose-800 text-rose-200'
                      : rdwMessage.type === 'success'
                      ? 'bg-emerald-950/80 border-emerald-800 text-emerald-200'
                      : 'bg-neutral-900/90 border-neutral-700 text-neutral-200'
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
            </form>

            <div className="pt-1">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 text-sm text-white border-b border-white/60 hover:border-white pb-0.5 transition-colors"
              >
                <span>Naar het P80 Overlevingsregister</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Hoofdsecties Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16 flex-1 w-full">
        {/* 0. P80 Overlevingsregister */}
        <section className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">RDW Open Data</div>
              <h2 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
                Nederlands P80 Overlevingsregister
              </h2>
              <p className="text-sm text-neutral-400 max-w-2xl leading-relaxed">
                Alle geregistreerde P80 Volvo&apos;s in Nederland, doorzoekbaar op model, bouwjaar, carrosserie, kleur, motor en APK-status. Heeft een gebruiker foto&apos;s toegevoegd, dan open je die direct vanuit de lijst.
              </p>
            </div>

            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-6 py-3 rounded-sm text-sm transition-colors shrink-0"
            >
              <span>Register openen</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-neutral-800">
            {(rdwStats?.modellen || [
              { model: '850', totaal: 2940, metApk: 1852, zonderApk: 1088, percentage: 63 },
              { model: 'S70', totaal: 1052, metApk: 708, zonderApk: 344, percentage: 67 },
              { model: 'V70', totaal: 4618, metApk: 3140, zonderApk: 1478, percentage: 68 },
              { model: 'C70', totaal: 1938, metApk: 1190, zonderApk: 748, percentage: 61 },
            ]).map((m) => (
              <Link
                key={m.model}
                href={`/register?model=${m.model}`}
                className="group border-r border-b border-neutral-800 hover:bg-neutral-900 p-5 sm:p-6 flex flex-col gap-6 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm text-neutral-400 group-hover:text-white transition-colors">
                    Volvo {m.model}
                  </span>
                  <ArrowRight className="w-4 h-4 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                </div>
                <div>
                  <div className="text-3xl sm:text-4xl font-light tracking-tight text-white tabular-nums">
                    {m.totaal.toLocaleString('nl-NL')}
                  </div>
                  <div className="text-xs text-neutral-500 mt-1">
                    {m.metApk.toLocaleString('nl-NL')} met geldige APK ({m.percentage}%)
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 1. Recent bijgewerkte Volvo's */}
        <section className="space-y-8">
          <div className="flex items-end justify-between gap-4 border-b border-neutral-800 pb-4">
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">Archief</div>
              <h2 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
                Recent bijgewerkte Volvo&apos;s
              </h2>
            </div>
            <Link
              href="/zoeken"
              className="inline-flex items-center gap-1.5 text-sm text-neutral-300 hover:text-white transition-colors shrink-0"
            >
              <span>Alle bekijken</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
            {cars.filter((c) => !c.isRdwRegisterOnly).slice(0, 3).map((car) => {
              const photo = photosMap[car.cleanKenteken];
              return (
                <Link
                  key={car.cleanKenteken}
                  href={`/auto/${car.cleanKenteken}`}
                  className="group block"
                >
                  <div className="relative aspect-[16/10] w-full bg-neutral-900 overflow-hidden">
                    {photo ? (
                      <Image
                        src={photo.coverUrl}
                        alt={`Volvo ${car.model} ${car.uitvoering}`}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-xs text-neutral-600">
                        Nog geen foto
                      </div>
                    )}
                  </div>

                  <div className="pt-4 space-y-4">
                    <div>
                      <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                        {car.model} · {car.bouwjaar}
                      </div>
                      <h3 className="mt-1 text-lg text-white underline-offset-4 decoration-neutral-600 group-hover:underline">
                        {car.uitvoering}
                      </h3>
                      <p className="mt-1 text-sm text-neutral-400 line-clamp-1">
                        {car.motor} · {car.kleur}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-xs text-neutral-500">
                      <KentekenBadge kenteken={car.kenteken} size="sm" />
                      <span>Bijgewerkt {car.laatstBijgewerkt.toLowerCase()}</span>
                    </div>

                    <HistorieScoreMeter score={car.historieScore} size="sm" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 2. Volvo's die de gebruiker volgt */}
        <section className="space-y-2">
          <div className="flex items-end justify-between gap-4 border-b border-neutral-800 pb-4">
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">Volglijst</div>
              <h2 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
                Volvo&apos;s die jij volgt
              </h2>
            </div>
            <span className="text-sm text-neutral-500 shrink-0">
              {followedCars.length} {followedCars.length === 1 ? 'auto' : "auto's"}
            </span>
          </div>

          {followedCars.length === 0 ? (
            <p className="py-6 text-sm text-neutral-500 max-w-xl leading-relaxed">
              Je volgt nog geen Volvo&apos;s. Open een Volvo-pagina en kies &ldquo;Volgen&rdquo; om nieuwe eigenaren, foto&apos;s en onderhoud te volgen.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-800">
              {followedCars.map((car) => (
                <li key={car.cleanKenteken}>
                  <Link
                    href={`/auto/${car.cleanKenteken}`}
                    className="group grid grid-cols-3 md:grid-cols-12 gap-x-4 gap-y-2 py-4 items-center hover:bg-neutral-900/50 transition-colors"
                  >
                    <span className="col-span-3 md:col-span-2">
                      <KentekenBadge kenteken={car.kenteken} size="sm" />
                    </span>
                    <span className="col-span-3 md:col-span-5 text-sm text-white underline-offset-4 decoration-neutral-600 group-hover:underline">
                      Volvo {car.model} {car.uitvoering}
                    </span>
                    <span className="md:col-span-2 text-sm text-neutral-400">{car.bouwjaar}</span>
                    <span className="md:col-span-2 text-sm text-neutral-400">
                      {car.statistieken.aantalFotos} foto&apos;s
                    </span>
                    <span className="md:col-span-1 text-sm text-neutral-200 tabular-nums md:text-right">
                      {car.historieScore}%
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 3. Nieuwe bijdragen uit het archief */}
        <section className="space-y-2">
          <div className="border-b border-neutral-800 pb-4 space-y-1">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">Activiteit</div>
            <h2 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
              Nieuwe bijdragen uit het archief
            </h2>
          </div>

          <ul className="divide-y divide-neutral-800">
            {recentTimeline.map((item) => {
              const car = cars.find((c) => c.kenteken === item.carKenteken);
              return (
                <li key={item.id} className="grid grid-cols-1 md:grid-cols-12 gap-x-6 gap-y-2 py-5">
                  <div className="md:col-span-2 text-xs text-neutral-500">
                    <div>{item.datum}</div>
                    <div className="mt-1 uppercase tracking-[0.14em]">{TIMELINE_TYPE_LABEL[item.type]}</div>
                  </div>

                  <div className="md:col-span-10 space-y-1.5">
                    <h3 className="text-base text-white">{item.titel}</h3>
                    <p className="text-sm text-neutral-400 leading-relaxed line-clamp-2 max-w-3xl">
                      {item.omschrijving}
                    </p>
                    <div className="text-xs text-neutral-500">
                      Door {item.auteur} ·{' '}
                      <Link
                        href={`/auto/${cleanKenteken(item.carKenteken)}`}
                        className="text-neutral-300 hover:text-white underline underline-offset-4 decoration-neutral-700"
                      >
                        {item.carKenteken}
                        {car ? ` · Volvo ${car.model} ${car.uitvoering}` : ''}
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* 4. Filosofie */}
        <section className="border-t border-neutral-800 pt-12 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-3">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">De kern van P80 Legacy</div>
            <h3 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
              Geen sociaal netwerk. Een digitaal archief.
            </h3>
          </div>

          <div className="space-y-5">
            <p className="text-sm text-neutral-400 leading-relaxed">
              Alles is gekoppeld aan een Volvo. Niet aan een gebruiker, forum, club of marktplaats. Iedere eigenaar voegt een hoofdstuk toe en de auto blijft bewaard voor de volgende generatie.
            </p>
            <ul className="text-sm text-neutral-300 divide-y divide-neutral-800 border-y border-neutral-800">
              <li className="py-3">Officiële RDW koppeling</li>
              <li className="py-3">Eigendomsverificatie (niveau 1 t/m 3)</li>
              <li className="py-3">Geen likes, geen algoritmes</li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
