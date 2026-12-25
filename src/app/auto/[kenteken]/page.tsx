'use client';

import React, { useState, useEffect, use, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { X, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import type { RdwApkInspectionItem } from '@/app/api/rdw/[kenteken]/apk/route';
import { VolvoStore } from '@/lib/store';
import {
  VolvoCar,
  TimelineEvent,
  FotoItem,
  EigenaarRecord,
  OnderhoudRecord,
  ModificatieRecord,
  SchadeRecord,
  VerhaalRecord,
  ProjectMelding,
  SloopMelding,
} from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { HistorieScoreMeter } from '@/components/HistorieScoreMeter';
import { ClaimVolvoModal } from '@/components/ClaimVolvoModal';
import { AddContributionModal } from '@/components/AddContributionModal';
import { ReportScrappedModal } from '@/components/ReportScrappedModal';
import { ReportProjectModal } from '@/components/ReportProjectModal';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';
import { ClaimSlotPreset, resolveOwnerSlots } from '@/utils/ownerSlots';
import {
  formatPublicAuthorName,
  formatPublicTimelineDescription,
  formatPublicTimelineTitle,
} from '@/utils/privacy';
import { useLanguage } from '@/i18n/LanguageContext';
import { useAuthModal } from '@/components/AuthModalContext';

type TabType = 'fotos' | 'tijdlijn' | 'eigenaren' | 'historie';
type HistorieSubFilter =
  | 'alle'
  | 'onderhoud'
  | 'modificatie'
  | 'schade'
  | 'verhalen'
  | 'documenten';

function AutoDetailContent({
  params,
}: {
  params: Promise<{ kenteken: string }>;
}) {
  const resolvedParams = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, tr, tVal } = useLanguage();
  const { openAuthModal } = useAuthModal();
  const numLocale = lang === 'en' ? 'en-GB' : 'nl-NL';
  const rawKenteken = resolvedParams.kenteken;
  const clean = cleanKenteken(rawKenteken);

  const eventTypeLabel: Record<TimelineEvent['type'], string> = {
    levering: tr('Levering', 'Delivery'),
    eigenaar: tr('Eigendom', 'Ownership'),
    onderhoud: tr('Onderhoud', 'Maintenance'),
    modificatie: tr('Modificatie', 'Modification'),
    schade: tr('Schade', 'Damage'),
    verhaal: tr('Verhaal', 'Story'),
    foto: tr('Foto', 'Photo'),
    project: tr('Projectauto', 'Project car'),
    sloop: tr('Gesloopt', 'Scrapped'),
  };

  const initialTabParam = searchParams.get('tab');
  const initialTab: TabType =
    initialTabParam === 'tijdlijn' ||
    initialTabParam === 'eigenaren' ||
    initialTabParam === 'historie' ||
    initialTabParam === 'fotos'
      ? initialTabParam
      : 'fotos';

  const [car, setCar] = useState<VolvoCar | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [photos, setPhotos] = useState<FotoItem[]>([]);
  const [owners, setOwners] = useState<EigenaarRecord[]>([]);
  const [maintenance, setMaintenance] = useState<OnderhoudRecord[]>([]);
  const [mods, setMods] = useState<ModificatieRecord[]>([]);
  const [damages, setDamages] = useState<SchadeRecord[]>([]);
  const [stories, setStories] = useState<VerhaalRecord[]>([]);
  const [scrappedInfo, setScrappedInfo] = useState<SloopMelding | null>(null);
  const [projectInfo, setProjectInfo] = useState<ProjectMelding | null>(null);
  const [apkInspections, setApkInspections] = useState<RdwApkInspectionItem[]>([]);
  const [coverSavedNotice, setCoverSavedNotice] = useState(false);

  const initialFilterParam = searchParams.get('filter');
  const initialHistorieFilter: HistorieSubFilter =
    initialFilterParam === 'onderhoud' ||
    initialFilterParam === 'modificatie' ||
    initialFilterParam === 'schade' ||
    initialFilterParam === 'verhalen' ||
    initialFilterParam === 'documenten' ||
    initialFilterParam === 'alle'
      ? initialFilterParam
      : 'alle';

  const [isFollowing, setIsFollowing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [historieSubFilter, setHistorieSubFilter] =
    useState<HistorieSubFilter>(initialHistorieFilter);

  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [claimModalMode, setClaimModalMode] = useState<'claim' | 'verify_only'>('claim');
  const [claimPreset, setClaimPreset] = useState<ClaimSlotPreset | null>(null);
  const [isContributionModalOpen, setIsContributionModalOpen] = useState(false);
  const [isScrapModalOpen, setIsScrapModalOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);

  const [selectedPhoto, setSelectedPhoto] = useState<FotoItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);
  const [isUnsupportedPlatform, setIsUnsupportedPlatform] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const ensureSignedIn = (onSignedIn?: () => void): boolean => {
    if (VolvoStore.getCurrentUser()) return true;
    openAuthModal({ onSuccess: onSignedIn });
    return false;
  };

  const openClaimModal = (preset: ClaimSlotPreset | null = null) => {
    if (
      !ensureSignedIn(() => {
        setClaimModalMode('claim');
        setClaimPreset(preset);
        setIsClaimModalOpen(true);
      })
    ) {
      return;
    }
    setClaimModalMode('claim');
    setClaimPreset(preset);
    setIsClaimModalOpen(true);
  };

  const openSpecsCheckModal = () => {
    if (
      !ensureSignedIn(() => {
        setClaimModalMode('verify_only');
        setClaimPreset(null);
        setIsClaimModalOpen(true);
      })
    ) {
      return;
    }
    setClaimModalMode('verify_only');
    setClaimPreset(null);
    setIsClaimModalOpen(true);
  };

  const openContributionModal = () => {
    if (!ensureSignedIn(() => setIsContributionModalOpen(true))) return;
    setIsContributionModalOpen(true);
  };

  const openProjectModal = () => {
    if (!ensureSignedIn(() => setIsProjectModalOpen(true))) return;
    setIsProjectModalOpen(true);
  };

  const openScrapModal = () => {
    if (!ensureSignedIn(() => setIsScrapModalOpen(true))) return;
    setIsScrapModalOpen(true);
  };

  const loadData = async () => {
    setIsLoading(true);
    setNotFoundError(null);
    setIsUnsupportedPlatform(false);

    await VolvoStore.syncFromCloud().catch(() => {});

    let existingCar = VolvoStore.getCar(clean);

    if (!existingCar) {
      try {
        const res = await fetch(`/api/rdw/${clean}`);
        const data = await res.json();
        if (res.ok && data.car) {
          VolvoStore.saveCar(data.car);
          existingCar = data.car;
        } else {
          if (res.status === 422) {
            setIsUnsupportedPlatform(true);
          }
          setNotFoundError(
            data.error ||
              tr(
                `Geen RDW-gegevens gevonden voor kenteken ${formatKenteken(clean)}.`,
                `No RDW data found for license plate ${formatKenteken(clean)}.`
              )
          );
          setIsLoading(false);
          return;
        }
      } catch {
        setNotFoundError(
          tr('Kon voertuigarchief niet laden.', 'Could not load vehicle archive.')
        );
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
      setScrappedInfo(VolvoStore.getScrappedRecord(existingCar.kenteken));
      setProjectInfo(VolvoStore.getProjectRecord(existingCar.kenteken));
      setIsFollowing(VolvoStore.isFollowing(existingCar.kenteken));
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadData();
    if (clean && clean.length >= 4 && clean.length <= 8) {
      fetch(`/api/rdw/${encodeURIComponent(clean)}/apk`)
        .then((res) => (res.ok ? res.json() : { inspections: [] }))
        .then((json: { inspections?: RdwApkInspectionItem[] }) => {
          setApkInspections(Array.isArray(json.inspections) ? json.inspections : []);
        })
        .catch(() => {});
    }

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
          setScrappedInfo(VolvoStore.getScrappedRecord(updatedCar.kenteken));
          setProjectInfo(VolvoStore.getProjectRecord(updatedCar.kenteken));
          setIsFollowing(VolvoStore.isFollowing(updatedCar.kenteken));
        }
      }
    };

    window.addEventListener('p80legacy_storage_updated', handleUpdate);
    return () => window.removeEventListener('p80legacy_storage_updated', handleUpdate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clean]);

  // Toetsenbordnavigatie (pijltjes & Escape) in de fotolightbox
  useEffect(() => {
    if (!selectedPhoto) return;
    const orderedGalleryPhotos = Object.keys(
      photos.reduce((acc, p) => {
        const y = p.jaar || (car?.bouwjaar ?? 1998);
        if (!acc[y]) acc[y] = [];
        acc[y].push(p);
        return acc;
      }, {} as Record<number, FotoItem[]>)
    )
      .map(Number)
      .sort((a, b) => b - a)
      .flatMap((y) => photos.filter((p) => (p.jaar || (car?.bouwjaar ?? 1998)) === y));

    const curIdx = orderedGalleryPhotos.findIndex((p) => p.id === selectedPhoto.id);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedPhoto(null);
      } else if (e.key === 'ArrowRight' && curIdx >= 0 && orderedGalleryPhotos.length > 1) {
        const nextIdx = (curIdx + 1) % orderedGalleryPhotos.length;
        setSelectedPhoto(orderedGalleryPhotos[nextIdx]);
        setCoverSavedNotice(false);
      } else if (e.key === 'ArrowLeft' && curIdx >= 0 && orderedGalleryPhotos.length > 1) {
        const prevIdx = (curIdx - 1 + orderedGalleryPhotos.length) % orderedGalleryPhotos.length;
        setSelectedPhoto(orderedGalleryPhotos[prevIdx]);
        setCoverSavedNotice(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPhoto, photos, car]);

  const handleToggleFollow = () => {
    if (!car) return;
    if (
      !ensureSignedIn(() => {
        const nextState = VolvoStore.toggleFollow(car.kenteken);
        setIsFollowing(nextState);
      })
    ) {
      return;
    }
    const newState = VolvoStore.toggleFollow(car.kenteken);
    setIsFollowing(newState);
  };

  const handleShare = async () => {
    if (typeof window === 'undefined' || !car) return;
    const shareUrl = window.location.href;
    const shareTitle = `Volvo ${car.model} ${car.uitvoering} (${car.kenteken}) · P80 Legacy`;
    const shareText = tr(
      `Bekijk de foto's, tijdlijn en historie van deze Volvo ${car.model} (${car.kenteken}) op P80 Legacy.`,
      `Explore the photos, timeline and history of this Volvo ${car.model} (${car.kenteken}) on P80 Legacy.`
    );

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-16 text-sm text-neutral-500">
        {tr(
          `Archief raadplegen voor ${formatKenteken(clean)}...`,
          `Consulting archive for ${formatKenteken(clean)}...`
        )}
      </div>
    );
  }

  if (notFoundError || !car) {
    const isValidPlateFormat = clean.length >= 4 && clean.length <= 8;
    return (
      <div className="flex-1 max-w-xl mx-auto px-4 py-16 sm:py-20 text-center space-y-8">
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
            {isUnsupportedPlatform
              ? tr('Geen P80-onderstel', 'Non-P80 Platform')
              : tr('Niet actief in RDW', 'Not active in RDW')}
          </div>
          <h1 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
            {isUnsupportedPlatform
              ? tr(
                  `${formatKenteken(clean)} hoort niet bij de P80-generatie`,
                  `${formatKenteken(clean)} is not a P80 generation Volvo`
                )
              : tr(
                  `${formatKenteken(clean)} staat niet meer actief in het RDW-register`,
                  `${formatKenteken(clean)} is no longer active in RDW records`
                )}
          </h1>
          <p className="text-sm text-neutral-400 leading-relaxed max-w-md mx-auto">
            {isUnsupportedPlatform && notFoundError
              ? notFoundError
              : tr(
                  'Dit kenteken is niet meer vindbaar in de openbare RDW-database. Dit gebeurt zodra een auto definitief is afgemeld als gesloopt, gedemonteerd of geëxporteerd.',
                  'This license plate is no longer found in public RDW Open Data. This happens once a vehicle has been permanently deregistered as scrapped, dismantled or exported.'
                )}
          </p>
        </div>

        {isValidPlateFormat && !isUnsupportedPlatform && (
          <div className="border border-neutral-800 bg-neutral-900/40 p-6 rounded-sm space-y-4 text-left">
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-300 font-medium">
                {tr('Geschiedenis bewaren in P80 Legacy', 'Preserve vehicle history')}
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {tr(
                  'Is deze Volvo gesloopt of was dit ooit jouw P80? Leg hem hier vast in het archief, zodat eerdere foto’s, herinneringen en oud-eigenaren bewaard blijven.',
                  'Was this Volvo scrapped or did you once own it? Record it here in the archive so period photos, memories and former owners are preserved.'
                )}
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={openScrapModal}
                className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2.5 rounded-sm text-xs transition-colors flex items-center justify-center gap-2"
              >
                <span>
                  {tr(
                    'Leg deze gesloopte Volvo vast in het archief',
                    'Record this scrapped Volvo in the archive'
                  )}
                </span>
              </button>
            </div>
          </div>
        )}

        <div className="pt-2 flex justify-center gap-3 text-xs">
          <Link
            href="/register"
            className="border border-neutral-800 hover:border-neutral-600 text-neutral-300 px-4 py-2 rounded-sm transition-colors"
          >
            {tr('Overlevingsregister', 'Survival Register')}
          </Link>
          <Link
            href="/zoeken"
            className="border border-neutral-800 hover:border-neutral-600 text-neutral-300 px-4 py-2 rounded-sm transition-colors"
          >
            {tr('Ander kenteken zoeken', 'Search another plate')}
          </Link>
        </div>

        <ReportScrappedModal
          isOpen={isScrapModalOpen}
          onClose={() => setIsScrapModalOpen(false)}
          onSuccess={loadData}
          initialVehicle={{
            kenteken: formatKenteken(clean),
            model: 'V70',
            handelsbenaming: `Volvo V70 (${formatKenteken(clean)})`,
            bouwjaar: 1999,
            apkIsGeldig: false,
          }}
        />
      </div>
    );
  }

  const photosByYear = photos.reduce((acc, photo) => {
    const year = photo.jaar || car.bouwjaar;
    if (!acc[year]) acc[year] = [];
    acc[year].push(photo);
    return acc;
  }, {} as Record<number, FotoItem[]>);

  const sortedPhotoYears = Object.keys(photosByYear)
    .map(Number)
    .sort((a, b) => b - a);

  const orderedGalleryPhotos = sortedPhotoYears.flatMap((y) => photosByYear[y]);
  const heroPhotoUrl =
    car.heroImage && (photos.some((p) => p.url === car.heroImage) || photos.length === 0)
      ? car.heroImage
      : photos[0]?.url || car.heroImage;
  const historieTotal =
    maintenance.length + mods.length + damages.length + stories.length + apkInspections.length;

  const tabs: { id: TabType; label: string; count?: number }[] = [
    { id: 'fotos', label: tr("Foto's", 'Photos'), count: photos.length },
    { id: 'tijdlijn', label: tr('Tijdlijn', 'Timeline'), count: timeline.length },
    { id: 'eigenaren', label: tr('Eigenaren', 'Owners'), count: owners.length },
    { id: 'historie', label: tr('Historie & RDW', 'History & RDW'), count: historieTotal },
  ];

  return (
    <div className="flex-1 flex flex-col pb-20">
      {/* 1. Foto-banner */}
      {heroPhotoUrl ? (
        <div className="relative h-72 sm:h-[440px] w-full overflow-hidden bg-neutral-950 border-b border-neutral-800">
          <Image
            src={heroPhotoUrl}
            alt={`Volvo ${car.model} ${car.uitvoering} (${car.kenteken})`}
            fill
            unoptimized
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />
          <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-10">
            <button
              type="button"
              onClick={handleShare}
              className="bg-neutral-950/80 border border-neutral-800 hover:border-neutral-600 text-neutral-200 hover:text-white px-3 py-1.5 rounded-sm text-xs transition-colors"
            >
              {copiedLink
                ? tr('Link gekopieerd', 'Link copied')
                : tr('Deel link', 'Share link')}
            </button>
          </div>
        </div>
      ) : (
        <div className="border-b border-neutral-900 bg-neutral-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4 text-xs text-neutral-500">
            <span>
              {tr(
                `Nog geen foto van ${car.kenteken} in het archief.`,
                `No photo of ${car.kenteken} in the archive yet.`
              )}
            </span>
            <button
              type="button"
              onClick={handleShare}
              className="text-neutral-400 hover:text-white transition-colors"
            >
              {copiedLink
                ? tr('Link gekopieerd', 'Link copied')
                : tr('Deel link', 'Share link')}
            </button>
          </div>
        </div>
      )}

      {/* 2. Redactioneel Voertuigpaspoort */}
      <section className="border-b border-neutral-800 bg-neutral-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <KentekenBadge kenteken={car.kenteken} size="md" />
                <span className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                  Volvo {car.model} · {car.generatie} · {car.bouwjaar}
                  {car.specialeEditie && car.specialeEditie !== 'Classic'
                    ? ` · ${car.specialeEditie}`
                    : ''}
                  {car.specsGeverifieerdDoorEigenaar
                    ? ` · ${tr('Gegevens bevestigd', 'Specs verified')}`
                    : ''}
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-light tracking-tight text-white">
                Volvo {car.model} {tVal(car.uitvoering)}
              </h1>

              <p className="text-sm text-neutral-400 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span>{tVal(car.motor)}</span>
                <span className="text-neutral-600">·</span>
                <span>{tVal(car.brandstof)}</span>
                {car.transmissie !== 'Niet geregistreerd' && (
                  <>
                    <span className="text-neutral-600">·</span>
                    <span>{tVal(car.transmissie)}</span>
                  </>
                )}
                <span className="text-neutral-600">·</span>
                <span>{car.aandrijving}</span>
                <span className="text-neutral-600">·</span>
                <span className="inline-flex items-center gap-1.5 text-neutral-300">
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: car.kleurcode || '#94a3b8' }}
                  />
                  <span>{tVal(car.kleur)}</span>
                </span>
              </p>
            </div>

            {/* Actieknoppen */}
            <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
              <button
                type="button"
                onClick={openContributionModal}
                className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2.5 rounded-sm transition-colors"
              >
                {tr('Bijdrage toevoegen', 'Add contribution')}
              </button>

              <button
                type="button"
                onClick={() =>
                  openClaimModal({
                    slotType: 'huidig',
                    slotLabel: tr('Huidige eigenaar', 'Current owner'),
                    periode: car.rdwGegevens.datumTenaamstelling
                      ? `${car.rdwGegevens.datumTenaamstelling} - ${
                          lang === 'en' ? 'present' : 'heden'
                        }`
                      : `${car.bouwjaar} - ${lang === 'en' ? 'present' : 'heden'}`,
                    isHuidig: true,
                  })
                }
                className="border border-neutral-800 hover:border-neutral-600 text-neutral-200 hover:text-white px-4 py-2.5 rounded-sm transition-colors"
              >
                {tr('Meld je als eigenaar', 'Register as owner')}
              </button>

              {!car.isRdwRegisterOnly && (
                <button
                  type="button"
                  onClick={openSpecsCheckModal}
                  className="border border-neutral-800 hover:border-neutral-600 text-neutral-300 hover:text-white px-3.5 py-2.5 rounded-sm transition-colors"
                >
                  {car.specsGeverifieerdDoorEigenaar
                    ? tr('Gegevens wijzigen', 'Edit specs')
                    : tr('Gegevens controleren', 'Verify specs')}
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleFollow}
                className={`border px-4 py-2.5 rounded-sm transition-colors tabular-nums ${
                  isFollowing
                    ? 'border-white text-white'
                    : 'border-neutral-800 hover:border-neutral-600 text-neutral-300 hover:text-white'
                }`}
              >
                {isFollowing
                  ? `${tr('Volgend', 'Following')} (${car.volgersAantal})`
                  : `${tr('Volgen', 'Follow')} (${car.volgersAantal})`}
              </button>

              {!car.apkIsGeldig && !scrappedInfo && (
                <button
                  type="button"
                  onClick={openProjectModal}
                  className="border border-neutral-800 hover:border-neutral-600 text-neutral-300 hover:text-white px-3.5 py-2.5 rounded-sm transition-colors"
                >
                  {projectInfo
                    ? tr('Projectstatus wijzigen', 'Update project status')
                    : tr('Projectauto melden', 'Report project car')}
                </button>
              )}

              {!scrappedInfo && (!projectInfo || VolvoStore.isProjectOwner(car.kenteken)) && (
                <button
                  type="button"
                  onClick={openScrapModal}
                  className="border border-neutral-800 hover:border-neutral-600 text-neutral-400 hover:text-white px-3.5 py-2.5 rounded-sm transition-colors"
                >
                  {tr('Gesloopt melden', 'Report scrapped')}
                </button>
              )}
            </div>
          </div>

          {/* Statusmelding bij actieve projectauto zonder geldige APK */}
          {projectInfo && !car.apkIsGeldig && !scrappedInfo && (
            <div className="border border-amber-900/60 bg-amber-950/15 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div className="space-y-1">
                <div className="text-amber-200 font-medium flex flex-wrap items-center gap-2">
                  <span>
                    {tr(
                      'Projectauto in herstel — Wordt aan gewerkt om weer op de weg te krijgen',
                      'Project car in restoration — Being worked on to return to the road'
                    )}
                  </span>
                  {projectInfo.streefjaar && (
                    <span className="text-amber-300 font-normal">
                      · {tr('Streefjaar APK', 'Target MOT')}: {projectInfo.streefjaar}
                    </span>
                  )}
                  {!VolvoStore.isProjectOwner(car.kenteken) && (
                    <span className="text-neutral-400 font-normal">
                      · {tr('🔒 Beveiligd tegen sloopmelding', '🔒 Protected against scrap reports')}
                    </span>
                  )}
                </div>
                <p className="text-neutral-300 leading-relaxed">
                  {tr('Huidige fase', 'Current stage')}: {tVal(projectInfo.fase)} (
                  {tr('gemeld door', 'reported by')} {formatPublicAuthorName(projectInfo.gemeldDoor)}
                  {projectInfo.datum ? ` · ${projectInfo.datum}` : ''}).
                  {projectInfo.toelichting ? ` "${projectInfo.toelichting}"` : ''}
                </p>
              </div>
              {VolvoStore.isProjectOwner(car.kenteken) && (
                <button
                  type="button"
                  onClick={openProjectModal}
                  className="border border-amber-800/70 hover:border-amber-500 text-amber-200 px-3.5 py-2 rounded-sm shrink-0 self-start sm:self-auto transition-colors"
                >
                  {tr('Fase bijwerken', 'Update stage')}
                </button>
              )}
            </div>
          )}

          {/* Statusmelding bij gesloopte auto */}
          {scrappedInfo && (
            <div className="border border-rose-900/70 bg-rose-950/20 px-5 py-4 text-xs space-y-1">
              <div className="text-rose-200 font-medium">
                {tr(
                  `Gesloopt / Gedemonteerd (${scrappedInfo.jaar}) — Afgestreept uit het Overlevingsregister`,
                  `Scrapped / Dismantled (${scrappedInfo.jaar}) — Deducted from the Survival Register`
                )}
              </div>
              <p className="text-neutral-400 leading-relaxed">
                {tr('Reden', 'Reason')}: {tVal(scrappedInfo.reden)} (
                {tr('gemeld door', 'reported by')} {formatPublicAuthorName(scrappedInfo.gemeldDoor)}).
                {scrappedInfo.toelichting ? ` "${scrappedInfo.toelichting}"` : ''}{' '}
                {tr(
                  'Het digitale archief blijft hier bewaard.',
                  'Its digital archive remains preserved here.'
                )}
              </p>
            </div>
          )}

          {/* Statusmelding bij nog niet geclaimd RDW-voertuig */}
          {car.isRdwRegisterOnly && !scrappedInfo && (
            <div className="border border-neutral-800 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div className="space-y-0.5">
                <div className="text-white font-medium">
                  {tr(
                    'De geschiedenis van deze Volvo is nog leeg',
                    'The history of this Volvo is still empty'
                  )}
                </div>
                <p className="text-neutral-400">
                  {tr(
                    'Deze auto staat geregistreerd via RDW Open Data, maar het persoonlijke verhaal ontbreekt nog. Heb jij deze auto gereden of rijd je hem nu?',
                    'This car is registered via Dutch RDW Open Data, but its personal story is still missing. Have you driven or owned this car?'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openClaimModal({
                    slotType: 'huidig',
                    slotLabel: tr('Huidige eigenaar', 'Current owner'),
                    periode: car.rdwGegevens.datumTenaamstelling
                      ? `${car.rdwGegevens.datumTenaamstelling} - ${
                          lang === 'en' ? 'present' : 'heden'
                        }`
                      : `${car.bouwjaar} - ${lang === 'en' ? 'present' : 'heden'}`,
                    isHuidig: true,
                  })
                }
                className="border border-neutral-700 hover:border-white text-white px-4 py-2 rounded-sm shrink-0 self-start sm:self-auto transition-colors"
              >
                {tr('Meld je als eigenaar', 'Register as owner')}
              </button>
            </div>
          )}

          {/* Kerngegevens in 1px raster */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-neutral-800">
            <div className="border-r border-b border-neutral-800 p-5">
              <HistorieScoreMeter score={car.historieScore} size="md" />
            </div>

            <div className="border-r border-b border-neutral-800 p-5 flex flex-col justify-between space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                {tr('APK & RDW', 'MOT & RDW')}
              </div>
              <div>
                <div className="text-base text-white">{tVal(car.apkStatus)}</div>
                <div className="text-xs text-neutral-500 mt-1">
                  {tr('Tellerstand', 'Odometer')}: {tVal(car.tellerstandOordeel)}
                </div>
              </div>
            </div>

            <div className="border-r border-b border-neutral-800 p-5 flex flex-col justify-between space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                {tr('Eigenaren', 'Owners')}
              </div>
              <div>
                <div className="text-2xl font-light text-white tabular-nums">
                  {car.statistieken.bekendeEigenaren}
                </div>
                <div className="text-xs text-neutral-500 mt-1">
                  {tr('Huidig sinds', 'Current since')}{' '}
                  {car.rdwGegevens.datumTenaamstelling || tr('onbekend', 'unknown')}
                </div>
              </div>
            </div>

            <div className="border-r border-b border-neutral-800 p-5 flex flex-col justify-between space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                {tr('Archief', 'Archive')}
              </div>
              <div>
                <div className="text-2xl font-light text-white tabular-nums">
                  {photos.length}{' '}
                  {photos.length === 1 ? tr('foto', 'photo') : tr("foto's", 'photos')}
                </div>
                <div className="text-xs text-neutral-500 mt-1 tabular-nums">
                  {maintenance.length} {tr('onderhoud', 'maintenance')} · {stories.length}{' '}
                  {stories.length === 1 ? tr('verhaal', 'story') : tr('verhalen', 'stories')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Navigatie-tabs & Inhoud */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 flex-1 w-full space-y-10">
        <div className="border-b border-neutral-800 flex gap-8 overflow-x-auto text-sm">
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`relative pb-3.5 shrink-0 transition-colors ${
                  active ? 'text-white' : 'text-neutral-400 hover:text-white'
                }`}
              >
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span className="ml-2 text-xs text-neutral-500 tabular-nums">({t.count})</span>
                )}
                {active && <span className="absolute left-0 right-0 bottom-0 h-px bg-white" />}
              </button>
            );
          })}
        </div>

        {/* TAB 1: FOTO'S (STANDAARD EERSTE TAB VAN LINKS NAAR RECHTS) */}
        {activeTab === 'fotos' && (
          <section className="space-y-10">
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                  {tr('Beeldarchief', 'Photo Archive')}
                </div>
                <h2 className="text-2xl font-light tracking-tight text-white">
                  {tr("Foto's per jaartal", 'Photos by year')}
                </h2>
              </div>
              <button
                type="button"
                onClick={openContributionModal}
                className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs transition-colors"
              >
                {tr('Foto toevoegen', 'Add photo')}
              </button>
            </div>

            {photos.length === 0 ? (
              <p className="py-10 border-y border-neutral-800 text-sm text-neutral-500">
                {tr(
                  `Nog geen foto's van ${car.kenteken} toegevoegd aan het archief.`,
                  `No photos of ${car.kenteken} added to the archive yet.`
                )}
              </p>
            ) : (
              <div className="space-y-12">
                {sortedPhotoYears.map((year) => (
                  <div key={year} className="space-y-5">
                    <div className="flex items-baseline gap-3 border-b border-neutral-800 pb-3">
                      <span className="text-xl font-light text-white tabular-nums">{year}</span>
                      <span className="text-xs text-neutral-500 tabular-nums">
                        {photosByYear[year].length}{' '}
                        {photosByYear[year].length === 1
                          ? tr('foto', 'photo')
                          : tr("foto's", 'photos')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
                      {photosByYear[year].map((photo) => (
                        <div
                          key={photo.id}
                          onClick={() => setSelectedPhoto(photo)}
                          className="group cursor-pointer space-y-3"
                        >
                          <div className="relative aspect-[16/10] w-full bg-neutral-900 overflow-hidden">
                            <Image
                              src={photo.url}
                              alt={photo.titel || `Volvo ${car.model}`}
                              fill
                              unoptimized
                              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                              className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                            />
                          </div>

                          <div className="space-y-1.5">
                            {photo.omschrijving ? (
                              <p className="text-xs text-neutral-300 line-clamp-2 leading-relaxed">
                                {photo.omschrijving}
                              </p>
                            ) : null}
                            <div className="text-[11px] text-neutral-500">
                              {formatPublicAuthorName(photo.toegevoegdDoor)} · {tVal(photo.datum)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: TIJDLIJN */}
        {activeTab === 'tijdlijn' && (
          <section className="space-y-6">
            {timeline.length === 0 ? (
              <div className="py-12 border-b border-neutral-800 text-sm text-neutral-500 flex items-center justify-between gap-4">
                <span>
                  {tr(
                    'Nog geen gebeurtenissen vastgelegd op de tijdlijn.',
                    'No events recorded on the timeline yet.'
                  )}
                </span>
                <button
                  type="button"
                  onClick={openContributionModal}
                  className="text-xs text-white border-b border-white/60 hover:border-white pb-0.5"
                >
                  {tr('Eerste hoofdstuk toevoegen', 'Add first chapter')}
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-neutral-800 border-b border-neutral-800">
                {timeline.map((event) => {
                  const eventPhotoUrl = event.afbeeldingen?.[0];
                  return (
                    <li
                      key={event.id}
                      className="grid grid-cols-1 md:grid-cols-12 gap-x-8 gap-y-3 py-6"
                    >
                      <div className="md:col-span-3 space-y-1">
                        <div className="text-lg font-light text-white tabular-nums">{event.jaar}</div>
                        <div className="text-xs text-neutral-500">{tVal(event.datum)}</div>
                        <div className="text-[11px] uppercase tracking-[0.14em] text-neutral-500 pt-1">
                          {eventTypeLabel[event.type]}
                        </div>
                      </div>

                      <div className="md:col-span-9 flex flex-col sm:flex-row items-start justify-between gap-5">
                        <div className="space-y-2 flex-1 min-w-0">
                          <h3 className="text-base text-white">
                            {formatPublicTimelineTitle(event.titel)}
                          </h3>
                          <p className="text-sm text-neutral-400 leading-relaxed max-w-2xl">
                            {formatPublicTimelineDescription(event.omschrijving, event.type)}
                          </p>
                          <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                            <span>
                              {tr('Door', 'By')} {formatPublicAuthorName(event.auteur)}
                            </span>
                            {typeof event.kilometerstand === 'number' && (
                              <span className="tabular-nums">
                                · {event.kilometerstand.toLocaleString(numLocale)} km
                              </span>
                            )}
                          </div>
                        </div>

                        {eventPhotoUrl && (
                          <div
                            onClick={() =>
                              setSelectedPhoto({
                                id: `ev-${event.id}`,
                                carKenteken: event.carKenteken,
                                jaar: event.jaar,
                                datum: event.datum,
                                titel: event.titel,
                                omschrijving: event.omschrijving,
                                url: eventPhotoUrl,
                                toegevoegdDoor: event.auteur,
                                tijdperk: `${event.jaar}`,
                              })
                            }
                            className="cursor-pointer shrink-0 group/thumb relative w-24 h-16 sm:w-28 sm:h-20 bg-neutral-900 border border-neutral-800 hover:border-neutral-500 overflow-hidden rounded-sm transition-colors"
                            title={tr('Klik om foto groot te bekijken', 'Click to view photo enlarged')}
                          >
                            <Image
                              src={eventPhotoUrl}
                              alt={event.titel}
                              fill
                              unoptimized
                              sizes="120px"
                              className="object-cover group-hover/thumb:scale-105 transition-transform duration-300"
                            />
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* TAB 3: EIGENAREN & RDW TIJDSLOTS */}
        {activeTab === 'eigenaren' &&
          (() => {
            const ownerSlots = resolveOwnerSlots(car.rdwGegevens, owners, lang);

            const renderClaimedCard = (
              owner: EigenaarRecord,
              roleBadge: string,
              rdwNote?: string
            ) => (
              <div
                key={owner.id}
                className="border border-neutral-800 p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="uppercase tracking-[0.14em] text-neutral-400">{roleBadge}</span>
                  </div>

                  <h3 className="text-lg font-light text-white">{formatPublicAuthorName(owner.naam)}</h3>

                  <div className="text-xs text-neutral-300 font-mono">{tVal(owner.periode)}</div>
                  {rdwNote && <div className="text-xs text-neutral-500">{rdwNote}</div>}

                  {owner.opmerking && (
                    <p className="text-xs text-neutral-400 leading-relaxed pt-2 border-t border-neutral-800/80">
                      {owner.opmerking}
                    </p>
                  )}
                </div>

                <div className="text-xs text-neutral-500 tabular-nums">
                  {owner.bijdragenAantal}{' '}
                  {owner.bijdragenAantal === 1
                    ? tr('bijdrage in archief', 'contribution in archive')
                    : tr('bijdragen in archief', 'contributions in archive')}
                </div>
              </div>
            );

            return (
              <section className="space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                      {tr('RDW Tenaamstellingshistorie', 'RDW Registration History')}
                    </div>
                    <h2 className="text-2xl font-light tracking-tight text-white">
                      {tr('Eigenaren & tijdslots', 'Owners & time slots')}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                    {ownerSlots.currentOwnerSlot && !ownerSlots.currentOwnerSlot.claimedOwner && (
                      <button
                        type="button"
                        onClick={() =>
                          openClaimModal({
                            slotType: 'huidig',
                            slotLabel: tr('Huidige eigenaar', 'Current owner'),
                            periode: ownerSlots.currentOwnerSlot!.suggestedPeriode,
                            isHuidig: true,
                          })
                        }
                        className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs transition-colors"
                      >
                        {tr('Meld als huidige eigenaar', 'Register as current owner')}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        openClaimModal({
                          slotType: 'tussenliggend',
                          slotLabel: tr(
                            'Voormalige bezitsperiode',
                            'Former ownership period'
                          ),
                          periode: `${car.bouwjaar + 4} - ${car.bouwjaar + 8}`,
                          isHuidig: false,
                        })
                      }
                      className="border border-neutral-800 hover:border-neutral-600 text-neutral-200 hover:text-white px-4 py-2 rounded-sm text-xs transition-colors"
                    >
                      {tr('Voormalige periode toevoegen', 'Add former ownership')}
                    </button>
                  </div>
                </div>

                {/* Officiële RDW-ankers balk */}
                <div className="border-y border-neutral-800 py-3.5 flex flex-wrap items-center gap-x-8 gap-y-2 text-xs text-neutral-400">
                  <span>
                    {tr('Huidige tenaamstelling sinds', 'Current registration since')}:{' '}
                    <span className="text-white font-mono">
                      {ownerSlots.huidigeTenaamstelling ||
                        tr('Niet geregistreerd', 'Not registered')}
                    </span>
                  </span>
                  {ownerSlots.isImport && (
                    <span>
                      {tr('1e tenaamstelling NL', '1st registration NL')}:{' '}
                      <span className="text-white font-mono">
                        {ownerSlots.eersteTenaamstellingNL}
                      </span>
                    </span>
                  )}
                  <span>
                    {tr('1e toelating', '1st registration')}:{' '}
                    <span className="text-white font-mono">{ownerSlots.eersteToelating}</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Positie 1 (bovenaan!): Huidige eigenaar */}
                  {ownerSlots.currentOwnerSlot &&
                    (ownerSlots.currentOwnerSlot.claimedOwner ? (
                      renderClaimedCard(
                        ownerSlots.currentOwnerSlot.claimedOwner,
                        tr('Huidige eigenaar', 'Current owner'),
                        ownerSlots.currentOwnerSlot.sublabel
                      )
                    ) : (
                      <div className="border border-dashed border-neutral-700 hover:border-white bg-neutral-900/25 p-6 flex flex-col justify-between gap-6 transition-colors">
                        <div className="space-y-2">
                          <div className="text-xs uppercase tracking-[0.14em] text-neutral-400 font-medium">
                            {tr('Huidig RDW Tijdslot · Open', 'Current RDW Slot · Open')}
                          </div>
                          <h3 className="text-lg font-light text-white">
                            {ownerSlots.currentOwnerSlot.label}
                          </h3>
                          <div className="text-xs text-neutral-400 font-mono">
                            {ownerSlots.currentOwnerSlot.sublabel}
                          </div>
                        </div>

                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              openClaimModal({
                                slotType: 'huidig',
                                slotLabel: tr('Huidige eigenaar', 'Current owner'),
                                periode: ownerSlots.currentOwnerSlot!.suggestedPeriode,
                                isHuidig: true,
                              })
                            }
                            className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs transition-colors"
                          >
                            {tr('Meld als huidige eigenaar', 'Register as current owner')}
                          </button>
                        </div>
                      </div>
                    ))}

                  {/* Positie 2: Tussenliggende / voormalige eigenaren (van recent naar ouder) */}
                  {[...ownerSlots.intermediateOwners].reverse().map((owner, idx) =>
                    renderClaimedCard(
                      owner,
                      `${tr('Voormalige eigenaar', 'Former owner')} #${
                        ownerSlots.intermediateOwners.length - idx + 1
                      }`
                    )
                  )}

                  {/* Optioneel tussenliggend tijdslot */}
                  {!ownerSlots.isSingleOwnerSinceNewNl && (
                    <div className="border border-dashed border-neutral-800/80 hover:border-neutral-600 p-6 flex flex-col justify-between gap-6 transition-colors">
                      <div className="space-y-2">
                        <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                          {tr('Voormalig tijdslot', 'Former owner slot')}
                        </div>
                        <h3 className="text-lg font-light text-neutral-200">
                          {tr(
                            'Voormalige eigenaar (tussenperiode)',
                            'Former owner (intermediate period)'
                          )}
                        </h3>
                        <div className="text-xs text-neutral-500 font-mono">
                          {tr('Tussen', 'Between')} {ownerSlots.eersteTenaamstellingNL}{' '}
                          {tr('en', 'and')}{' '}
                          {ownerSlots.huidigeTenaamstelling || tr('heden', 'present')}
                        </div>
                      </div>

                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            openClaimModal({
                              slotType: 'tussenliggend',
                              slotLabel: tr(
                                'Voormalige eigenaar (tussenperiode)',
                                'Former owner (intermediate period)'
                              ),
                              periode: `${car.bouwjaar + 4} - ${car.bouwjaar + 8}`,
                              isHuidig: false,
                            })
                          }
                          className="border border-neutral-800 hover:border-white text-neutral-200 hover:text-white px-4 py-2 rounded-sm text-xs transition-colors"
                        >
                          {tr('Voeg jouw voormalige periode toe', 'Add your former period')}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Positie 3: 1e Eigenaar in NL (of gecombineerd 1e & Huidige indien sinds nieuw 1 eigenaar) */}
                  {ownerSlots.firstOwnerSlot.claimedOwner ? (
                    renderClaimedCard(
                      ownerSlots.firstOwnerSlot.claimedOwner,
                      ownerSlots.isSingleOwnerSinceNewNl
                        ? tr('1e & Huidige eigenaar', '1st & Current owner')
                        : tr('1e Eigenaar (NL)', '1st Owner (NL)'),
                      ownerSlots.firstOwnerSlot.sublabel
                    )
                  ) : (
                    <div className="border border-dashed border-neutral-800 hover:border-neutral-600 p-6 flex flex-col justify-between gap-6 transition-colors">
                      <div className="space-y-2">
                        <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                          {ownerSlots.isSingleOwnerSinceNewNl
                            ? tr('RDW Huidig & 1e Tijdslot · Open', 'RDW 1st & Current Slot · Open')
                            : tr('RDW 1e Tijdslot · Open', 'RDW 1st Slot · Open')}
                        </div>
                        <h3 className="text-lg font-light text-white">
                          {ownerSlots.firstOwnerSlot.label}
                        </h3>
                        <div className="text-xs text-neutral-400 font-mono">
                          {ownerSlots.firstOwnerSlot.sublabel}
                        </div>
                      </div>

                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            openClaimModal({
                              slotType: ownerSlots.isSingleOwnerSinceNewNl
                                ? 'huidig'
                                : 'eerste_nl',
                              slotLabel: ownerSlots.firstOwnerSlot.label,
                              periode: ownerSlots.firstOwnerSlot.suggestedPeriode,
                              isHuidig: ownerSlots.firstOwnerSlot.isHuidig,
                            })
                          }
                          className={
                            ownerSlots.isSingleOwnerSinceNewNl
                              ? 'bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs transition-colors'
                              : 'border border-neutral-800 hover:border-white text-neutral-200 hover:text-white px-4 py-2 rounded-sm text-xs transition-colors'
                          }
                        >
                          {ownerSlots.isSingleOwnerSinceNewNl
                            ? tr('Meld als 1e & huidige eigenaar', 'Register as 1st & current owner')
                            : tr('Meld als 1e eigenaar', 'Register as 1st owner')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            );
          })()}

        {/* TAB 4: HISTORIE & RDW SPECIFICATIES */}
        {activeTab === 'historie' && (
          <section className="space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2 text-xs">
                {(
                  [
                    { id: 'alle', label: tr('Alles', 'All') },
                    {
                      id: 'onderhoud',
                      label: `${tr('Onderhoud', 'Maintenance')} (${maintenance.length})`,
                    },
                    {
                      id: 'modificatie',
                      label: `${tr('Modificaties', 'Modifications')} (${mods.length})`,
                    },
                    {
                      id: 'schade',
                      label: `${tr('Schade', 'Damage')} (${damages.length})`,
                    },
                    {
                      id: 'verhalen',
                      label: `${tr('Verhalen', 'Stories')} (${stories.length})`,
                    },
                    { id: 'documenten', label: tr('RDW Gegevens', 'RDW Specs') },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setHistorieSubFilter(f.id)}
                    className={`px-3.5 py-2 rounded-sm border transition-colors ${
                      historieSubFilter === f.id
                        ? 'bg-white text-neutral-950 border-white font-medium'
                        : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-600'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={openContributionModal}
                className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs self-start sm:self-auto transition-colors"
              >
                {tr('Hoofdstuk toevoegen', 'Add chapter')}
              </button>
            </div>

            <div className="space-y-12">
              {/* Onderhoud */}
              {(historieSubFilter === 'alle' || historieSubFilter === 'onderhoud') && (
                <div className="space-y-4">
                  <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                    {tr('Onderhoud', 'Maintenance')} ({maintenance.length})
                  </div>
                  {maintenance.length === 0 ? (
                    <p className="text-sm text-neutral-500 border-t border-neutral-800 py-6">
                      {tr(
                        'Nog geen onderhoud geregistreerd.',
                        'No maintenance records added yet.'
                      )}
                    </p>
                  ) : (
                    <ul className="divide-y divide-neutral-800 border-y border-neutral-800">
                      {maintenance.map((m) => (
                        <li
                          key={m.id}
                          className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4 text-sm"
                        >
                          <div className="md:col-span-3 space-y-0.5 text-xs text-neutral-500">
                            <div className="text-neutral-200 font-medium">
                              {tVal(m.onderdeel)}
                            </div>
                            <div className="tabular-nums">
                              {m.kilometerstand.toLocaleString(numLocale)} km · {tVal(m.datum)}
                            </div>
                          </div>
                          <div className="md:col-span-9 space-y-1.5">
                            <p className="text-neutral-300 leading-relaxed">{m.omschrijving}</p>
                            <div className="text-xs text-neutral-500">
                              {tr('Door', 'By')} {formatPublicAuthorName(m.toegevoegdDoor)}
                              {m.heeftFactuur
                                ? ` · ${tVal(m.factuurReferentie || 'Factuur aanwezig')}`
                                : ''}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Modificaties */}
              {(historieSubFilter === 'alle' || historieSubFilter === 'modificatie') && (
                <div className="space-y-4">
                  <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                    {tr('Modificaties', 'Modifications')} ({mods.length})
                  </div>
                  {mods.length === 0 ? (
                    <p className="text-sm text-neutral-500 border-t border-neutral-800 py-6">
                      {tr(
                        'Geen modificaties geregistreerd.',
                        'No modifications recorded.'
                      )}
                    </p>
                  ) : (
                    <ul className="divide-y divide-neutral-800 border-y border-neutral-800">
                      {mods.map((mod) => (
                        <li
                          key={mod.id}
                          className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4 text-sm"
                        >
                          <div className="md:col-span-3 space-y-0.5 text-xs text-neutral-500">
                            <div className="text-neutral-300 uppercase tracking-[0.12em]">
                              {tVal(mod.categorie)}
                            </div>
                            <div>{tVal(mod.datum)}</div>
                          </div>
                          <div className="md:col-span-9 space-y-1.5">
                            <div className="text-white">{mod.titel}</div>
                            <p className="text-neutral-400 leading-relaxed">{mod.omschrijving}</p>
                            <div className="text-xs text-neutral-500">
                              {tr('Door', 'By')} {formatPublicAuthorName(mod.toegevoegdDoor)}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Schade */}
              {(historieSubFilter === 'alle' || historieSubFilter === 'schade') && (
                <div className="space-y-4">
                  <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                    {tr('Schaderegistraties', 'Damage records')} ({damages.length})
                  </div>
                  {damages.length === 0 ? (
                    <p className="text-sm text-neutral-500 border-t border-neutral-800 py-6">
                      {tr(
                        'Geen geregistreerde schades bekend.',
                        'No recorded damage known.'
                      )}
                    </p>
                  ) : (
                    <ul className="divide-y divide-neutral-800 border-y border-neutral-800">
                      {damages.map((d) => (
                        <li
                          key={d.id}
                          className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4 text-sm"
                        >
                          <div className="md:col-span-3 space-y-0.5 text-xs text-neutral-500">
                            <div className="text-neutral-200">{tVal(d.herstelstatus)}</div>
                            <div>{tVal(d.datum)}</div>
                          </div>
                          <div className="md:col-span-9 space-y-1">
                            <p className="text-neutral-300 leading-relaxed">{d.omschrijving}</p>
                            <div className="text-xs text-neutral-500">
                              {tr('Door', 'By')} {formatPublicAuthorName(d.toegevoegdDoor)}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Verhalen */}
              {(historieSubFilter === 'alle' || historieSubFilter === 'verhalen') && (
                <div className="space-y-4">
                  <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                    {tr('Verhalen', 'Stories')} ({stories.length})
                  </div>
                  {stories.length === 0 ? (
                    <p className="text-sm text-neutral-500 border-t border-neutral-800 py-6">
                      {tr(
                        'Nog geen persoonlijke verhalen gedeeld.',
                        'No personal stories shared yet.'
                      )}
                    </p>
                  ) : (
                    <div className="divide-y divide-neutral-800 border-y border-neutral-800">
                      {stories.map((story) => (
                        <article key={story.id} className="py-6 space-y-3 max-w-3xl">
                          <div className="space-y-1">
                            <div className="text-xs text-neutral-500">
                              {story.periode || tVal(story.datum)} · {tr('Door', 'By')}{' '}
                              {formatPublicAuthorName(story.auteur)}
                            </div>
                            <h4 className="text-lg font-light text-white">{story.titel}</h4>
                          </div>
                          <p className="text-sm text-neutral-300 leading-relaxed whitespace-pre-line">
                            {story.tekst}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Officiële RDW APK-keuringshistorie & aandachtspunten */}
              {(historieSubFilter === 'alle' ||
                historieSubFilter === 'onderhoud' ||
                historieSubFilter === 'documenten') &&
                apkInspections.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                        {tr(
                          'Vastgelegde APK-keuringshistorie',
                          'Preserved MOT Inspection History'
                        )}
                      </div>
                      <span className="text-[11px] text-neutral-500">
                        {tr(
                          'Bron: RDW Open Data + P80 Legacy Archief (blijvend bewaard)',
                          'Source: Dutch RDW Open Data + P80 Legacy Archive (permanently preserved)'
                        )}
                      </span>
                    </div>

                    <div className="divide-y divide-neutral-800 border-y border-neutral-800">
                      {apkInspections.map((insp) => (
                        <div
                          key={insp.key}
                          className="py-4 grid grid-cols-1 md:grid-cols-12 gap-x-6 gap-y-2 text-xs"
                        >
                          <div className="md:col-span-3 space-y-0.5">
                            <div className="text-white font-mono text-sm">
                              {insp.datumFormatted}
                            </div>
                            {insp.vervaldatumFormatted && (
                              <div className="text-neutral-500">
                                {tr('Geldig t/m', 'Valid until')} {insp.vervaldatumFormatted}
                              </div>
                            )}
                          </div>

                          <div className="md:col-span-9 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-neutral-200 font-medium capitalize">
                                {insp.soortMelding}
                              </span>
                              {insp.fromArchiveOnly && (
                                <span className="text-[11px] px-2 py-0.5 rounded-sm bg-neutral-900 border border-neutral-700 text-neutral-300">
                                  {tr('Bewaard in P80 Archief', 'Preserved in P80 Archive')}
                                </span>
                              )}
                              {insp.aandachtspunten.length === 0 ? (
                                <span className="text-[11px] px-2 py-0.5 rounded-sm bg-emerald-950/40 border border-emerald-800/60 text-emerald-300">
                                  {tr(
                                    'Goedgekeurd zonder geregistreerde opmerkingen',
                                    'Passed with zero advisories'
                                  )}
                                </span>
                              ) : (
                                <span className="text-[11px] px-2 py-0.5 rounded-sm bg-amber-950/40 border border-amber-800/60 text-amber-200">
                                  {insp.aandachtspunten.length}{' '}
                                  {insp.aandachtspunten.length === 1
                                    ? tr('geregistreerd punt', 'recorded item')
                                    : tr('geregistreerde punten', 'recorded items')}
                                </span>
                              )}
                            </div>

                            {insp.aandachtspunten.length > 0 && (
                              <ul className="space-y-1 text-neutral-400 pt-0.5">
                                {insp.aandachtspunten.map((pt, idx) => (
                                  <li key={`${pt.code}-${idx}`} className="flex items-start gap-2">
                                    <span className="text-neutral-600">·</span>
                                    <span>
                                      {pt.omschrijving}
                                      {pt.aantal > 1 ? ` (${pt.aantal}×)` : ''}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* RDW Voertuiggegevens */}
              {(historieSubFilter === 'alle' || historieSubFilter === 'documenten') && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                      {tr(
                        'RDW & Geverifieerde Specificaties',
                        'RDW & Verified Specifications'
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={openSpecsCheckModal}
                      className="border border-neutral-800 hover:border-neutral-600 text-neutral-300 hover:text-white px-3 py-1.5 rounded-sm text-xs transition-colors"
                    >
                      {tr(
                        'Klopt er iets niet? Gegevens controleren / aanpassen',
                        'Something inaccurate? Verify / edit specifications'
                      )}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 border-t border-l border-neutral-800 text-xs">
                    {[
                      {
                        label: tr('Eerste toelating', 'First registration'),
                        val: tVal(car.rdwGegevens.datumEersteToelating),
                      },
                      {
                        label: tr('Eerste tenaamstelling NL', 'First registration NL'),
                        val: tVal(car.rdwGegevens.datumEersteTenaamstellingInNL),
                      },
                      {
                        label: tr('Huidige tenaamstelling', 'Current registration'),
                        val:
                          car.rdwGegevens.datumTenaamstelling ||
                          tr('Niet geregistreerd', 'Not registered'),
                      },
                      {
                        label: tr('Handelsbenaming', 'Trade designation'),
                        val: car.rdwGegevens.handelsbenaming,
                      },
                      {
                        label: tr('Inrichting', 'Body style'),
                        val: tVal(car.rdwGegevens.inrichting),
                      },
                      {
                        label: tr('Cilinders / Inhoud', 'Cylinders / Capacity'),
                        val: `${car.rdwGegevens.aantalCilinders} ${tr('cil.', 'cyl.')} · ${
                          car.rdwGegevens.cilinderinhoud
                        }`,
                      },
                      {
                        label: tr('Vermogen', 'Power'),
                        val:
                          car.rdwGegevens.vermogenKw > 0
                            ? `${car.rdwGegevens.vermogenKw} kW (${
                                car.rdwGegevens.vermogenPk
                              } ${tr('pk', 'hp')})`
                            : tr('Niet geregistreerd', 'Not registered'),
                      },
                      {
                        label: tr('Massa rijklaar', 'Kerb weight ready'),
                        val:
                          car.rdwGegevens.massaRijklaar > 0
                            ? `${car.rdwGegevens.massaRijklaar} kg`
                            : tr('Niet geregistreerd', 'Not registered'),
                      },
                      {
                        label: tr('Wielbasis', 'Wheelbase'),
                        val: `${car.rdwGegevens.wielbasis} cm`,
                      },
                      {
                        label: tr('Aantal deuren', 'Doors'),
                        val: `${car.rdwGegevens.aantalDeuren}`,
                      },
                      { label: tr('Brandstof', 'Fuel'), val: tVal(car.brandstof) },
                      {
                        label: tr('RDW Kleur', 'RDW Color'),
                        val: car.rdwKleur
                          ? String(car.rdwKleur)
                          : tr('Niet geregistreerd', 'Not registered'),
                      },
                      {
                        label: tr('Fabriekskleur', 'Factory color'),
                        val: tVal(car.kleur) || tr('Niet gespecificeerd', 'Not specified'),
                      },
                    ].map((spec) => (
                      <div
                        key={spec.label}
                        className="border-r border-b border-neutral-800 p-4 space-y-1"
                      >
                        <span className="text-neutral-500 block">{spec.label}</span>
                        <span className="text-white block">{spec.val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Modals */}
      <ClaimVolvoModal
        kenteken={car.kenteken}
        isOpen={isClaimModalOpen}
        onClose={() => setIsClaimModalOpen(false)}
        onSuccess={loadData}
        initialPreset={claimPreset}
        initialCar={car}
        mode={claimModalMode}
      />

      <AddContributionModal
        kenteken={car.kenteken}
        isOpen={isContributionModalOpen}
        onClose={() => setIsContributionModalOpen(false)}
        onSuccess={loadData}
        initialCar={car}
      />

      <ReportScrappedModal
        isOpen={isScrapModalOpen}
        onClose={() => setIsScrapModalOpen(false)}
        onSuccess={loadData}
        initialVehicle={{
          kenteken: car.kenteken,
          model: car.model,
          handelsbenaming: car.rdwGegevens.handelsbenaming || `${car.model} ${car.uitvoering}`,
          bouwjaar: car.bouwjaar,
          apkIsGeldig: car.apkIsGeldig,
        }}
      />

      <ReportProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        onSuccess={loadData}
        initialVehicle={{
          kenteken: car.kenteken,
          model: car.model,
          handelsbenaming: car.rdwGegevens.handelsbenaming || `${car.model} ${car.uitvoering}`,
          bouwjaar: car.bouwjaar,
        }}
      />

      {/* Foto Lightbox */}
      {selectedPhoto && (() => {
        const curIdx = orderedGalleryPhotos.findIndex((p) => p.id === selectedPhoto.id);
        const canSlide = curIdx >= 0 && orderedGalleryPhotos.length > 1;
        const activeUser = VolvoStore.getCurrentUser();
        const canSetCover =
          Boolean(activeUser) &&
          (VolvoStore.isCurrentCarOwner(car.kenteken) ||
            (selectedPhoto.userId && selectedPhoto.userId === activeUser?.id) ||
            (selectedPhoto.userEmail &&
              activeUser?.email &&
              selectedPhoto.userEmail.toLowerCase() === activeUser.email.toLowerCase()));
        const isCurrentCover = heroPhotoUrl === selectedPhoto.url;

        return (
          <div
            onClick={() => {
              setSelectedPhoto(null);
              setCoverSavedNotice(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/90"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-neutral-950 border border-neutral-800 max-w-4xl w-full p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3 text-xs text-neutral-400">
                <div className="flex items-center gap-3">
                  <span>
                    {selectedPhoto.jaar} · {tVal(selectedPhoto.datum)}
                  </span>
                  {canSlide && (
                    <span className="text-neutral-500 tabular-nums">
                      ({curIdx + 1} / {orderedGalleryPhotos.length})
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {canSetCover && (
                    <button
                      type="button"
                      onClick={() => {
                        VolvoStore.setCarCoverPhoto(car.kenteken, selectedPhoto.url);
                        setCoverSavedNotice(true);
                        loadData();
                      }}
                      disabled={isCurrentCover}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border text-[11px] transition-colors cursor-pointer ${
                        isCurrentCover || coverSavedNotice
                          ? 'border-emerald-800 bg-emerald-950/40 text-emerald-300'
                          : 'border-neutral-700 hover:border-white text-neutral-300 hover:text-white'
                      }`}
                    >
                      <Star className="w-3 h-3" />
                      <span>
                        {isCurrentCover || coverSavedNotice
                          ? tr('Actieve omslagfoto', 'Active cover photo')
                          : tr('Instellen als omslagfoto', 'Set as cover photo')}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPhoto(null);
                      setCoverSavedNotice(false);
                    }}
                    className="text-neutral-400 hover:text-white p-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="relative h-80 sm:h-[500px] w-full bg-black group">
                <Image
                  src={selectedPhoto.url}
                  alt={selectedPhoto.titel || `Volvo ${car.model}`}
                  fill
                  unoptimized
                  sizes="(max-width: 1024px) 100vw, 900px"
                  className="object-contain"
                />

                {canSlide && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const prevIdx =
                          (curIdx - 1 + orderedGalleryPhotos.length) % orderedGalleryPhotos.length;
                        setSelectedPhoto(orderedGalleryPhotos[prevIdx]);
                        setCoverSavedNotice(false);
                      }}
                      aria-label={tr('Vorige foto', 'Previous photo')}
                      className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black text-white border border-white/20 p-2.5 rounded-full transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (curIdx + 1) % orderedGalleryPhotos.length;
                        setSelectedPhoto(orderedGalleryPhotos[nextIdx]);
                        setCoverSavedNotice(false);
                      }}
                      aria-label={tr('Volgende foto', 'Next photo')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black text-white border border-white/20 p-2.5 rounded-full transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              <div className="space-y-1">
                {selectedPhoto.omschrijving ? (
                  <p className="text-sm text-neutral-200 leading-relaxed">
                    {selectedPhoto.omschrijving}
                  </p>
                ) : null}
                <div className="text-xs text-neutral-500">
                  {tr('Toegevoegd door', 'Added by')}{' '}
                  <span className="text-neutral-400">
                    {formatPublicAuthorName(selectedPhoto.toegevoegdDoor)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export default function AutoDetailPage({
  params,
}: {
  params: Promise<{ kenteken: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="p-16 text-center text-sm text-neutral-500">Loading...</div>}
    >
      <AutoDetailContent params={params} />
    </Suspense>
  );
}
