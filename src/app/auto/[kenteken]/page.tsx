'use client';

import React, { useState, useEffect, use, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Car,
  Clock,
  ShieldCheck,
  Bookmark,
  BookmarkCheck,
  UserCheck,
  PlusCircle,
  Camera,
  Wrench,
  Sliders,
  AlertTriangle,
  BookOpen,
  FileText,
  CheckCircle2,
  AlertCircle,
  Share2,
  Maximize2
} from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import {
  VolvoCar,
  TimelineEvent,
  FotoItem,
  EigenaarRecord,
  OnderhoudRecord,
  ModificatieRecord,
  SchadeRecord,
  VerhaalRecord
} from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { HistorieScoreMeter } from '@/components/HistorieScoreMeter';
import { ClaimVolvoModal } from '@/components/ClaimVolvoModal';
import { AddContributionModal } from '@/components/AddContributionModal';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';

type TabType = 'tijdlijn' | 'fotos' | 'eigenaren' | 'historie';
type HistorieSubFilter = 'alle' | 'onderhoud' | 'modificatie' | 'schade' | 'verhalen' | 'documenten';

function AutoDetailContent({
  params
}: {
  params: Promise<{ kenteken: string }>;
}) {
  const resolvedParams = use(params);
  const searchParams = useSearchParams();
  const rawKenteken = resolvedParams.kenteken;
  const clean = cleanKenteken(rawKenteken);

  const initialTabParam = searchParams.get('tab');
  const initialTab: TabType =
    initialTabParam === 'fotos' ||
    initialTabParam === 'eigenaren' ||
    initialTabParam === 'historie' ||
    initialTabParam === 'tijdlijn'
      ? initialTabParam
      : 'tijdlijn';

  const [car, setCar] = useState<VolvoCar | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [photos, setPhotos] = useState<FotoItem[]>([]);
  const [owners, setOwners] = useState<EigenaarRecord[]>([]);
  const [maintenance, setMaintenance] = useState<OnderhoudRecord[]>([]);
  const [mods, setMods] = useState<ModificatieRecord[]>([]);
  const [damages, setDamages] = useState<SchadeRecord[]>([]);
  const [stories, setStories] = useState<VerhaalRecord[]>([]);

  const [isFollowing, setIsFollowing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [historieSubFilter, setHistorieSubFilter] = useState<HistorieSubFilter>('alle');

  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [isContributionModalOpen, setIsContributionModalOpen] = useState(false);

  const [selectedPhoto, setSelectedPhoto] = useState<FotoItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    setNotFoundError(null);

    // 1. Zoek in lokaal archief
    let existingCar = VolvoStore.getCar(clean);

    // 2. Indien niet aanwezig, bevragen we RDW API
    if (!existingCar) {
      try {
        const res = await fetch(`/api/rdw/${clean}`);
        const data = await res.json();
        if (res.ok && data.car) {
          VolvoStore.saveCar(data.car);
          existingCar = data.car;
        } else {
          setNotFoundError(
            data.error || `Geen RDW-gegevens gevonden voor kenteken ${formatKenteken(clean)}.`
          );
          setIsLoading(false);
          return;
        }
      } catch {
        setNotFoundError('Kon voertuigarchief niet laden.');
        setIsLoading(false);
        return;
      }
    }

    if (existingCar) {
      setCar(existingCar);
      setTimeline(VolvoStore.getTimeline(existingCar.kenteken));
      setPhotos(VolvoStore.getPhotos(existingCar.kenteken));
      setOwners(VolvoStore.getOwners(existingCar.kenteken));
      setMaintenance(VolvoStore.getMaintenance(existingCar.kenteken));
      setMods(VolvoStore.getMods(existingCar.kenteken));
      setDamages(VolvoStore.getDamages(existingCar.kenteken));
      setStories(VolvoStore.getStories(existingCar.kenteken));
      setIsFollowing(VolvoStore.isFollowing(existingCar.kenteken));
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadData();

    const handleUpdate = () => {
      if (clean) {
        const updatedCar = VolvoStore.getCar(clean);
        if (updatedCar) {
          setCar(updatedCar);
          setTimeline(VolvoStore.getTimeline(updatedCar.kenteken));
          setPhotos(VolvoStore.getPhotos(updatedCar.kenteken));
          setOwners(VolvoStore.getOwners(updatedCar.kenteken));
          setMaintenance(VolvoStore.getMaintenance(updatedCar.kenteken));
          setMods(VolvoStore.getMods(updatedCar.kenteken));
          setDamages(VolvoStore.getDamages(updatedCar.kenteken));
          setStories(VolvoStore.getStories(updatedCar.kenteken));
          setIsFollowing(VolvoStore.isFollowing(updatedCar.kenteken));
        }
      }
    };

    window.addEventListener('p80legacy_storage_updated', handleUpdate);
    return () => window.removeEventListener('p80legacy_storage_updated', handleUpdate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clean]);

  const handleToggleFollow = () => {
    if (!car) return;
    const newState = VolvoStore.toggleFollow(car.kenteken);
    setIsFollowing(newState);
  };

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-sky-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-neutral-400">Archief raadplegen voor {formatKenteken(clean)}...</p>
        </div>
      </div>
    );
  }

  if (notFoundError || !car) {
    return (
      <div className="flex-1 max-w-2xl mx-auto px-4 py-20 text-center space-y-6">
        <div className="p-4 rounded-sm bg-neutral-900 border border-neutral-800 inline-block text-neutral-500">
          <Car className="w-12 h-12" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-white">Volvo niet gevonden</h1>
          <p className="text-sm text-neutral-400">
            {notFoundError || `Het kenteken ${formatKenteken(clean)} is niet bekend in het RDW register of is geen ondersteunde klassieke Volvo.`}
          </p>
        </div>
        <div className="pt-2 flex justify-center gap-3">
          <Link
            href="/zoeken"
            className="bg-white hover:bg-neutral-200 text-neutral-950 font-bold px-5 py-2.5 rounded-sm text-sm transition-colors"
          >
            Terug naar Zoeken
          </Link>
          <Link
            href="/"
            className="bg-neutral-800 hover:bg-neutral-700 text-white font-semibold px-5 py-2.5 rounded-sm text-sm transition-colors"
          >
            Naar Home
          </Link>
        </div>
      </div>
    );
  }

  // Foto's groeperen per jaartal conform Blueprint v1.0
  const photosByYear = photos.reduce((acc, photo) => {
    const year = photo.jaar || 1995;
    if (!acc[year]) acc[year] = [];
    acc[year].push(photo);
    return acc;
  }, {} as Record<number, FotoItem[]>);
  const sortedPhotoYears = Object.keys(photosByYear)
    .map(Number)
    .sort((a, b) => b - a);

  return (
    <div className="flex-1 flex flex-col pb-16">
      {/* 1. Header & Hero van de Auto */}
      <section className="relative bg-neutral-950 border-b border-neutral-800">
        {/* Achtergrond Hero Image */}
        <div className="relative h-64 sm:h-96 w-full overflow-hidden bg-neutral-900">
          <Image
            src={car.heroImage}
            alt={`${car.model} ${car.uitvoering}`}
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/60 to-black/30" />

          {/* Snelle acties rechtsboven */}
          <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
            <button
              onClick={handleShare}
              className="bg-neutral-900/80 backdrop-blur-md border border-neutral-700 text-neutral-200 hover:text-white p-2 rounded-sm text-xs flex items-center gap-1.5 transition-colors"
              title="Deel link"
            >
              <Share2 className="w-4 h-4" />
              <span className="hidden sm:inline">{copiedLink ? 'Gekopieerd!' : 'Delen'}</span>
            </button>
          </div>
        </div>

        {/* Auto Gegevens & Primaire Status Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-20 sm:-mt-24 relative z-20 pb-8">
          <div className="bg-neutral-900/90 backdrop-blur-xl border border-neutral-800 rounded-sm p-6 sm:p-8 space-y-6">
            {/* Bovenste rij: Kenteken, Model & Actieknoppen */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <KentekenBadge kenteken={car.kenteken} size="lg" />
                  <span className="text-xs uppercase font-bold tracking-wider px-2.5 py-1 rounded-md bg-neutral-800 border border-neutral-700 text-neutral-300">
                    Volvo {car.model} • {car.generatie}
                  </span>
                  {car.specialeEditie && car.specialeEditie !== 'Classic' && (
                    <span className="text-xs uppercase font-semibold px-2.5 py-1 rounded-md bg-white text-neutral-950 shadow-sm">
                      {car.specialeEditie}
                    </span>
                  )}
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-neutral-800 text-neutral-300">
                    {car.aandrijving}
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-neutral-800 text-neutral-300">
                    Bouwjaar {car.bouwjaar}
                  </span>
                </div>

                <div>
                  <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-white">
                    Volvo {car.model} {car.uitvoering}
                  </h1>
                  <p className="text-sm sm:text-base text-neutral-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>{car.motor} ({car.motorType})</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-neutral-800 text-neutral-200 text-xs font-medium border border-neutral-700">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0 shadow-sm"
                        style={{ backgroundColor: car.kleurcode || '#94a3b8' }}
                      />
                      <span>{car.kleur}</span>
                      {car.rdwKleur && (
                        <span className="text-neutral-400 font-mono text-[10px]">
                          (RDW: {car.rdwKleur})
                        </span>
                      )}
                    </span>
                    <span>•</span>
                    <span>{car.transmissie}</span>
                  </p>
                </div>
              </div>

              {/* Actieknoppen: Volgen, Claimen, Bijdrage */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {/* Volgen knop */}
                <button
                  onClick={handleToggleFollow}
                  className={`px-4 py-2.5 rounded-sm text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all ${
                    isFollowing
                      ? 'bg-blue-600 hover:bg-blue-500 text-white'
                      : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700'
                  }`}
                  title="Ontvang meldingen bij updates"
                >
                  {isFollowing ? (
                    <>
                      <BookmarkCheck className="w-4 h-4 text-blue-200" />
                      <span>Volgend ({car.volgersAantal})</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-4 h-4" />
                      <span>Volgen ({car.volgersAantal})</span>
                    </>
                  )}
                </button>

                {/* Claimen knop */}
                <button
                  onClick={() => setIsClaimModalOpen(true)}
                  className="bg-neutral-800 hover:bg-neutral-700 text-sky-300 border border-sky-400/40 hover:border-sky-400 px-4 py-2.5 rounded-sm text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all"
                  title="Claim eigenaarschap van deze Volvo"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Volvo claimen</span>
                </button>

                {/* Bijdrage Toevoegen knop */}
                <button
                  onClick={() => setIsContributionModalOpen(true)}
                  className="bg-white hover:bg-neutral-200 text-neutral-950 font-bold px-4 py-2.5 rounded-sm text-xs sm:text-sm flex items-center gap-2 transition-all "
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Bijdrage toevoegen</span>
                </button>
              </div>
            </div>

            {/* Banner indien puur RDW Register voertuig */}
            {car.isRdwRegisterOnly && (
              <div className="bg-blue-950/40 border border-blue-800/80 rounded-sm p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-sm bg-blue-900/60 text-blue-300 shrink-0">
                    <ShieldCheck className="w-5 h-5 text-blue-400" />
                  </div>
                  <div className="text-xs">
                    <span className="font-bold text-white block text-sm">
                      P80 RDW Register • Wacht op eerste eigenaar claim
                    </span>
                    <span className="text-neutral-300">
                      Deze Volvo staat officieel geregistreerd in het Nederlandse RDW-bestand. Ben jij de huidige of vroegere eigenaar? Claim deze auto om foto&apos;s, facturen en jouw levensverhaal toe te voegen!
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setIsClaimModalOpen(true)}
                  className="bg-white hover:bg-neutral-200 text-neutral-950 font-bold px-3.5 py-2 rounded-sm text-xs shrink-0 transition-colors"
                >
                  Nu Claimen
                </button>
              </div>
            )}

            {/* Middelste rij: APK-status & Historie-score */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-neutral-800/80">
              {/* Historie-score */}
              <div className="bg-neutral-950/70 border border-neutral-800 rounded-sm p-4">
                <HistorieScoreMeter score={car.historieScore} showBreakdown size="md" />
              </div>

              {/* APK & RDW Status */}
              <div className="bg-neutral-950/70 border border-neutral-800 rounded-sm p-4 flex flex-col justify-between space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className={`p-1.5 rounded-sm border ${
                        car.apkIsGeldig
                          ? 'bg-emerald-950/60 border-emerald-800 text-emerald-400'
                          : 'bg-rose-950/60 border-rose-800 text-rose-400'
                      }`}
                    >
                      {car.apkIsGeldig ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <AlertCircle className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs uppercase tracking-wider text-neutral-500 font-semibold">
                        APK-Status
                      </div>
                      <div className="text-sm font-bold text-white">
                        {car.apkStatus}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`text-xs px-2.5 py-1 rounded-sm font-semibold ${
                      car.apkIsGeldig
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                        : 'bg-rose-950 text-rose-300 border border-rose-800'
                    }`}
                  >
                    {car.apkIsGeldig ? 'APK Goedgekeurd' : 'APK Verlopen'}
                  </span>
                </div>

                <div className="text-xs text-neutral-400 flex items-center justify-between pt-2 border-t border-neutral-800/60">
                  <span>Tellerstand oordeel: <strong className="text-neutral-200">{car.tellerstandOordeel}</strong></span>
                  <span className="text-neutral-500">RDW geverifieerd</span>
                </div>
              </div>
            </div>

            {/* Onderste rij: Statistische tellers per Blueprint */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3 pt-2">
              <div className="bg-neutral-950/80 border border-neutral-800/80 rounded-sm p-3 text-center">
                <div className="text-lg font-semibold text-white">{car.statistieken.bekendeEigenaren}</div>
                <div className="text-[11px] text-neutral-400 font-medium">Bekende eigenaren</div>
              </div>
              <div className="bg-neutral-950/80 border border-neutral-800/80 rounded-sm p-3 text-center">
                <div className="text-lg font-semibold text-white">{car.statistieken.aantalFotos}</div>
                <div className="text-[11px] text-neutral-400 font-medium">Aantal foto&apos;s</div>
              </div>
              <div className="bg-neutral-950/80 border border-neutral-800/80 rounded-sm p-3 text-center">
                <div className="text-lg font-semibold text-white">{car.statistieken.aantalOnderhoud}</div>
                <div className="text-[11px] text-neutral-400 font-medium">Onderhoudsacties</div>
              </div>
              <div className="bg-neutral-950/80 border border-neutral-800/80 rounded-sm p-3 text-center">
                <div className="text-lg font-semibold text-white">{car.statistieken.aantalModificaties}</div>
                <div className="text-[11px] text-neutral-400 font-medium">Modificaties</div>
              </div>
              <div className="bg-neutral-950/80 border border-neutral-800/80 rounded-sm p-3 text-center">
                <div className="text-lg font-semibold text-white">{car.statistieken.aantalVerhalen}</div>
                <div className="text-[11px] text-neutral-400 font-medium">Verhalen</div>
              </div>
              <div className="bg-neutral-950/80 border border-neutral-800/80 rounded-sm p-3 text-center">
                <div className="text-lg font-semibold text-white">{car.statistieken.aantalDocumenten}</div>
                <div className="text-[11px] text-neutral-400 font-medium">Documenten / Facturen</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. De 4 Hoofd Tabs conform Blueprint v1.0 */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 flex-1 w-full space-y-6">
        {/* Tab Navigatie Balk */}
        <div className="flex border-b border-neutral-800 bg-neutral-900/60 rounded-sm p-1.5 overflow-x-auto text-sm font-semibold">
          <button
            onClick={() => setActiveTab('tijdlijn')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-sm transition-all shrink-0 ${
              activeTab === 'tijdlijn'
                ? 'bg-neutral-800 text-white shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Clock className="w-4 h-4 text-sky-300" />
            <span>1. Tijdlijn</span>
            <span className="text-xs bg-neutral-950 px-2 py-0.5 rounded-sm text-neutral-300">
              {timeline.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('fotos')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-sm transition-all shrink-0 ${
              activeTab === 'fotos'
                ? 'bg-neutral-800 text-white shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Camera className="w-4 h-4 text-sky-400" />
            <span>2. Foto&apos;s</span>
            <span className="text-xs bg-neutral-950 px-2 py-0.5 rounded-sm text-neutral-300">
              {photos.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('eigenaren')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-sm transition-all shrink-0 ${
              activeTab === 'eigenaren'
                ? 'bg-neutral-800 text-white shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <UserCheck className="w-4 h-4 text-emerald-400" />
            <span>3. Eigenaren</span>
            <span className="text-xs bg-neutral-950 px-2 py-0.5 rounded-sm text-neutral-300">
              {owners.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('historie')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-sm transition-all shrink-0 ${
              activeTab === 'historie'
                ? 'bg-neutral-800 text-white shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span>4. Historie</span>
          </button>
        </div>

        {/* Tab 1: Tijdlijn (De belangrijkste pagina) */}
        {activeTab === 'tijdlijn' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <span>Chronologische Tijdlijn</span>
                </h2>
                <p className="text-xs text-neutral-400">
                  Alle geverifieerde gebeurtenissen en mijlpalen van deze Volvo in chronologische volgorde.
                </p>
              </div>

              <button
                onClick={() => setIsContributionModalOpen(true)}
                className="text-xs text-sky-300 hover:underline flex items-center gap-1"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Gebeurtenis toevoegen</span>
              </button>
            </div>

            {timeline.length === 0 ? (
              <div className="bg-neutral-900/40 border border-neutral-800 rounded-sm p-12 text-center space-y-3">
                <Clock className="w-10 h-10 text-neutral-600 mx-auto" />
                <h3 className="text-base font-semibold text-neutral-300">Nog geen tijdlijn items</h3>
                <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                  Voeg de eerste foto, eigenaarsclaim, of onderhoudsactie toe om de tijdlijn te starten.
                </p>
              </div>
            ) : (
              <div className="relative pl-6 sm:pl-8 border-l-2 border-neutral-800 space-y-8 my-4 ml-2">
                {timeline.map((event) => {
                  const getIcon = () => {
                    switch (event.type) {
                      case 'levering':
                        return <Car className="w-4 h-4 text-blue-400" />;
                      case 'eigenaar':
                        return <UserCheck className="w-4 h-4 text-emerald-400" />;
                      case 'onderhoud':
                        return <Wrench className="w-4 h-4 text-amber-400" />;
                      case 'modificatie':
                        return <Sliders className="w-4 h-4 text-purple-400" />;
                      case 'schade':
                        return <AlertTriangle className="w-4 h-4 text-rose-400" />;
                      case 'verhaal':
                        return <BookOpen className="w-4 h-4 text-sky-300" />;
                      case 'foto':
                        return <Camera className="w-4 h-4 text-sky-400" />;
                      default:
                        return <Clock className="w-4 h-4 text-neutral-400" />;
                    }
                  };

                  return (
                    <div key={event.id} className="relative group">
                      {/* Tijdlijn knooppunt stip */}
                      <div className="absolute -left-[33px] sm:-left-[41px] top-1.5 w-6 h-6 rounded-full bg-neutral-900 border-2 border-neutral-700 flex items-center justify-center group-hover:border-sky-400 transition-colors shadow-sm">
                        {getIcon()}
                      </div>

                      {/* Event Card */}
                      <div className="bg-neutral-900/80 hover:bg-neutral-800/80 border border-neutral-800 hover:border-neutral-700 rounded-sm p-5 space-y-2 transition-all">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-sky-300 font-mono">
                              {event.jaar}
                            </span>
                            <span className="text-xs text-neutral-500">•</span>
                            <span className="text-xs text-neutral-400 font-medium">
                              {event.datum}
                            </span>
                          </div>

                          {event.badge && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-sm bg-neutral-800 border border-neutral-700 text-neutral-300">
                              {event.badge}
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-white group-hover:text-sky-300 transition-colors">
                          {event.titel}
                        </h3>

                        <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed whitespace-pre-line">
                          {event.omschrijving}
                        </p>

                        {event.kilometerstand && (
                          <div className="text-xs text-neutral-400 font-mono pt-1">
                            Kilometerstand: <strong>{event.kilometerstand.toLocaleString('nl-NL')} km</strong>
                          </div>
                        )}

                        <div className="pt-2 text-[11px] text-neutral-500 flex items-center justify-between border-t border-neutral-800/80">
                          <span>Toegevoegd door: <strong className="text-neutral-400">{event.auteur}</strong></span>
                          {event.auteurRol && (
                            <span className="bg-neutral-950 px-2 py-0.5 rounded text-neutral-400">
                              {event.auteurRol}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Foto's (Gekoppeld aan jaartallen) */}
        {activeTab === 'fotos' && (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Camera className="w-5 h-5 text-sky-400" />
                  <span>Foto Archief per Tijdperk</span>
                </h2>
                <p className="text-xs text-neutral-400">
                  Foto&apos;s gekoppeld aan specifieke jaartallen en eigendomsperiodes.
                </p>
              </div>

              <button
                onClick={() => setIsContributionModalOpen(true)}
                className="bg-sky-600 hover:bg-sky-500 text-white font-semibold px-3.5 py-1.5 rounded-sm text-xs flex items-center gap-1.5 transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Foto toevoegen</span>
              </button>
            </div>

            {photos.length === 0 ? (
              <div className="bg-neutral-900/40 border border-neutral-800 rounded-sm p-12 text-center space-y-3">
                <Camera className="w-10 h-10 text-neutral-600 mx-auto" />
                <h3 className="text-base font-semibold text-neutral-300">Geen foto&apos;s in archief</h3>
                <p className="text-xs text-neutral-500">
                  Wees de eerste om historische of actuele foto&apos;s van deze klassieker toe te voegen.
                </p>
              </div>
            ) : (
              <div className="space-y-10">
                {sortedPhotoYears.map((year) => (
                  <div key={year} className="space-y-4">
                    <div className="flex items-center gap-3 border-b border-neutral-800 pb-2">
                      <span className="text-lg font-semibold text-sky-300 font-mono">{year}</span>
                      <span className="text-xs text-neutral-400 font-medium">
                        ({photosByYear[year].length} foto&apos;s)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                      {photosByYear[year].map((photo) => (
                        <div
                          key={photo.id}
                          onClick={() => setSelectedPhoto(photo)}
                          className="group bg-neutral-900/80 border border-neutral-800 hover:border-neutral-700 rounded-sm overflow-hidden cursor-pointer flex flex-col transition-all"
                        >
                          <div className="relative h-44 w-full bg-neutral-950">
                            <Image
                              src={photo.url}
                              alt={photo.titel}
                              fill
                              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                              className="object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                            <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md p-1.5 rounded-sm text-white opacity-0 group-hover:opacity-100 transition-opacity">
                              <Maximize2 className="w-3.5 h-3.5" />
                            </div>
                          </div>

                          <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                            <div>
                              <div className="text-xs font-bold text-white group-hover:text-sky-300 transition-colors line-clamp-1">
                                {photo.titel}
                              </div>
                              <p className="text-[11px] text-neutral-400 mt-1 line-clamp-2">
                                {photo.omschrijving}
                              </p>
                            </div>
                            <div className="text-[10px] text-neutral-500 pt-2 border-t border-neutral-800/80 flex items-center justify-between">
                              <span>Door: {photo.toegevoegdDoor}</span>
                              <span>{photo.datum}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Eigenaren */}
        {activeTab === 'eigenaren' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-emerald-400" />
                  <span>Bekende Eigenaren</span>
                </h2>
                <p className="text-xs text-neutral-400">
                  Iedere eigenaar kan een hoofdstuk toevoegen. De auto blijft, eigenaren veranderen.
                </p>
              </div>

              <button
                onClick={() => setIsClaimModalOpen(true)}
                className="bg-white hover:bg-neutral-200 text-neutral-950 font-bold px-4 py-2 rounded-sm text-xs flex items-center gap-2 transition-all"
              >
                <UserCheck className="w-4 h-4" />
                <span>Eigenaarschap Claimen</span>
              </button>
            </div>

            {owners.length === 0 ? (
              <div className="bg-neutral-900/40 border border-neutral-800 rounded-sm p-12 text-center space-y-3">
                <UserCheck className="w-10 h-10 text-neutral-600 mx-auto" />
                <h3 className="text-base font-semibold text-neutral-300">Nog geen eigenaren geregistreerd</h3>
                <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                  Heb jij deze Volvo in bezit gehad of ben je de huidige eigenaar? Claim deze Volvo met niveau 1, 2 of 3 verificatie.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {owners.map((owner) => {
                  const getVerificationBadge = () => {
                    switch (owner.verificatieNiveau) {
                      case 3:
                        return (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-800 px-2 py-0.5 rounded-sm">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Niveau 3: Geverifieerd</span>
                          </span>
                        );
                      case 2:
                        return (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-400 bg-sky-950/80 border border-sky-800 px-2 py-0.5 rounded-sm">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Niveau 2: Community bevestigd</span>
                          </span>
                        );
                      default:
                        return (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 bg-amber-950/80 border border-amber-800 px-2 py-0.5 rounded-sm">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Niveau 1: Niet bevestigd</span>
                          </span>
                        );
                    }
                  };

                  return (
                    <div
                      key={owner.id}
                      className="bg-neutral-900/80 border border-neutral-800 rounded-sm p-5 space-y-3 relative overflow-hidden"
                    >
                      {owner.isHuidig && (
                        <div className="absolute top-0 right-0 bg-white text-neutral-950 text-[10px] font-semibold uppercase px-3 py-1 rounded-bl-xl">
                          Huidige eigenaar
                        </div>
                      )}

                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-white flex items-center gap-2">
                            <span>{owner.naam}</span>
                          </h3>
                          <p className="text-xs text-neutral-400 font-mono mt-0.5">
                            Periode: <strong>{owner.periode}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {getVerificationBadge()}
                        <span className="text-[11px] text-neutral-400 bg-neutral-950 px-2 py-0.5 rounded-md border border-neutral-800">
                          {owner.bijdragenAantal} bijdragen
                        </span>
                      </div>

                      {owner.opmerking && (
                        <p className="text-xs text-neutral-400 italic pt-1 border-t border-neutral-800/80">
                          &ldquo;{owner.opmerking}&rdquo;
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Historie (Onderhoud, Modificaties, Schade, Documenten, Verhalen) */}
        {activeTab === 'historie' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-amber-400" />
                  <span>Uitgebreide Historie & Documentatie</span>
                </h2>
                <p className="text-xs text-neutral-400">
                  Technisch onderhoud, modificaties, schaderegistraties, RDW gegevens en verhalen.
                </p>
              </div>

              <button
                onClick={() => setIsContributionModalOpen(true)}
                className="bg-white hover:bg-neutral-200 text-neutral-950 font-bold px-4 py-2 rounded-sm text-xs flex items-center gap-1.5 transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Toevoegen</span>
              </button>
            </div>

            {/* Sub-filters */}
            <div className="flex flex-wrap gap-2 pb-2 border-b border-neutral-800">
              <button
                onClick={() => setHistorieSubFilter('alle')}
                className={`px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors ${
                  historieSubFilter === 'alle'
                    ? 'bg-neutral-100 text-neutral-950'
                    : 'bg-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                Alles
              </button>
              <button
                onClick={() => setHistorieSubFilter('onderhoud')}
                className={`px-3 py-1.5 rounded-sm text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  historieSubFilter === 'onderhoud'
                    ? 'bg-emerald-500 text-neutral-950 font-bold'
                    : 'bg-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Onderhoud ({maintenance.length})</span>
              </button>
              <button
                onClick={() => setHistorieSubFilter('modificatie')}
                className={`px-3 py-1.5 rounded-sm text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  historieSubFilter === 'modificatie'
                    ? 'bg-purple-500 text-neutral-950 font-bold'
                    : 'bg-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Modificaties ({mods.length})</span>
              </button>
              <button
                onClick={() => setHistorieSubFilter('schade')}
                className={`px-3 py-1.5 rounded-sm text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  historieSubFilter === 'schade'
                    ? 'bg-rose-500 text-neutral-950 font-bold'
                    : 'bg-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Schade ({damages.length})</span>
              </button>
              <button
                onClick={() => setHistorieSubFilter('verhalen')}
                className={`px-3 py-1.5 rounded-sm text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  historieSubFilter === 'verhalen'
                    ? 'bg-white text-neutral-950 font-bold'
                    : 'bg-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Verhalen ({stories.length})</span>
              </button>
              <button
                onClick={() => setHistorieSubFilter('documenten')}
                className={`px-3 py-1.5 rounded-sm text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  historieSubFilter === 'documenten'
                    ? 'bg-blue-500 text-neutral-950 font-bold'
                    : 'bg-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>RDW Gegevens</span>
              </button>
            </div>

            {/* Inhoud op basis van subfilter */}
            <div className="space-y-6">
              {/* 1. Onderhoud */}
              {(historieSubFilter === 'alle' || historieSubFilter === 'onderhoud') && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                    <Wrench className="w-4 h-4" />
                    <span>Onderhoudsregister ({maintenance.length})</span>
                  </h3>
                  {maintenance.length === 0 ? (
                    <p className="text-xs text-neutral-500 italic">Nog geen onderhoud geregistreerd.</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {maintenance.map((m) => (
                        <div
                          key={m.id}
                          className="bg-neutral-900/70 border border-neutral-800 rounded-sm p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-white bg-neutral-800 px-2.5 py-0.5 rounded-md">
                              {m.onderdeel}
                            </span>
                            <span className="text-neutral-400 font-mono">
                              {m.kilometerstand.toLocaleString('nl-NL')} km • {m.datum}
                            </span>
                          </div>
                          <p className="text-xs text-neutral-300 leading-relaxed">
                            {m.omschrijving}
                          </p>
                          <div className="flex items-center justify-between text-[11px] text-neutral-500 pt-2 border-t border-neutral-800">
                            <span>Geregistreerd door: {m.toegevoegdDoor}</span>
                            {m.heeftFactuur && (
                              <span className="text-emerald-400 font-medium flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                {m.factuurReferentie || 'Factuur aanwezig'}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 2. Modificaties */}
              {(historieSubFilter === 'alle' || historieSubFilter === 'modificatie') && (
                <div className="space-y-3 pt-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-purple-400 flex items-center gap-2">
                    <Sliders className="w-4 h-4" />
                    <span>Modificaties & Upgrades ({mods.length})</span>
                  </h3>
                  {mods.length === 0 ? (
                    <p className="text-xs text-neutral-500 italic">Nog geen modificaties geregistreerd.</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {mods.map((mod) => (
                        <div
                          key={mod.id}
                          className="bg-neutral-900/70 border border-neutral-800 rounded-sm p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-purple-300 bg-purple-950/60 border border-purple-800 px-2 py-0.5 rounded-md">
                              {mod.categorie}
                            </span>
                            <span className="text-neutral-400">{mod.datum}</span>
                          </div>
                          <h4 className="text-sm font-bold text-white">{mod.titel}</h4>
                          <p className="text-xs text-neutral-300 leading-relaxed">
                            {mod.omschrijving}
                          </p>
                          <div className="text-[11px] text-neutral-500 pt-1">
                            Toegevoegd door: {mod.toegevoegdDoor}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 3. Schade */}
              {(historieSubFilter === 'alle' || historieSubFilter === 'schade') && (
                <div className="space-y-3 pt-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-rose-400 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Schaderegistraties ({damages.length})</span>
                  </h3>
                  {damages.length === 0 ? (
                    <p className="text-xs text-neutral-500 italic">Geen geregistreerde schades bekend. Auto is schadevrij gebleven of volledig gerepareerd.</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {damages.map((d) => (
                        <div
                          key={d.id}
                          className="bg-neutral-900/70 border border-neutral-800 rounded-sm p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-rose-400 bg-rose-950/60 border border-rose-800 px-2 py-0.5 rounded-md">
                              {d.herstelstatus}
                            </span>
                            <span className="text-neutral-400">{d.datum}</span>
                          </div>
                          <p className="text-xs text-neutral-300 leading-relaxed">
                            {d.omschrijving}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 4. Verhalen */}
              {(historieSubFilter === 'alle' || historieSubFilter === 'verhalen') && (
                <div className="space-y-3 pt-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300 flex items-center gap-2">
                    <BookOpen className="w-4 h-4" />
                    <span>Persoonlijke Verhalen & Anekdotes ({stories.length})</span>
                  </h3>
                  {stories.length === 0 ? (
                    <p className="text-xs text-neutral-500 italic">Nog geen verhalen gedeeld.</p>
                  ) : (
                    <div className="space-y-4">
                      {stories.map((story) => (
                        <div
                          key={story.id}
                          className="bg-neutral-900/80 border border-neutral-800 rounded-sm p-6 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <h4 className="text-base font-bold text-white text-sky-300">
                              {story.titel}
                            </h4>
                            <span className="text-xs text-neutral-400 font-mono">
                              {story.periode || story.datum}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed italic border-l-2 border-sky-400/40 pl-4 py-1 whitespace-pre-line">
                            &ldquo;{story.tekst}&rdquo;
                          </p>
                          <div className="text-[11px] text-neutral-400 text-right pt-2 border-t border-neutral-800">
                            Geschreven door: <strong className="text-neutral-200">{story.auteur}</strong>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 5. Documenten / RDW Voertuiggegevens */}
              {(historieSubFilter === 'alle' || historieSubFilter === 'documenten') && (
                <div className="space-y-3 pt-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-blue-400 flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    <span>RDW Voertuigregister Specificaties</span>
                  </h3>
                  <div className="bg-neutral-900/70 border border-neutral-800 rounded-sm p-5">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 text-xs">
                      <div>
                        <span className="text-neutral-500 block">Eerste toelating NL</span>
                        <strong className="text-white">{car.rdwGegevens.datumEersteToelating}</strong>
                      </div>
                      <div>
                        <span className="text-neutral-500 block">Cilinders / Inhoud</span>
                        <strong className="text-white">
                          {car.rdwGegevens.aantalCilinders} cil. ({car.rdwGegevens.cilinderinhoud})
                        </strong>
                      </div>
                      <div>
                        <span className="text-neutral-500 block">Vermogen</span>
                        <strong className="text-white">
                          {car.rdwGegevens.vermogenKw} kW ({car.rdwGegevens.vermogenPk} pk)
                        </strong>
                      </div>
                      <div>
                        <span className="text-neutral-500 block">Massa rijklaar</span>
                        <strong className="text-white">{car.rdwGegevens.massaRijklaar} kg</strong>
                      </div>
                      <div>
                        <span className="text-neutral-500 block">Inrichting</span>
                        <strong className="text-white">{car.rdwGegevens.inrichting}</strong>
                      </div>
                      <div>
                        <span className="text-neutral-500 block">Handelsbenaming</span>
                        <strong className="text-white">{car.rdwGegevens.handelsbenaming}</strong>
                      </div>
                      <div>
                        <span className="text-neutral-500 block">Aantal deuren</span>
                        <strong className="text-white">{car.rdwGegevens.aantalDeuren} deuren</strong>
                      </div>
                      <div>
                        <span className="text-neutral-500 block">Wielbasis</span>
                        <strong className="text-white">{car.rdwGegevens.wielbasis} cm</strong>
                      </div>
                      <div>
                        <span className="text-neutral-500 block">RDW Registratiekleur</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
                            style={{ backgroundColor: car.kleurcode || '#94a3b8' }}
                          />
                          <strong className="text-white">
                            {car.rdwKleur || 'Niet geregistreerd'}
                          </strong>
                        </div>
                      </div>
                      <div>
                        <span className="text-neutral-500 block">Volvo Fabriekskleur</span>
                        <strong className="text-white">{car.kleur}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <ClaimVolvoModal
        kenteken={car.kenteken}
        isOpen={isClaimModalOpen}
        onClose={() => setIsClaimModalOpen(false)}
        onSuccess={loadData}
      />

      <AddContributionModal
        kenteken={car.kenteken}
        isOpen={isContributionModalOpen}
        onClose={() => setIsContributionModalOpen(false)}
        onSuccess={loadData}
      />

      {/* Foto Zoom Modal */}
      {selectedPhoto && (
        <div
          onClick={() => setSelectedPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-neutral-900 border border-neutral-800 rounded-sm max-w-3xl w-full overflow-hidden space-y-4 p-4 text-neutral-100"
          >
            <div className="relative h-80 sm:h-96 w-full rounded-sm overflow-hidden bg-black">
              <Image
                src={selectedPhoto.url}
                alt={selectedPhoto.titel}
                fill
                sizes="(max-width: 1024px) 100vw, 800px"
                className="object-contain"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">{selectedPhoto.titel}</h3>
                <span className="text-xs text-sky-300 font-mono font-bold">
                  {selectedPhoto.jaar}
                </span>
              </div>
              <p className="text-xs text-neutral-300 leading-relaxed">
                {selectedPhoto.omschrijving}
              </p>
              <div className="text-[11px] text-neutral-500 pt-2 flex items-center justify-between">
                <span>Toegevoegd door: {selectedPhoto.toegevoegdDoor}</span>
                <button
                  onClick={() => setSelectedPhoto(null)}
                  className="text-xs text-neutral-400 hover:text-white"
                >
                  Sluiten
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AutoDetailPage({
  params
}: {
  params: Promise<{ kenteken: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center p-12 text-neutral-400">
          <div className="text-center space-y-3">
            <div className="w-10 h-10 border-2 border-sky-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm">Archief raadplegen...</p>
          </div>
        </div>
      }
    >
      <AutoDetailContent params={params} />
    </Suspense>
  );
}
