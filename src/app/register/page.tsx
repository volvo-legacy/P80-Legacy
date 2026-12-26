'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, ArrowRight, X, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { KentekenBadge } from '@/components/KentekenBadge';
import {
  ReportScrappedModal,
  ScrappedInitialVehicle,
} from '@/components/ReportScrappedModal';
import {
  ReportProjectModal,
  ProjectInitialVehicle,
} from '@/components/ReportProjectModal';
import {
  ProjectMelding,
  RdwRegisterFilters,
  RdwRegisterResponse,
  RdwRegisterVehicle,
  SloopMelding,
  VolvoModel,
} from '@/types/volvo';
import {
  mapLocalCarToRegisterVehicle,
  matchesRegisterFilters,
  sortRegisterVehicles,
} from '@/utils/rdwRegister';
import { useLanguage } from '@/i18n/LanguageContext';
import { useAuthModal } from '@/components/AuthModalContext';

const MODELS: { value: 'ALL' | VolvoModel; nl: string; en: string }[] = [
  { value: 'ALL', nl: 'Alle P80', en: 'All P80' },
  { value: '850', nl: 'Volvo 850', en: 'Volvo 850' },
  { value: 'S70', nl: 'Volvo S70', en: 'Volvo S70' },
  { value: 'V70', nl: 'Volvo V70', en: 'Volvo V70' },
  { value: 'C70', nl: 'Volvo C70', en: 'Volvo C70' },
];

const BASE_COLOR_OPTIONS = [
  { value: 'GRIJS', nl: 'Grijs', en: 'Grey' },
  { value: 'BLAUW', nl: 'Blauw', en: 'Blue' },
  { value: 'ZWART', nl: 'Zwart', en: 'Black' },
  { value: 'GROEN', nl: 'Groen', en: 'Green' },
  { value: 'ROOD', nl: 'Rood', en: 'Red' },
  { value: 'WIT', nl: 'Wit', en: 'White' },
  { value: 'GEEL', nl: 'Geel', en: 'Yellow' },
  { value: 'BRUIN', nl: 'Bruin', en: 'Brown' },
  { value: 'BEIGE', nl: 'Beige', en: 'Beige' },
  { value: 'PAARS', nl: 'Paars', en: 'Purple' },
  { value: 'ORANJE', nl: 'Oranje', en: 'Orange' },
];

const OEM_COLOR_OPTIONS = [
  { value: 'CODE:435', label: '435 · Saffron Pearl' },
  { value: 'CODE:607', label: '607 · Cream Yellow' },
  { value: 'CODE:423', label: '423 · Autumn Gold Pearl' },
  { value: 'CODE:451', label: '451 · Maya Yellow Pearl' },
  { value: 'CODE:436', label: '436 · Cassis Pearl' },
  { value: 'CODE:420', label: '420 · Amethyst Pearl' },
];

const YEARS = Array.from({ length: 15 }, (_, i) => String(1991 + i));

