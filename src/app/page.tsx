'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Search, ArrowRight } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { VolvoCar, TimelineEvent, RdwP80Stats, SloopMelding } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';
import {
  formatPublicAuthorName,
  formatPublicTimelineDescription,
  formatPublicTimelineTitle,
} from '@/utils/privacy';
import { applyScrappedDeductionsToStats } from '@/utils/rdwRegister';
import { CURATED_P80_HERO_PHOTOS, P80HeroPhoto } from '@/data/p80HeroPhotos';
import { useLanguage } from '@/i18n/LanguageContext';

export default function HomePage() {
  const router = useRouter();
  const { lang, tr } = useLanguage();
  const [cars, setCars] = useState<VolvoCar[]>([]);
  const [photosMap, setPhotosMap] = useState<Record<string, { count: number; coverUrl: string }>>(
    {}
  );
  const [recentTimeline, setRecentTimeline] = useState<TimelineEvent[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [isSearchingRdw, setIsSearchingRdw] = useState(false);
  const [rdwMessage, setRdwMessage] = useState<{
    text: string;
    type: 'info' | 'error' | 'success';
  } | null>(null);
  const [rdwStats, setRdwStats] = useState<RdwP80Stats | null>(null);
  const [scrappedList, setScrappedList] = useState<SloopMelding[]>([]);
  const [heroPhotos, setHeroPhotos] = useState<P80HeroPhoto[]>(CURATED_P80_HERO_PHOTOS);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);

  const timelineTypeLabel: Record<TimelineEvent['type'], string> = {
    levering: tr('Levering', 'Delivery'),
    eigenaar: tr('Eigenaar', 'Owner'),
    onderhoud: tr('Onderhoud', 'Maintenance'),
    modificatie: tr('Modificatie', 'Modification'),
    schade: tr('Schade', 'Damage'),
    verhaal: tr('Verhaal', 'Story'),
    foto: tr('Foto', 'Photo'),
    project: tr('Projectauto', 'Project car'),
    sloop: tr('Gesloopt', 'Scrapped'),
  };

  const numLocale = lang === 'en' ? 'en-GB' : 'nl-NL';

  useEffect(() => {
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
      setScrappedList(VolvoStore.getAllScrapped());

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

    if (clean.length >= 5 && clean.length <= 8) {
      const existing = cars.find((c) => c.cleanKenteken === clean);
      if (existing) {
        router.push(`/auto/${clean}`);
        return;
      }

      setIsSearchingRdw(true);
      setRdwMessage({
        text: tr(
          `RDW voertuigregister bevragen voor ${formatKenteken(clean)}...`,
          `Querying Dutch RDW vehicle register for ${formatKenteken(clean)}...`
        ),
        type: 'info',
      });

      try {
        const res = await fetch(`/api/rdw/${clean}`);
        const data = await res.json();

        if (res.ok && data.car) {
          VolvoStore.saveCar(data.car);
          setRdwMessage({
            text: tr(
              `Gevonden in RDW: Volvo ${data.car.model} wordt geopend...`,
              `Found in RDW: opening Volvo ${data.car.model}...`
            ),
            type: 'success',
          });
          setTimeout(() => {
            router.push(`/auto/${clean}`);
          }, 600);
          return;
        } else {
          setRdwMessage({
            text:
              data.error ||
              tr('Geen geldige klassieke Volvo gevonden.', 'No valid classic P80 Volvo found.'),
            type: 'error',
          });
          setIsSearchingRdw(false);
        }
      } catch {
        setRdwMessage({
          text: tr(
            'Kon RDW niet bereiken. Probeer de zoekpagina.',
            'Could not reach RDW. Please try the search page.'
          ),
          type: 'error',
        });
        setIsSearchingRdw(false);
      }
      return;
    }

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
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/15" />
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 pt-32">
          <div className="max-w-3xl space-y-5">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-light tracking-tight text-[#ffffff] leading-[1.08]">
              {tr(
                'Waar de geschiedenis van jouw Volvo voortleeft.',
                'Where the history of your Volvo lives on.'
              )}
            </h1>

            <p className="text-base sm:text-lg text-[#e5e5e5] max-w-xl font-light leading-relaxed">
              {tr(
                'Iedere auto krijgt een eigen pagina. Iedere eigenaar kan een hoofdstuk toevoegen. De auto blijft bestaan, ook wanneer eigenaren veranderen.',
                'Every car gets its own dedicated page. Every owner can add a chapter. The car endures, even as owners change.'
              )}
            </p>

            <form onSubmit={handleSearchSubmit} className="pt-3 max-w-xl relative">
              <div className="flex items-stretch bg-neutral-950/80 backdrop-blur-sm border border-neutral-500 hover:border-neutral-300 focus-within:border-white transition-colors rounded-sm">
                <Search className="w-5 h-5 text-neutral-400 ml-4 self-center shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchFocused(true);
                    if (rdwMessage) setRdwMessage(null);
                  }}
                  placeholder={tr(
                    'Kenteken of model (850, V70, S70, C70)',
                    'Dutch plate or model (850, V70, S70, C70)'
                  )}
                  className="w-full bg-transparent border-none text-white placeholder-neutral-400 text-base px-3 py-3.5 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSearchingRdw || !searchQuery.trim()}
                  className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-6 text-sm transition-colors disabled:opacity-40 shrink-0 cursor-pointer"
                >
                  {isSearchingRdw ? tr('Zoeken...', 'Searching...') : tr('Zoeken', 'Search')}
                </button>
              </div>

              {/* Live suggesties bij het typen */}
              {searchFocused && searchQuery.trim().length >= 2 && (() => {
                const rawTrim = searchQuery.trim();
                const qLower = rawTrim.toLowerCase();
                const cleanQ = cleanKenteken(rawTrim);
                const matchedArchiveCars = cars
                  .filter(
                    (c) =>
                      !c.isRdwRegisterOnly &&
                      ((cleanQ.length >= 2 && c.cleanKenteken.includes(cleanQ)) ||
                        c.kenteken.toLowerCase().includes(qLower) ||
                        `volvo ${c.model} ${c.uitvoering}`.toLowerCase().includes(qLower) ||
                        c.kleur.toLowerCase().includes(qLower))
                  )
                  .slice(0, 5);

                const isFullPlateCandidate =
                  cleanQ.length >= 5 &&
                  cleanQ.length <= 8 &&
                  /\d/.test(cleanQ) &&
                  !matchedArchiveCars.some((c) => c.cleanKenteken === cleanQ);

                if (matchedArchiveCars.length === 0 && !isFullPlateCandidate) return null;

                return (
                  <div className="absolute left-0 right-0 top-full mt-2 z-30 bg-neutral-950 border border-neutral-700 rounded-sm shadow-2xl divide-y divide-neutral-800 overflow-hidden text-left">
                    {matchedArchiveCars.map((c) => (
                      <Link
                        key={c.cleanKenteken}
                        href={`/auto/${c.cleanKenteken}`}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-neutral-900 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <KentekenBadge kenteken={c.kenteken} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm text-white font-medium truncate">
                              Volvo {c.model} {c.uitvoering}
                            </div>
                            <div className="text-[11px] text-neutral-400 truncate">
                              {c.bouwjaar} · {c.kleur}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-neutral-500 shrink-0" />
                      </Link>
                    ))}

                    {isFullPlateCandidate && (
                      <Link
                        href={`/auto/${cleanQ}`}
                        className="flex items-center justify-between gap-3 px-4 py-3 bg-neutral-900/60 hover:bg-neutral-900 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <KentekenBadge kenteken={formatKenteken(cleanQ)} size="sm" />
                          <span className="text-xs text-neutral-200">
                            {tr(
                              `Open kenteken ${formatKenteken(cleanQ)} direct uit RDW-register`,
                              `Open license plate ${formatKenteken(cleanQ)} directly from RDW`
                            )}
                          </span>
                        </div>
                        <ArrowRight className="w-4 h-4 text-neutral-300 shrink-0" />
                      </Link>
                    )}
                  </div>
                );
              })()}

              {rdwMessage && (
                <div
                  className={`mt-3 px-3.5 py-2.5 rounded-sm text-xs border text-left ${
                    rdwMessage.type === 'error'
                      ? 'bg-neutral-950/90 border-rose-900 text-rose-200'
                      : 'bg-neutral-950/90 border-neutral-700 text-neutral-200'
                  }`}
                >
                  {rdwMessage.text}
                </div>
              )}
            </form>

            <div className="pt-1">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 text-sm text-[#ffffff] border-b border-[#ffffff]/60 hover:border-[#ffffff] pb-0.5 transition-colors"
              >
                <span>
                  {tr('Naar het P80 Overlevingsregister', 'Explore the P80 Survival Register')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        {heroPhotos[activePhotoIndex] && (
          <div className="absolute right-4 bottom-4 sm:right-6 sm:bottom-6 z-20 pointer-events-none hidden sm:flex items-center gap-1.5 bg-neutral-950/75 px-3 py-1.5 rounded-sm border border-neutral-800 text-xs text-neutral-300">
            <span className="text-white">{heroPhotos[activePhotoIndex].label}</span>
            {heroPhotos[activePhotoIndex].locatie && (
              <span className="text-neutral-500 hidden md:inline">
                ·{' '}
                {lang === 'en'
                  ? heroPhotos[activePhotoIndex].locatie.replace('Nederland', 'Netherlands')
                  : heroPhotos[activePhotoIndex].locatie}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Hoofdsecties Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16 flex-1 w-full">
        {/* Nederlands P80 Overlevingsregister */}
        <section className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                RDW Open Data
              </div>
              <h2 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
                {tr('Nederlands P80 Overlevingsregister', 'Dutch P80 Survival Register')}
              </h2>
              <p className="text-sm text-neutral-400 max-w-2xl leading-relaxed">
                {tr(
                  "Alle geregistreerde P80 Volvo's in Nederland, doorzoekbaar op model, bouwjaar, carrosserie, kleur, motor en APK-status.",
                  'Every registered P80 Volvo in the Netherlands, searchable by model, build year, body style, color, engine and MOT status.'
                )}
              </p>
            </div>

            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-6 py-3 rounded-sm text-sm transition-colors shrink-0 self-start md:self-auto"
            >
              <span>{tr('Register openen', 'Open register')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-neutral-800">
            {applyScrappedDeductionsToStats(
              rdwStats || {
                peildatum: 'Vandaag',
                totaalGeregistreerd: 10607,
                totaalMetApk: 6910,
                totaalZonderApk: 3697,
                overlevingsPercentage: 65,
                modellen: [
                  { model: '850', totaal: 2940, metApk: 1852, zonderApk: 1088, percentage: 63 },
                  { model: 'S70', totaal: 1052, metApk: 708, zonderApk: 344, percentage: 67 },
                  { model: 'V70', totaal: 4677, metApk: 3160, zonderApk: 1517, percentage: 68 },
                  { model: 'C70', totaal: 1938, metApk: 1190, zonderApk: 748, percentage: 61 },
                ],
                specialeVersies: [],
              },
              scrappedList
            ).modellen.map((m) => (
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
                    {m.totaal.toLocaleString(numLocale)}
                  </div>
                  <div className="text-xs text-neutral-500 mt-1">
                    {tr(
                      `${m.metApk.toLocaleString(numLocale)} met geldige APK (${m.percentage}%)`,
                      `${m.metApk.toLocaleString(numLocale)} with valid MOT (${m.percentage}%)`
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Uitgelicht uit het archief: Volvo's vastgelegd met foto's */}
        {(() => {
          const featuredCars = cars
            .filter((c) => {
              if (c.isRdwRegisterOnly) return false;
              const pInfo = photosMap[c.cleanKenteken];
              return Boolean((pInfo && pInfo.coverUrl) || c.heroImage);
            })
            .sort((a, b) => b.historieScore - a.historieScore)
            .slice(0, 6);

          if (featuredCars.length === 0) return null;

          return (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-800 pb-4">
                <div className="space-y-1">
                  <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                    {tr('Erfgoedarchief', 'Heritage Archive')}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
                    {tr('Vastgelegd door eigenaren', 'Documented by owners')}
                  </h2>
                </div>

                <Link
                  href="/zoeken"
                  className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
                >
                  <span>{tr('Alle archief-Volvo’s bekijken', 'Browse all archive Volvos')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {featuredCars.map((c) => {
                  const pInfo = photosMap[c.cleanKenteken];
                  const imgUrl = c.heroImage || pInfo?.coverUrl || '';
                  return (
                    <Link
                      key={c.cleanKenteken}
                      href={`/auto/${c.cleanKenteken}`}
                      className="group border border-neutral-800 hover:border-neutral-600 transition-colors flex flex-col overflow-hidden rounded-sm"
                    >
                      <div className="relative aspect-[16/10] w-full bg-neutral-900 overflow-hidden">
                        <Image
                          src={imgUrl}
                          alt={`Volvo ${c.model} ${c.uitvoering} (${c.kenteken})`}
                          fill
                          unoptimized
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <div className="absolute bottom-3 left-3">
                          <KentekenBadge kenteken={c.kenteken} size="sm" />
                        </div>
                      </div>

                      <div className="p-4 space-y-1.5 flex-1 flex flex-col justify-between">
                        <div>
                          <h3 className="text-sm font-medium text-white group-hover:underline underline-offset-4">
                            Volvo {c.model} {c.uitvoering}
                          </h3>
                          <div className="text-xs text-neutral-400 mt-0.5 flex items-center gap-1.5">
                            <span>{c.bouwjaar}</span>
                            <span>·</span>
                            <span
                              className="w-2 h-2 rounded-full border border-white/20 shrink-0"
                              style={{ backgroundColor: c.kleurcode || '#94a3b8' }}
                            />
                            <span className="truncate">{c.kleur}</span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })()}

        {/* Nieuwe bijdragen uit het archief */}
        {recentTimeline.length > 0 && (
          <section className="space-y-2">
            <div className="border-b border-neutral-800 pb-4 space-y-1">
              <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                {tr('Activiteit', 'Activity')}
              </div>
              <h2 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
                {tr('Nieuwe bijdragen uit het archief', 'Recent archive contributions')}
              </h2>
            </div>

            <ul className="divide-y divide-neutral-800">
              {recentTimeline.map((item) => {
                const car = cars.find(
                  (c) => c.cleanKenteken === cleanKenteken(item.carKenteken)
                );
                return (
                  <li
                    key={item.id}
                    className="grid grid-cols-1 md:grid-cols-12 gap-x-6 gap-y-2 py-5"
                  >
                    <div className="md:col-span-2 text-xs text-neutral-500">
                      <div>{item.datum}</div>
                      <div className="mt-1 uppercase tracking-[0.14em]">
                        {timelineTypeLabel[item.type]}
                      </div>
                    </div>

                    <div className="md:col-span-10 space-y-1.5">
                      <h3 className="text-base text-white">
                        {formatPublicTimelineTitle(item.titel)}
                      </h3>
                      <p className="text-sm text-neutral-400 leading-relaxed line-clamp-2 max-w-3xl">
                        {formatPublicTimelineDescription(item.omschrijving, item.type)}
                      </p>
                      <div className="text-xs text-neutral-500">
                        {tr('Door', 'By')} {formatPublicAuthorName(item.auteur)} ·{' '}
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
        )}
      </div>
    </div>
  );
}