function RegisterContent() {
  const searchParams = useSearchParams();
  const { lang, tr, tVal } = useLanguage();
  const { openAuthModal } = useAuthModal();
  const numLocale = lang === 'en' ? 'en-GB' : 'nl-NL';

  const openProjectModalAuth = (vehicle: ProjectInitialVehicle | null) => {
    if (!VolvoStore.getCurrentUser()) {
      openAuthModal({
        onSuccess: () => {
          setProjectModalVehicle(vehicle);
          setIsProjectModalOpen(true);
        },
      });
      return;
    }
    setProjectModalVehicle(vehicle);
    setIsProjectModalOpen(true);
  };

  const openScrapModalAuth = (vehicle: ScrappedInitialVehicle | null) => {
    if (!VolvoStore.getCurrentUser()) {
      openAuthModal({
        onSuccess: () => {
          setScrapModalVehicle(vehicle);
          setIsScrapModalOpen(true);
        },
      });
      return;
    }
    setScrapModalVehicle(vehicle);
    setIsScrapModalOpen(true);
  };

  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(searchParams.get('q') || '');
  const [model, setModel] = useState<string>(searchParams.get('model')?.toUpperCase() || 'ALL');
  const [carrosserie, setCarrosserie] = useState<string>(
    searchParams.get('carrosserie')?.toLowerCase() || 'ALL'
  );
  const [editie, setEditie] = useState<string>(searchParams.get('editie')?.toUpperCase() || 'ALL');
  const [apk, setApk] = useState<string>(searchParams.get('apk')?.toUpperCase() || 'ALL');
  const [kleur, setKleur] = useState<string>(searchParams.get('kleur')?.toUpperCase() || 'ALL');
  const [motor, setMotor] = useState<string>(searchParams.get('motor')?.toUpperCase() || 'ALL');
  const [transmissie, setTransmissie] = useState<string>(
    searchParams.get('transmissie')?.toUpperCase() || 'ALL'
  );
  const [bouwjaarVan, setBouwjaarVan] = useState<string>(searchParams.get('van') || '');
  const [bouwjaarTot, setBouwjaarTot] = useState<string>(searchParams.get('tot') || '');
  const [herkomst, setHerkomst] = useState<string>(
    searchParams.get('herkomst')?.toUpperCase() || 'ALL'
  );
  const [sort, setSort] = useState<string>('bouwjaar_asc');
  const [onlyWithPhotos, setOnlyWithPhotos] = useState<boolean>(
    searchParams.get('fotos') === 'true'
  );
  const [onlyVerified, setOnlyVerified] = useState<boolean>(
    searchParams.get('geverifieerd') === 'true'
  );
  const [page, setPage] = useState<number>(1);

  const [data, setData] = useState<RdwRegisterResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isExportingCsv, setIsExportingCsv] = useState<boolean>(false);
  const [photosMap, setPhotosMap] = useState<Record<string, { count: number; coverUrl: string }>>(
    {}
  );
  const [localVerifiedCars, setLocalVerifiedCars] = useState<RdwRegisterVehicle[]>([]);
  const [localDocumentedCars, setLocalDocumentedCars] = useState<RdwRegisterVehicle[]>([]);
  const [localPhotoCars, setLocalPhotoCars] = useState<RdwRegisterVehicle[]>([]);
  const [scrappedList, setScrappedList] = useState<SloopMelding[]>([]);
  const [projectsMap, setProjectsMap] = useState<Record<string, ProjectMelding>>({});
  const [isScrapModalOpen, setIsScrapModalOpen] = useState<boolean>(false);
  const [scrapModalVehicle, setScrapModalVehicle] = useState<ScrappedInitialVehicle | null>(null);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState<boolean>(false);
  const [projectModalVehicle, setProjectModalVehicle] = useState<ProjectInitialVehicle | null>(
    null
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery((prev) => {
        if (prev !== searchInput) {
          setPage(1);
        }
        return searchInput;
      });
    }, 100);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const m = searchParams.get('model');
    if (m) setModel(m.toUpperCase());
    const q = searchParams.get('q');
    if (q !== null) {
      setSearchInput(q);
      setDebouncedQuery(q);
    }
    const a = searchParams.get('apk');
    if (a === 'MET_APK' || a === 'ZONDER_APK' || a === 'PROJECT') setApk(a);
    const ed = searchParams.get('editie');
    if (ed) setEditie(ed.toUpperCase());
    const k = searchParams.get('kleur');
    if (k) setKleur(k.toUpperCase());
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    const syncLocalData = () => {
      const pMap = VolvoStore.getAllPhotosMap();
      setPhotosMap(pMap);
      setProjectsMap(VolvoStore.getProjectsMap());

      const scrapped = VolvoStore.getAllScrapped();
      setScrappedList(scrapped);
      const scrappedPlates = new Set(scrapped.map((s) => s.cleanKenteken));

      const allLocal = VolvoStore.getCars();
      const verified = allLocal
        .filter((c) => Boolean(c.specsGeverifieerdDoorEigenaar) && !scrappedPlates.has(c.cleanKenteken))
        .map(mapLocalCarToRegisterVehicle);
      setLocalVerifiedCars(verified);

      const documented = allLocal
        .filter((c) => !c.isRdwRegisterOnly && !scrappedPlates.has(c.cleanKenteken))
        .map(mapLocalCarToRegisterVehicle);
      setLocalDocumentedCars(documented);

      const withPhotos = allLocal
        .filter((c) => Boolean(pMap[c.cleanKenteken]?.count) && !scrappedPlates.has(c.cleanKenteken))
        .map(mapLocalCarToRegisterVehicle);
      setLocalPhotoCars(withPhotos);
    };

    syncLocalData();
    window.addEventListener('p80legacy_storage_updated', syncLocalData);
    return () => window.removeEventListener('p80legacy_storage_updated', syncLocalData);
  }, []);

  const excludedPlates = useMemo(
    () => scrappedList.map((s) => s.cleanKenteken),
    [scrappedList]
  );

  const projectPlates = useMemo(() => Object.keys(projectsMap), [projectsMap]);

  const activeFilters: RdwRegisterFilters = useMemo(
    () => ({
      q: debouncedQuery,
      model,
      carrosserie,
      editie,
      apk,
      kleur,
      motor,
      transmissie,
      bouwjaarVan,
      bouwjaarTot,
      herkomst,
      sort,
      excludePlates: excludedPlates,
      onlyPlates: apk === 'PROJECT' ? projectPlates : undefined,
    }),
    [
      debouncedQuery,
      model,
      carrosserie,
      editie,
      apk,
      kleur,
      motor,
      transmissie,
      bouwjaarVan,
      bouwjaarTot,
      herkomst,
      sort,
      excludedPlates,
      projectPlates,
    ]
  );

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
        if (activeFilters.editie && activeFilters.editie !== 'ALL')
          params.set('editie', activeFilters.editie);
        if (activeFilters.apk && activeFilters.apk !== 'ALL') params.set('apk', activeFilters.apk);
        if (activeFilters.kleur && activeFilters.kleur !== 'ALL')
          params.set('kleur', activeFilters.kleur);
        if (activeFilters.motor && activeFilters.motor !== 'ALL')
          params.set('motor', activeFilters.motor);
        if (activeFilters.transmissie && activeFilters.transmissie !== 'ALL')
          params.set('transmissie', activeFilters.transmissie);
        if (activeFilters.bouwjaarVan) params.set('bouwjaarVan', activeFilters.bouwjaarVan);
        if (activeFilters.bouwjaarTot) params.set('bouwjaarTot', activeFilters.bouwjaarTot);
        if (activeFilters.herkomst && activeFilters.herkomst !== 'ALL')
          params.set('herkomst', activeFilters.herkomst);
        if (activeFilters.sort) params.set('sort', activeFilters.sort);
        if (activeFilters.excludePlates && activeFilters.excludePlates.length > 0) {
          params.set('exclude', activeFilters.excludePlates.join(','));
        }
        if (activeFilters.onlyPlates !== undefined) {
          params.set('onlyPlates', activeFilters.onlyPlates.join(','));
        }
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

  const matchingVerifiedVehicles = useMemo(() => {
    const scrappedSet = new Set(excludedPlates);
    return localDocumentedCars.filter(
      (v) =>
        !scrappedSet.has(v.cleanKenteken) &&
        matchesRegisterFilters(v, activeFilters) &&
        (!onlyWithPhotos || Boolean(photosMap[v.cleanKenteken]?.count))
    );
  }, [localDocumentedCars, excludedPlates, activeFilters, onlyWithPhotos, photosMap]);

  const { displayedVehicles, countDelta, apkDelta, noApkDelta } = useMemo(() => {
    const scrappedSet = new Set(excludedPlates);
    const localOverrideMap = new Map<string, RdwRegisterVehicle>();
    for (const lv of localVerifiedCars) {
      if (!scrappedSet.has(lv.cleanKenteken)) {
        localOverrideMap.set(lv.cleanKenteken, lv);
      }
    }

    if (onlyVerified) {
      return {
        displayedVehicles: sortRegisterVehicles(matchingVerifiedVehicles, activeFilters.sort),
        countDelta: 0,
        apkDelta: 0,
        noApkDelta: 0,
      };
    }

    if (onlyWithPhotos) {
      const matchingPhotoCars = localPhotoCars.filter(
        (v) =>
          !scrappedSet.has(v.cleanKenteken) &&
          Boolean(photosMap[v.cleanKenteken]?.count) &&
          matchesRegisterFilters(v, activeFilters)
      );
      const rdwWithPhotos = (data?.vehicles || [])
        .filter(
          (v) =>
            !scrappedSet.has(v.cleanKenteken) && Boolean(photosMap[v.cleanKenteken]?.count)
        )
        .map((v) => localOverrideMap.get(v.cleanKenteken) || v)
        .filter((v) => matchesRegisterFilters(v, activeFilters));

      const map = new Map<string, RdwRegisterVehicle>();
      for (const v of matchingPhotoCars) map.set(v.cleanKenteken, v);
      for (const v of rdwWithPhotos) map.set(v.cleanKenteken, v);
      return {
        displayedVehicles: sortRegisterVehicles(Array.from(map.values()), activeFilters.sort),
        countDelta: 0,
        apkDelta: 0,
        noApkDelta: 0,
      };
    }

    let cDelta = 0;
    let aDelta = 0;
    let nDelta = 0;

    // Pas enkel directe lokale eigenaar-wijzigingen toe op auto's die daadwerkelijk op déze pagina staan,
    // en behoud altijd de originele RDW-toelatingsdatum & gekozen sorteervolgorde!
    const rdwList: RdwRegisterVehicle[] = [];
    for (const rawV of data?.vehicles || []) {
      if (scrappedSet.has(rawV.cleanKenteken)) continue;
      const override = localOverrideMap.get(rawV.cleanKenteken);
      if (override) {
        const mergedItem: RdwRegisterVehicle = {
          ...override,
          datumEersteToelating:
            rawV.datumEersteToelating && rawV.datumEersteToelating !== 'Onbekend'
              ? rawV.datumEersteToelating
              : override.datumEersteToelating,
          apkGeldigTot: rawV.apkGeldigTot,
          apkVervaldatumRaw: rawV.apkVervaldatumRaw,
          apkIsGeldig: rawV.apkIsGeldig,
          isOrigineelNL: rawV.isOrigineelNL,
        };
        if (matchesRegisterFilters(mergedItem, activeFilters)) {
          rdwList.push(mergedItem);
        } else {
          cDelta -= 1;
          if (rawV.apkIsGeldig) aDelta -= 1;
          else nDelta -= 1;
        }
      } else {
        rdwList.push(rawV);
      }
    }

    return {
      displayedVehicles: sortRegisterVehicles(rdwList, activeFilters.sort),
      countDelta: cDelta,
      apkDelta: aDelta,
      noApkDelta: nDelta,
    };
  }, [
    data,
    localVerifiedCars,
    localPhotoCars,
    matchingVerifiedVehicles,
    activeFilters,
    onlyVerified,
    onlyWithPhotos,
    photosMap,
    page,
    excludedPlates,
  ]);

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    model !== 'ALL' ||
    carrosserie !== 'ALL' ||
    editie !== 'ALL' ||
    apk !== 'ALL' ||
    kleur !== 'ALL' ||
    motor !== 'ALL' ||
    transmissie !== 'ALL' ||
    Boolean(bouwjaarVan) ||
    Boolean(bouwjaarTot) ||
    herkomst !== 'ALL' ||
    onlyWithPhotos ||
    onlyVerified;

  const resetAllFilters = () => {
    setSearchInput('');
    setDebouncedQuery('');
    setModel('ALL');
    setCarrosserie('ALL');
    setEditie('ALL');
    setApk('ALL');
    setKleur('ALL');
    setMotor('ALL');
    setTransmissie('ALL');
    setBouwjaarVan('');
    setBouwjaarTot('');
    setHerkomst('ALL');
    setOnlyWithPhotos(false);
    setOnlyVerified(false);
    setPage(1);
  };

  const handleExportCsv = async () => {
    if (isExportingCsv) return;
    setIsExportingCsv(true);
    try {
      let rowsToExport: RdwRegisterVehicle[] = [];
      if (onlyWithPhotos || onlyVerified) {
        rowsToExport = displayedVehicles;
      } else {
        const params = new URLSearchParams();
        if (activeFilters.q) params.set('q', activeFilters.q);
        if (activeFilters.model && activeFilters.model !== 'ALL')
          params.set('model', activeFilters.model);
        if (activeFilters.carrosserie && activeFilters.carrosserie !== 'ALL')
          params.set('carrosserie', activeFilters.carrosserie);
        if (activeFilters.editie && activeFilters.editie !== 'ALL')
          params.set('editie', activeFilters.editie);
        if (activeFilters.apk && activeFilters.apk !== 'ALL') params.set('apk', activeFilters.apk);
        if (activeFilters.kleur && activeFilters.kleur !== 'ALL')
          params.set('kleur', activeFilters.kleur);
        if (activeFilters.motor && activeFilters.motor !== 'ALL')
          params.set('motor', activeFilters.motor);
        if (activeFilters.transmissie && activeFilters.transmissie !== 'ALL')
          params.set('transmissie', activeFilters.transmissie);
        if (activeFilters.bouwjaarVan) params.set('bouwjaarVan', activeFilters.bouwjaarVan);
        if (activeFilters.bouwjaarTot) params.set('bouwjaarTot', activeFilters.bouwjaarTot);
        if (activeFilters.herkomst && activeFilters.herkomst !== 'ALL')
          params.set('herkomst', activeFilters.herkomst);
        if (activeFilters.sort) params.set('sort', activeFilters.sort);
        if (activeFilters.excludePlates && activeFilters.excludePlates.length > 0) {
          params.set('exclude', activeFilters.excludePlates.join(','));
        }
        if (activeFilters.onlyPlates !== undefined) {
          params.set('onlyPlates', activeFilters.onlyPlates.join(','));
        }
        params.set('export', 'all');

        const res = await fetch(`/api/rdw/register?${params.toString()}`);
        if (res.ok) {
          const json: RdwRegisterResponse = await res.json();
          const verifiedByPlate = new Map(localVerifiedCars.map((v) => [v.cleanKenteken, v]));
          rowsToExport = (json.vehicles || [])
            .map((v) => verifiedByPlate.get(v.cleanKenteken) || v)
            .filter((v) => matchesRegisterFilters(v, activeFilters));
        } else {
          rowsToExport = displayedVehicles;
        }
      }

      const escapeCsv = (val: string | number | null | undefined) => {
        const s = String(val ?? '').replace(/"/g, '""');
        return `"${s}"`;
      };

      const headers = [
        'Kenteken',
        'Model',
        'Handelsbenaming / Uitvoering',
        'Editie',
        'Bouwjaar',
        'Eerste Toelating',
        'Kleur',
        'Lakcode',
        'Motor',
        'Cilinderinhoud (cc)',
        'Transmissie',
        'Carrosserie',
        'Herkomst',
        'APK Status',
        'APK Geldig Tot',
      ];

      const csvLines = [
        headers.join(';'),
        ...rowsToExport.map((v) =>
          [
            escapeCsv(v.kenteken),
            escapeCsv(`Volvo ${v.model}`),
            escapeCsv(v.handelsbenaming),
            escapeCsv(v.specialeEditie || 'Classic'),
            escapeCsv(v.bouwjaar),
            escapeCsv(v.datumEersteToelating),
            escapeCsv(v.kleurLabel),
            escapeCsv(v.p80KleurCode || ''),
            escapeCsv(v.motorLabel),
            escapeCsv(v.cilinderinhoud || ''),
            escapeCsv(v.transmissieLabel || v.transmissie),
            escapeCsv(v.carrosserie),
            escapeCsv(v.isOrigineelNL ? 'Origineel NL' : 'Import'),
            escapeCsv(v.apkIsGeldig ? 'Geldige APK' : 'Zonder geldige APK'),
            escapeCsv(v.apkGeldigTot || ''),
          ].join(';')
        ),
      ];

      const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slugParts = [
        'p80-register',
        model !== 'ALL' ? model.toLowerCase() : null,
        editie !== 'ALL' ? editie.toLowerCase() : null,
        new Date().toISOString().slice(0, 10),
      ].filter(Boolean);
      a.href = url;
      a.download = `${slugParts.join('-')}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setIsExportingCsv(false);
    }
  };

  const isInitialLoad = isLoading && !data;
  const rdwDenominator = Math.max(0, (data?.totaal ?? 0) + countDelta);
  const isClientFilteredView = onlyWithPhotos || onlyVerified;
  const totalCount = isClientFilteredView ? displayedVehicles.length : rdwDenominator;
  const apkCount = isClientFilteredView
    ? displayedVehicles.filter((v) => v.apkIsGeldig).length
    : Math.max(0, (data?.metApk ?? 0) + apkDelta);
  const noApkCount = isClientFilteredView
    ? displayedVehicles.filter((v) => !v.apkIsGeldig).length
    : Math.max(0, (data?.zonderApk ?? 0) + noApkDelta);
  const totalPages = isClientFilteredView ? 1 : data?.totalPages ?? 1;

  const verifiedCount = matchingVerifiedVehicles.length;
  const verifiedPctNum =
    rdwDenominator > 0 ? Math.min(100, (verifiedCount / rdwDenominator) * 100) : 0;
  const verifiedPctDisplay =
    verifiedCount === 0
      ? '0%'
      : verifiedPctNum < 10
      ? `${verifiedPctNum.toLocaleString(numLocale, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}%`
      : `${verifiedPctNum.toLocaleString(numLocale, {
          minimumFractionDigits: verifiedPctNum % 1 === 0 ? 0 : 1,
          maximumFractionDigits: 1,
        })}%`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-10 flex-1 w-full">
      {/* 1. Kopsectie */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">RDW Open Data</div>
          <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
            {tr('P80 Overlevingsregister', 'P80 Survival Register')}
          </h1>
          <p className="text-sm text-neutral-400 max-w-2xl leading-relaxed">
            {tr(
              "Alle geregistreerde Volvo 850, S70, V70 en C70 modellen in Nederland. Gesloopte auto's worden afgestreept tegen de RDW-data.",
              'All registered Volvo 850, S70, V70 and C70 models in the Netherlands. Scrapped cars are deducted from RDW figures.'
            )}
            {scrappedList.length > 0 && (
              <span className="text-neutral-300">
                {' '}
                · {scrappedList.length}{' '}
                {tr(
                  scrappedList.length === 1
                    ? 'auto afgestreept als gesloopt.'
                    : "auto's afgestreept als gesloopt.",
                  scrappedList.length === 1
                    ? 'car deducted as scrapped.'
                    : 'cars deducted as scrapped.'
                )}
              </span>
            )}
          </p>
        </div>

        {/* Tellers */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border border-neutral-800 text-xs shrink-0">
          <div className="px-4 sm:px-5 py-3 space-y-0.5 border-b sm:border-b-0 border-r border-neutral-800">
            <span className="text-neutral-500 block">{tr('Gevonden', 'Found')}</span>
            <span className="text-lg font-light text-white tabular-nums block">
              {isInitialLoad ? '—' : totalCount.toLocaleString(numLocale)}
            </span>
          </div>
          <div className="px-4 sm:px-5 py-3 space-y-0.5 border-b sm:border-b-0 sm:border-r border-neutral-800">
            <span className="text-neutral-500 block">{tr('Met APK', 'Valid MOT')}</span>
            <span className="text-lg font-light text-white tabular-nums block">
              {isInitialLoad ? '—' : apkCount.toLocaleString(numLocale)}
            </span>
          </div>
          <div className="px-4 sm:px-5 py-3 space-y-0.5 border-r border-neutral-800">
            <span className="text-neutral-500 block">{tr('Zonder APK', 'No MOT')}</span>
            <span className="text-lg font-light text-neutral-300 tabular-nums block">
              {isInitialLoad ? '—' : noApkCount.toLocaleString(numLocale)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setOnlyVerified((prev) => !prev);
              setPage(1);
            }}
            title={tr(
              "Klik om alleen op P80 Legacy geverifieerde auto's te tonen",
              'Click to filter by verified cars on P80 Legacy'
            )}
            className={`px-4 sm:px-5 py-3 space-y-0.5 text-left transition-colors cursor-pointer ${
              onlyVerified
                ? 'bg-white text-neutral-950'
                : 'hover:bg-neutral-900/60'
            }`}
          >
            <span
              className={`block ${
                onlyVerified ? 'text-neutral-700 font-medium' : 'text-neutral-500'
              }`}
            >
              {tr('Geverifieerd', 'Verified')}
            </span>
            <span
              className={`text-lg font-light tabular-nums block ${
                onlyVerified ? 'text-neutral-950 font-medium' : 'text-emerald-300'
              }`}
            >
              {isInitialLoad ? '—' : verifiedPctDisplay}
            </span>
            <span
              className={`text-[10px] tabular-nums block ${
                onlyVerified ? 'text-neutral-700' : 'text-neutral-500'
              }`}
            >
              {isInitialLoad
                ? ''
                : `${verifiedCount.toLocaleString(numLocale)} ${
                    verifiedCount === 1 ? tr('auto', 'car') : tr("auto's", 'cars')
                  }`}
            </span>
          </button>
        </div>
      </div>

      {/* 1B. Disclaimer over RDW-interpretatie & Voertuig-check */}
      <div className="border border-neutral-800 bg-neutral-900/30 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-neutral-400 leading-relaxed">
        <p className="max-w-4xl">
          <span className="text-neutral-200 font-medium">
            {tr('Toelichting bij de gegevens: ', 'Note on vehicle data: ')}
          </span>
          {tr(
            'we doen ons uiterste best om de openbare RDW-gegevens zo nauwkeurig mogelijk te interpreteren en te verrijken met officiële typecodes. Desondanks kunnen registraties onvolledig zijn of afwijken. Ben je (oud-)eigenaar van een voertuig? Dan kun je na het claimen van je tijdslot via de Voertuig-check alle specificaties — zoals uitvoering, versnellingsbak of fabriekslakcode — zelf controleren en corrigeren.',
            'we do our best to interpret and enrich public Dutch RDW data with official type-approval codes as accurately as possible. Nonetheless, registrations may contain inaccuracies or omissions. Are you a (former) owner of a vehicle? After claiming your time slot, you can verify and correct all specifications — such as trim, transmission or factory paint code — via the Vehicle Check.'
          )}
        </p>
        <Link
          href="/tips"
          className="inline-flex items-center gap-1.5 text-neutral-200 hover:text-white border-b border-neutral-700 hover:border-white pb-0.5 shrink-0 self-start sm:self-auto transition-colors"
        >
          <span>{tr('Meer over de Voertuig-check', 'More about the Vehicle Check')}</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {/* 2. Filterpaneel */}
      <div className="border border-neutral-800 p-5 space-y-5">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={tr(
                'Kenteken of uitvoering (T-5R, R, GLT, TDI, AWD)',
                'License plate or trim (T-5R, R, GLT, TDI, AWD)'
              )}
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-white focus:outline-none text-white pl-10 pr-9 py-2.5 rounded-sm text-sm placeholder-neutral-500 transition-colors"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedQuery('');
                  setPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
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
                  className={`px-3.5 py-2.5 rounded-sm text-xs border transition-colors ${
                    active
                      ? 'bg-white text-neutral-950 border-white font-medium'
                      : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-600'
                  }`}
                >
                  {lang === 'en' ? m.en : m.nl}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
          <div className="space-y-1">
            <label className="text-neutral-500 block">{tr('Carrosserie', 'Body style')}</label>
            <select
              value={carrosserie}
              onChange={(e) => {
                setCarrosserie(e.target.value);
                setPage(1);
              }}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-sm px-2.5 py-2 text-white focus:outline-none focus:border-white"
            >
              <option value="ALL">{tr('Alle', 'All')}</option>
              <option value="stationwagen">{tr('Stationwagen', 'Estate')}</option>
              <option value="sedan">{tr('Sedan', 'Saloon / Sedan')}</option>
              <option value="coupe">Coupé</option>
              <option value="cabriolet">{tr('Cabriolet', 'Convertible')}</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-neutral-500 block">
              {tr('Uitvoering / Editie', 'Trim / Edition')}
            </label>
            <select
              value={editie}
              onChange={(e) => {
                setEditie(e.target.value);
                setPage(1);
              }}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-sm px-2.5 py-2 text-white focus:outline-none focus:border-white"
            >
              <option value="ALL">{tr('Alle uitvoeringen', 'All trims')}</option>
              <option value="T-5R">T-5R</option>
              <option value="R">R (850 R / V70 R / S70 R)</option>
              <option value="T5">{tr('T5 / Turbo', 'T5 / Turbo')}</option>
              <option value="AWD">{tr('AWD / Cross Country', 'AWD / Cross Country')}</option>
              <option value="CLASSIC">{tr('Standaard / GLT', 'Standard / GLT')}</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-neutral-500 block">{tr('APK-status', 'MOT status')}</label>
            <select
              value={apk}
              onChange={(e) => {
                setApk(e.target.value);
                setPage(1);
              }}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-sm px-2.5 py-2 text-white focus:outline-none focus:border-white"
            >
              <option value="ALL">{tr('Alle', 'All')}</option>
              <option value="MET_APK">{tr('Geldige APK', 'Valid MOT')}</option>
              <option value="ZONDER_APK">{tr('Zonder APK', 'No MOT')}</option>
              <option value="PROJECT">
                {tr("Projectauto's (in herstel)", 'Project cars (in restoration)')}
              </option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-neutral-500 block">{tr('Kleur', 'Color')}</label>
            <select
              value={kleur}
              onChange={(e) => {
                setKleur(e.target.value);
                setPage(1);
              }}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-sm px-2.5 py-2 text-white focus:outline-none focus:border-white"
            >
              <option value="ALL">{tr('Alle kleuren', 'All colors')}</option>
              <optgroup label={tr('Basiskleuren', 'Base colors')}>
                {BASE_COLOR_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {lang === 'en' ? c.en : c.nl}
                  </option>
                ))}
              </optgroup>
              <optgroup label={tr('Specifieke Volvo-lakken', 'Specific Volvo paints')}>
                {OEM_COLOR_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-neutral-500 block">{tr('Motor', 'Engine')}</label>
            <select
              value={motor}
              onChange={(e) => {
                setMotor(e.target.value);
                setPage(1);
              }}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-sm px-2.5 py-2 text-white focus:outline-none focus:border-white"
            >
              <option value="ALL">{tr('Alle motoren', 'All engines')}</option>
              <option value="2.3">2.3 Turbo / T5 / R</option>
              <option value="2.5">{tr('2.4 / 2.5 Benzine', '2.4 / 2.5 Petrol')}</option>
              <option value="2.0">{tr('2.0 Benzine / Turbo', '2.0 Petrol / Turbo')}</option>
              <option value="TDI">2.5 TDI Diesel</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-neutral-500 block">
              {tr('Versnellingsbak', 'Transmission')}
            </label>
            <select
              value={transmissie}
              onChange={(e) => {
                setTransmissie(e.target.value);
                setPage(1);
              }}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-sm px-2.5 py-2 text-white focus:outline-none focus:border-white"
            >
              <option value="ALL">{tr('Alle bakken', 'All gearboxes')}</option>
              <option value="HANDGESCHAKELD">{tr('Handgeschakeld', 'Manual')}</option>
              <option value="AUTOMAAT">{tr('Automaat', 'Automatic')}</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-neutral-500 block">{tr('Bouwjaar', 'Build year')}</label>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={bouwjaarVan}
                onChange={(e) => {
                  setBouwjaarVan(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-sm px-2 py-2 text-white focus:outline-none focus:border-white"
              >
                <option value="">{tr('Van', 'From')}</option>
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
                className="w-full bg-neutral-950 border border-neutral-800 rounded-sm px-2 py-2 text-white focus:outline-none focus:border-white"
              >
                <option value="">{tr('Tot', 'To')}</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-neutral-500 block">
              {tr('Herkomst & sortering', 'Origin & sort')}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={herkomst}
                onChange={(e) => {
                  setHerkomst(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-sm px-2 py-2 text-white focus:outline-none focus:border-white"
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
                className="w-full bg-neutral-950 border border-neutral-800 rounded-sm px-2 py-2 text-white focus:outline-none focus:border-white"
              >
                <option value="bouwjaar_asc">{tr('Oudste', 'Oldest')}</option>
                <option value="bouwjaar_desc">{tr('Nieuwste', 'Newest')}</option>
                <option value="apk_desc">{tr('APK datum', 'MOT date')}</option>
                <option value="kenteken_asc">{tr('Kenteken', 'Plate')}</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-neutral-800 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOnlyWithPhotos((prev) => !prev);
                setPage(1);
              }}
              className={`px-3.5 py-2 rounded-sm border transition-colors ${
                onlyWithPhotos
                  ? 'bg-white text-neutral-950 border-white font-medium'
                  : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:text-white hover:border-neutral-600'
              }`}
            >
              {tr("Alleen met foto's", 'With photos only')}
            </button>

            <button
              type="button"
              onClick={() => openProjectModalAuth(null)}
              className="px-3.5 py-2 rounded-sm border border-neutral-800 hover:border-neutral-600 bg-neutral-950 text-neutral-300 hover:text-white transition-colors"
            >
              {tr('Projectauto aanmelden', 'Register project car')}
            </button>

            <button
              type="button"
              onClick={() => openScrapModalAuth(null)}
              className="px-3.5 py-2 rounded-sm border border-neutral-800 hover:border-neutral-600 bg-neutral-950 text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              {tr('Sloopmelding doorgeven', 'Report scrapped car')}
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isExportingCsv || isLoading || displayedVehicles.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm border border-neutral-800 hover:border-neutral-600 bg-neutral-950 text-neutral-300 hover:text-white transition-colors disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {isExportingCsv
                  ? tr('Exporteren...', 'Exporting...')
                  : tr('Exporteer CSV', 'Export CSV')}
              </span>
            </button>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-neutral-400 hover:text-white transition-colors"
            >
              {tr('Wis filters', 'Clear filters')}
            </button>
          )}
        </div>
      </div>

      {/* 3. Resultatenlijst */}
      <div className="space-y-4">
        {!isInitialLoad && displayedVehicles.length > 0 && (
          <div className="text-[11px] text-neutral-500">
            {tr(
              'Door (oud-)eigenaren gecontroleerde specificaties krijgen automatisch voorrang op de ruwe RDW-registratie.',
              'Specifications verified by (former) owners automatically take precedence over raw RDW data.'
            )}
          </div>
        )}
        {isInitialLoad ? (
          <div className="py-16 text-center text-sm text-neutral-500 border-y border-neutral-800">
            {tr('RDW P80-register wordt geraadpleegd...', 'Querying RDW P80 register...')}
          </div>
        ) : displayedVehicles.length === 0 ? (
          <div className="py-16 text-center space-y-3 border-y border-neutral-800">
            <p className="text-sm text-neutral-300">
              {tr(
                "Geen P80 Volvo's gevonden met deze filters.",
                'No P80 Volvos found matching these filters.'
              )}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs text-white border-b border-white/60 hover:border-white pb-0.5"
              >
                {tr('Wis alle filters', 'Clear all filters')}
              </button>
            )}
          </div>
        ) : (
          <div
            className={`border-y border-neutral-800 divide-y divide-neutral-800 transition-opacity duration-150 ${
              isLoading ? 'opacity-65' : 'opacity-100'
            }`}
          >
            <div className="hidden md:grid md:grid-cols-12 gap-4 py-3 text-[11px] uppercase tracking-[0.14em] text-neutral-500">
              <div className="col-span-2">{tr('Kenteken', 'Plate')}</div>
              <div className="col-span-3">{tr('Model & uitvoering', 'Model & trim')}</div>
              <div className="col-span-2">{tr('Bouwjaar & kleur', 'Year & color')}</div>
              <div className="col-span-3">{tr('Motor & carrosserie', 'Engine & body')}</div>
              <div className="col-span-2 text-right">{tr('Status & acties', 'Status & actions')}</div>
            </div>

            {displayedVehicles.map((v) => {
              const photoInfo = photosMap[v.cleanKenteken];
              const hasUserPhotos = Boolean(photoInfo && photoInfo.count > 0);
              const projectInfo = !v.apkIsGeldig ? projectsMap[v.cleanKenteken] : undefined;
              const isProjOwner = projectInfo ? VolvoStore.isProjectOwner(v.cleanKenteken) : false;
              const canScrap = !projectInfo || isProjOwner;

              return (
                <div
                  key={v.cleanKenteken}
                  className="py-4 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center hover:bg-neutral-900/40 transition-colors"
                >
                  <div className="md:col-span-2 flex items-center justify-between md:justify-start">
                    <Link href={`/auto/${v.cleanKenteken}`}>
                      <KentekenBadge kenteken={v.kenteken} size="sm" />
                    </Link>
                    <span className="md:hidden text-xs text-neutral-500 tabular-nums">
                      {v.bouwjaar} · {v.isOrigineelNL ? 'Orig. NL' : 'Import'}
                    </span>
                  </div>

                  <div className="md:col-span-3 min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/auto/${v.cleanKenteken}`}
                        className="text-sm text-white hover:underline underline-offset-4 decoration-neutral-600 truncate block"
                      >
                        {v.handelsbenaming}
                      </Link>
                      {v.specialeEditie === 'T-5R' && (
                        <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-sm bg-amber-500/20 text-amber-300 border border-amber-500/40 tracking-wider">
                          T-5R
                        </span>
                      )}
                      {v.specialeEditie === 'R' && (
                        <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-sm bg-rose-500/20 text-rose-300 border border-rose-500/40 tracking-wider">
                          {v.model === '850' ? '850 R' : `${v.model} R`}
                        </span>
                      )}
                      {v.specialeEditie === 'T5' && (
                        <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-sm bg-sky-500/15 text-sky-300 border border-sky-500/30 tracking-wider">
                          T5
                        </span>
                      )}
                      {v.specialeEditie === 'AWD / Cross Country' && (
                        <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-sm bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 tracking-wider">
                          AWD
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-neutral-500">
                      Volvo {v.model} · {tr('Toelating', 'First reg.')} {v.datumEersteToelating}
                    </div>
                  </div>

                  <div className="md:col-span-2 flex items-center gap-3 md:block space-y-0.5 text-xs">
                    <div className="hidden md:block text-neutral-300 tabular-nums">
                      {v.bouwjaar}{' '}
                      <span className="text-neutral-500">
                        · {v.isOrigineelNL ? 'Orig. NL' : 'Import'}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-neutral-400">
                      <span
                        className="w-2 h-2 rounded-full border border-white/20 shrink-0"
                        style={{ backgroundColor: v.kleurHex }}
                      />
                      <span>{tVal(v.kleurLabel)}</span>
                    </div>
                  </div>

                  <div className="md:col-span-3 min-w-0 text-xs text-neutral-400 space-y-0.5">
                    <div className="text-neutral-200 truncate">{tVal(v.motorLabel)}</div>
                    <div className="text-neutral-500 tabular-nums whitespace-nowrap truncate">
                      {tVal(v.carrosserie)}
                      {v.transmissieLabel ? ` · ${tVal(v.transmissieLabel)}` : ''}
                      {v.cilinderinhoud
                        ? ` · ${v.cilinderinhoud.toLocaleString(numLocale)}\u00A0cc`
                        : ''}
                    </div>
                  </div>

                  <div className="md:col-span-2 flex flex-row md:flex-col items-center md:items-end justify-between gap-1 text-xs">
                    {v.apkIsGeldig ? (
                      <span className="whitespace-nowrap text-neutral-200">
                        {tr(`APK t/m ${v.apkGeldigTot}`, `MOT until ${v.apkGeldigTot}`)}
                      </span>
                    ) : projectInfo ? (
                      <Link
                        href={`/auto/${v.cleanKenteken}`}
                        title={tVal(projectInfo.fase)}
                        className="whitespace-nowrap inline-flex items-center gap-1.5 border border-amber-800/70 bg-amber-950/25 hover:border-amber-600 text-amber-200 px-2 py-0.5 rounded-sm text-[11px] transition-colors"
                      >
                        <span>{tr('Project · In herstel', 'Project · Restoring')}</span>
                      </Link>
                    ) : (
                      <span className="whitespace-nowrap text-neutral-500">
                        {tr('Geen APK', 'No MOT')}
                      </span>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2.5">
                      {hasUserPhotos && photoInfo && (
                        <Link
                          href={`/auto/${v.cleanKenteken}?tab=fotos`}
                          className="inline-flex items-center gap-1.5 border border-neutral-700 hover:border-white text-white pl-1 pr-2 py-0.5 rounded-sm transition-colors"
                        >
                          <span className="relative w-4 h-4 overflow-hidden bg-neutral-900 shrink-0">
                            <Image
                              src={photoInfo.coverUrl}
                              alt={`Foto ${v.kenteken}`}
                              fill
                              unoptimized
                              sizes="16px"
                              className="object-cover"
                            />
                          </span>
                          <span className="tabular-nums text-[11px]">
                            {photoInfo.count}{' '}
                            {photoInfo.count === 1
                              ? tr('foto', 'photo')
                              : tr("foto's", 'photos')}
                          </span>
                        </Link>
                      )}

                      {!v.apkIsGeldig && (
                        <button
                          type="button"
                          onClick={() =>
                            openProjectModalAuth({
                              kenteken: v.kenteken,
                              model: v.model,
                              handelsbenaming: v.handelsbenaming,
                              bouwjaar: v.bouwjaar,
                            })
                          }
                          className="whitespace-nowrap text-neutral-400 hover:text-white transition-colors"
                        >
                          {projectInfo
                            ? tr('Project wijzigen', 'Edit project')
                            : tr('Project?', 'Project?')}
                        </button>
                      )}

                      {canScrap && (
                        <button
                          type="button"
                          onClick={() =>
                            openScrapModalAuth({
                              kenteken: v.kenteken,
                              model: v.model,
                              handelsbenaming: v.handelsbenaming,
                              bouwjaar: v.bouwjaar,
                              apkIsGeldig: v.apkIsGeldig,
                            })
                          }
                          className="whitespace-nowrap text-neutral-500 hover:text-white transition-colors"
                        >
                          {tr('Gesloopt?', 'Scrapped?')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 4. Paginering */}
        {!isInitialLoad && !onlyWithPhotos && totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span className="tabular-nums">
              {tr('Pagina', 'Page')} <span className="text-white">{page}</span> {tr('van', 'of')}{' '}
              <span className="text-white">{totalPages.toLocaleString(numLocale)}</span>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-sm border border-neutral-800 hover:border-neutral-600 text-white disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{tr('Vorige', 'Previous')}</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-sm border border-neutral-800 hover:border-neutral-600 text-white disabled:opacity-30 transition-colors"
              >
                <span>{tr('Volgende', 'Next')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      <ReportScrappedModal
        isOpen={isScrapModalOpen}
        onClose={() => setIsScrapModalOpen(false)}
        initialVehicle={scrapModalVehicle}
      />

      <ReportProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        initialVehicle={projectModalVehicle}
      />
    </div>
  );
}

export default function OverlevingsregisterPage() {
  return (
    <Suspense
      fallback={
        <div className="p-16 text-center text-sm text-neutral-500">
          P80 Overlevingsregister laden...
        </div>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}
