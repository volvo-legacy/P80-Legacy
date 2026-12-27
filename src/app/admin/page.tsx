'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Download, Copy, Check } from 'lucide-react';
import { VolvoStore, ArchiveBackupPayload, AdminMemberRecord } from '@/lib/store';
import {
  VolvoCar,
  EigenaarRecord,
  FotoItem,
  VerhaalRecord,
  OnderhoudRecord,
  ModificatieRecord,
  SchadeRecord,
  ProjectMelding,
  ProjectFase,
  SloopMelding,
  SloopReden,
  TransmissieType,
  UserRole,
  OwnerSlotType,
} from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { cleanKenteken } from '@/utils/kenteken';
import { useLanguage } from '@/i18n/LanguageContext';

type AdminTab =
  | 'bezoekers'
  | 'claims'
  | 'leden'
  | 'projecten'
  | 'sloop'
  | 'bijdragen'
  | 'autos'
  | 'berichten'
  | 'branding'
  | 'systeem';

const ADMIN_BRANDING_ASSETS = [
  {
    id: 'avatar',
    title: 'Facebook Profielfoto (Rond & Vierkant)',
    dimensions: '800 × 800 px · PNG',
    description:
      'Speciaal uitgelijnd voor de ronde uitsnede op Facebook en Instagram, zodat het P80 Legacy-embleem en het NL-accent perfect gecentreerd blijven.',
    url: '/api/branding/facebook-avatar.png',
    filename: 'p80-legacy-facebook-avatar.png',
    previewClass:
      'aspect-square max-w-[240px] mx-auto rounded-full overflow-hidden border border-neutral-700',
  },
  {
    id: 'cover',
    title: 'Facebook Omslagfoto / Banner',
    dimensions: '1640 × 924 px · PNG (Retina)',
    description:
      'Exact op 2× Facebook-formaat met ruime marges, zodat er zowel op mobiele telefoons als op brede computerschermen geen enkele letter wegvalt.',
    url: '/api/branding/facebook-cover.png',
    filename: 'p80-legacy-facebook-cover.png',
    previewClass:
      'aspect-[1640/924] w-full overflow-hidden border border-neutral-800 rounded-sm',
  },
  {
    id: 'post',
    title: 'Eerste Aankondigingspost',
    dimensions: '1200 × 630 px · PNG',
    description:
      'Kant-en-klaar beeld voor je eerste welkomstbericht op de nieuwe Facebook-pagina of om te delen in Nederlandse Volvo 850 / V70 / C70 groepen.',
    url: '/api/branding/facebook-post.png',
    filename: 'p80-legacy-facebook-post.png',
    previewClass:
      'aspect-[1200/630] w-full overflow-hidden border border-neutral-800 rounded-sm',
  },
  {
    id: 'logo',
    title: 'Transparant Logo / Watermerk',
    dimensions: '1000 × 1000 px · Transparante PNG',
    description:
      'Los logo zonder achtergrond — ideaal om klein in een hoekje van eigen meeting- of autofoto’s te plaatsen.',
    url: '/api/branding/p80-logo-transparent.png',
    filename: 'p80-logo-transparent.png',
    previewClass:
      'aspect-square max-w-[240px] mx-auto overflow-hidden border border-dashed border-neutral-700 bg-neutral-900/40 rounded-sm',
  },
];

const ADMIN_SUGGESTED_POST_TEXT = `Nieuw voor alle liefhebbers van de Volvo 850, S70, V70 en C70 (1e generatie): P80 Legacy! 🇸🇪

Op https://p80legacy.nl vind je het live Nederlandse P80 Overlevingsregister én ons gezamenlijke erfgoedarchief:
• Bekijk hoeveel 850, S70, V70 en C70 modellen (zoals de T-5R en R) er nog op Nederlands kenteken staan
• Zoek je huidige of vroegere Volvo op kenteken en bekijk direct de RDW- en APK-historie
• Meld je gratis aan als (oud-)eigenaar en voeg foto’s, onderhoud en verhalen toe zodat de historie van jouw Volvo bewaard blijft!

Staat jouw P80 er al met foto tussen? Neem een kijkje op https://p80legacy.nl`;

interface ContactReplyEntry {
  repliedAt: string;
  subject: string;
  body: string;
  viaEmail: boolean;
  viaInApp: boolean;
}

interface ContactMessageItem {
  id: string;
  naam: string;
  email: string;
  bericht: string;
  createdAt: string;
  isOutgoing?: boolean;
  replies?: ContactReplyEntry[];
}

interface CloudBackupItem {
  name: string;
  sizeBytes: number;
  createdAt: string;
}

interface AnalyticsSummary {
  today: { views: number; uniques: number };
  last7Days: { views: number; uniques: number };
  last30Days: { views: number; uniques: number };
  dailySeries: { date: string; views: number; uniques: number }[];
  topPlates: { cleanKenteken: string; kenteken: string; views: number }[];
  topPages: { path: string; views: number }[];
  topReferrers: { source: string; views: number }[];
}

interface ApkArchiveAdminMeta {
  totalVehiclesWithHistory: number;
  totalInspections: number;
  syncedShards: string[];
  baselineCompletedAt?: string;
  lastSyncedAt: string;
}

type ContributionFilter = 'alle' | 'foto' | 'verhaal' | 'onderhoud' | 'modificatie' | 'schade';

export default function AdminPage() {
  const { tr, tVal } = useLanguage();
  const [authChecking, setAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [usingDefaultPassword, setUsingDefaultPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('bezoekers');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Archiefdata
  const [cars, setCars] = useState<VolvoCar[]>([]);
  const [owners, setOwners] = useState<EigenaarRecord[]>([]);
  const [photos, setPhotos] = useState<FotoItem[]>([]);
  const [stories, setStories] = useState<VerhaalRecord[]>([]);
  const [maintenance, setMaintenance] = useState<OnderhoudRecord[]>([]);
  const [mods, setMods] = useState<ModificatieRecord[]>([]);
  const [damages, setDamages] = useState<SchadeRecord[]>([]);
  const [scrapped, setScrapped] = useState<SloopMelding[]>([]);
  const [projects, setProjects] = useState<ProjectMelding[]>([]);
  const [members, setMembers] = useState<AdminMemberRecord[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessageItem[]>([]);
  const [resendConfigured, setResendConfigured] = useState(false);
  const [showResendSetupHelp, setShowResendSetupHelp] = useState(false);
  const [replyingMessageId, setReplyingMessageId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState({
    subject: '',
    body: '',
    sendEmail: true,
    sendInApp: false,
    targetUserId: '',
  });
  const [isComposingNewMsg, setIsComposingNewMsg] = useState(false);
  const [composeDraft, setComposeDraft] = useState({
    toEmail: '',
    toName: '',
    targetUserId: '',
    subject: 'Bericht van P80 Legacy Beheer',
    body: '',
    sendEmail: true,
    sendInApp: false,
  });
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [cloudBackups, setCloudBackups] = useState<CloudBackupItem[]>([]);
  const [isCreatingCloudBackup, setIsCreatingCloudBackup] = useState(false);
  const [restoringBackupName, setRestoringBackupName] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);
  const [apkMeta, setApkMeta] = useState<ApkArchiveAdminMeta | null>(null);
  const [isSyncingApkArchive, setIsSyncingApkArchive] = useState(false);

  // Filters
  const [claimFilter, setClaimFilter] = useState<'alle' | 'huidig' | 'voormalig' | 'conflict'>('alle');
  const [claimQuery, setClaimQuery] = useState('');
  const [memberQuery, setMemberQuery] = useState('');
  const [memberRoleFilter, setMemberRoleFilter] = useState<'alle' | UserRole>('alle');
  const [scrapQuery, setScrapQuery] = useState('');
  const [projectQuery, setProjectQuery] = useState('');

  const [contribType, setContribType] = useState<ContributionFilter>('alle');
  const [contribQuery, setContribQuery] = useState('');

  const [carQuery, setCarQuery] = useState('');
  const [showRdwOnlyCars, setShowRdwOnlyCars] = useState(false);

  // Inline edit states
  const [editingMemberKey, setEditingMemberKey] = useState<string | null>(null);
  const [memberEditDraft, setMemberEditDraft] = useState({ naam: '', email: '', password: '' });
  const [memberEditError, setMemberEditError] = useState<string | null>(null);
  const [isSavingMemberEdit, setIsSavingMemberEdit] = useState(false);

  const [linkingOwnerId, setLinkingOwnerId] = useState<string | null>(null);
  const [ownerLinkDraft, setOwnerLinkDraft] = useState({ email: '', naam: '' });
  const [ownerLinkError, setOwnerLinkError] = useState<string | null>(null);

  const [editingOwnerId, setEditingOwnerId] = useState<string | null>(null);
  const [ownerEditDraft, setOwnerEditDraft] = useState<{
    naam: string;
    periode: string;
    isHuidig: boolean;
    slotType: OwnerSlotType;
    opmerking: string;
  }>({
    naam: '',
    periode: '',
    isHuidig: true,
    slotType: 'huidig',
    opmerking: '',
  });

  const [linkingContribKey, setLinkingContribKey] = useState<string | null>(null);
  const [contribLinkDraft, setContribLinkDraft] = useState({ email: '', naam: '' });
  const [contribLinkError, setContribLinkError] = useState<string | null>(null);

  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [photoDraft, setPhotoDraft] = useState({ titel: '', omschrijving: '', jaar: 1998 });

  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [storyDraft, setStoryDraft] = useState({ titel: '', tekst: '', periode: '' });

  const [editingMaintId, setEditingMaintId] = useState<string | null>(null);
  const [maintDraft, setMaintDraft] = useState<{
    onderdeel: OnderhoudRecord['onderdeel'];
    datum: string;
    kilometerstand: number;
    omschrijving: string;
  }>({
    onderdeel: 'Distributieriem',
    datum: '',
    kilometerstand: 0,
    omschrijving: '',
  });

  const [editingModId, setEditingModId] = useState<string | null>(null);
  const [modDraft, setModDraft] = useState<{
    categorie: ModificatieRecord['categorie'];
    titel: string;
    datum: string;
    omschrijving: string;
  }>({
    categorie: 'Motor',
    titel: '',
    datum: '',
    omschrijving: '',
  });

  const [editingDamageId, setEditingDamageId] = useState<string | null>(null);
  const [damageDraft, setDamageDraft] = useState<{
    herstelstatus: SchadeRecord['herstelstatus'];
    datum: string;
    omschrijving: string;
  }>({
    herstelstatus: 'Volledig hersteld',
    datum: '',
    omschrijving: '',
  });

  const [editingScrapId, setEditingScrapId] = useState<string | null>(null);
  const [scrapDraft, setScrapDraft] = useState<{
    reden: SloopReden;
    jaar: number;
    toelichting: string;
  }>({
    reden: 'Gedemonteerd / donorauto',
    jaar: 2026,
    toelichting: '',
  });

  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projectDraft, setProjectDraft] = useState<{
    fase: ProjectFase;
    streefjaar: string;
    toelichting: string;
  }>({
    fase: 'Technisch herstel (motor / bak / onderstel)',
    streefjaar: '',
    toelichting: '',
  });

  const [editingCarPlate, setEditingCarPlate] = useState<string | null>(null);
  const [carDraft, setCarDraft] = useState<{
    uitvoering: string;
    kleur: string;
    motor: string;
    transmissie: TransmissieType;
  }>({
    uitvoering: '',
    kleur: '',
    motor: '',
    transmissie: 'Handgeschakeld (5-bak)',
  });

  const [assigningCarPlate, setAssigningCarPlate] = useState<string | null>(null);
  const [assignDraft, setAssignDraft] = useState<{
    email: string;
    naam: string;
    periode: string;
    isHuidig: boolean;
    slotType: OwnerSlotType;
    opmerking: string;
  }>({
    email: '',
    naam: '',
    periode: '',
    isHuidig: true,
    slotType: 'huidig',
    opmerking: '',
  });
  const [assignError, setAssignError] = useState<string | null>(null);

  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedPostText, setCopiedPostText] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const loadArchiveData = () => {
    setCars(VolvoStore.getCars());
    setOwners(VolvoStore.getAllOwners());
    setPhotos(VolvoStore.getAllPhotos());
    setStories(VolvoStore.getAllStories());
    setMaintenance(VolvoStore.getAllMaintenance());
    setMods(VolvoStore.getAllMods());
    setDamages(VolvoStore.getAllDamages());
    setScrapped(VolvoStore.getAllScrapped());
    setProjects(VolvoStore.getAllProjects());
    setMembers(VolvoStore.getAllMembers());
  };

  useEffect(() => {
    fetch('/api/admin/auth')
      .then((res) => (res.ok ? res.json() : { authenticated: false }))
      .then((data: { authenticated?: boolean; usingDefaultPassword?: boolean }) => {
        setIsAuthenticated(Boolean(data.authenticated));
        setUsingDefaultPassword(Boolean(data.usingDefaultPassword));
      })
      .catch(() => {
        setIsAuthenticated(false);
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  const loadContactMessages = () => {
    fetch('/api/contact')
      .then((res) => (res.ok ? res.json() : { messages: [] }))
      .then((data: { messages?: ContactMessageItem[]; resendConfigured?: boolean }) => {
        setContactMessages(Array.isArray(data.messages) ? data.messages : []);
        if (typeof data.resendConfigured === 'boolean') {
          setResendConfigured(data.resendConfigured);
        }
      })
      .catch(() => {});
  };

  const loadCloudBackups = () => {
    fetch('/api/admin/backups')
      .then((res) => (res.ok ? res.json() : { backups: [] }))
      .then((data: { backups?: CloudBackupItem[] }) => {
        setCloudBackups(Array.isArray(data.backups) ? data.backups : []);
      })
      .catch(() => {});
  };

  const loadAnalytics = () => {
    setIsLoadingAnalytics(true);
    fetch('/api/analytics')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AnalyticsSummary | null) => {
        if (data && data.today) {
          setAnalytics(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        setIsLoadingAnalytics(false);
      });
  };

  const loadApkArchiveMeta = () => {
    fetch('/api/admin/apk-archive')
      .then((res) => (res.ok ? res.json() : { meta: null }))
      .then((data: { meta?: ApkArchiveAdminMeta | null }) => {
        if (data && data.meta) {
          setApkMeta(data.meta);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    loadArchiveData();
    loadContactMessages();
    loadCloudBackups();
    loadAnalytics();
    loadApkArchiveMeta();
    VolvoStore.syncFromCloud().catch(() => {});
    VolvoStore.refreshMembers().catch(() => {});
    window.addEventListener('p80legacy_storage_updated', loadArchiveData);
    return () => window.removeEventListener('p80legacy_storage_updated', loadArchiveData);
  }, [isAuthenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim()) return;
    setIsSubmittingAuth(true);
    setAuthError(null);

    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { authenticated?: boolean; error?: string };

      if (res.ok && data.authenticated) {
        setIsAuthenticated(true);
        setPasswordInput('');
      } else {
        setAuthError(data.error || 'Aanmelden mislukt.');
      }
    } catch {
      setAuthError('Kon beheerserver niet bereiken.');
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' }).catch(() => {});
    VolvoStore.clearAdminMemoryCache();
    setIsAuthenticated(false);
  };

  // Automatische conflictdetectie: kentekens met >1 geregistreerde huidige eigenaar
  const conflictPlatesSet = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of owners) {
      if (!o.isHuidig) continue;
      const ck = cleanKenteken(o.carKenteken);
      counts.set(ck, (counts.get(ck) || 0) + 1);
    }
    const set = new Set<string>();
    for (const [ck, cnt] of counts.entries()) {
      if (cnt > 1) set.add(ck);
    }
    return set;
  }, [owners]);

  // Gefilterde lijsten
  const filteredOwners = useMemo(() => {
    return owners.filter((o) => {
      if (claimFilter === 'huidig' && !o.isHuidig) return false;
      if (claimFilter === 'voormalig' && o.isHuidig) return false;
      if (claimFilter === 'conflict' && !conflictPlatesSet.has(cleanKenteken(o.carKenteken))) {
        return false;
      }
      if (claimQuery.trim()) {
        const q = claimQuery.toLowerCase().trim();
        const cleanQ = cleanKenteken(q);
        return (
          cleanKenteken(o.carKenteken).includes(cleanQ) ||
          o.carKenteken.toLowerCase().includes(q) ||
          o.naam.toLowerCase().includes(q) ||
          (o.opmerking || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [owners, claimFilter, claimQuery, conflictPlatesSet]);

  const unifiedContributions = useMemo(() => {
    const items: {
      id: string;
      kind: Exclude<ContributionFilter, 'alle'>;
      kindLabel: string;
      kenteken: string;
      datum: string;
      auteur: string;
      userEmail?: string;
      userId?: string;
      titel: string;
      tekst: string;
      photoUrl?: string;
      jaar?: number;
      periode?: string;
    }[] = [];

    for (const p of photos) {
      items.push({
        id: p.id,
        kind: 'foto',
        kindLabel: 'Foto',
        kenteken: p.carKenteken,
        datum: p.datum,
        auteur: p.toegevoegdDoor,
        userEmail: p.userEmail,
        userId: p.userId,
        titel: p.titel,
        tekst: p.omschrijving,
        photoUrl: p.url,
        jaar: p.jaar,
      });
    }
    for (const s of stories) {
      items.push({
        id: s.id,
        kind: 'verhaal',
        kindLabel: 'Verhaal',
        kenteken: s.carKenteken,
        datum: s.datum,
        auteur: s.auteur,
        userEmail: s.userEmail,
        userId: s.userId,
        titel: s.titel,
        tekst: s.tekst,
        periode: s.periode,
      });
    }
    for (const m of maintenance) {
      items.push({
        id: m.id,
        kind: 'onderhoud',
        kindLabel: `Onderhoud · ${m.onderdeel}`,
        kenteken: m.carKenteken,
        datum: m.datum,
        auteur: m.toegevoegdDoor,
        userEmail: m.userEmail,
        userId: m.userId,
        titel: `${m.onderdeel} (${m.kilometerstand.toLocaleString('nl-NL')} km)`,
        tekst: m.omschrijving,
      });
    }
    for (const mod of mods) {
      items.push({
        id: mod.id,
        kind: 'modificatie',
        kindLabel: `Modificatie · ${mod.categorie}`,
        kenteken: mod.carKenteken,
        datum: mod.datum,
        auteur: mod.toegevoegdDoor,
        userEmail: mod.userEmail,
        userId: mod.userId,
        titel: mod.titel,
        tekst: mod.omschrijving,
      });
    }
    for (const d of damages) {
      items.push({
        id: d.id,
        kind: 'schade',
        kindLabel: `Schade · ${d.herstelstatus}`,
        kenteken: d.carKenteken,
        datum: d.datum,
        auteur: d.toegevoegdDoor,
        userEmail: d.userEmail,
        userId: d.userId,
        titel: d.herstelstatus,
        tekst: d.omschrijving,
      });
    }

    return items.filter((item) => {
      if (contribType !== 'alle' && item.kind !== contribType) return false;
      if (contribQuery.trim()) {
        const q = contribQuery.toLowerCase().trim();
        const cleanQ = cleanKenteken(q);
        return (
          cleanKenteken(item.kenteken).includes(cleanQ) ||
          item.kenteken.toLowerCase().includes(q) ||
          item.titel.toLowerCase().includes(q) ||
          item.tekst.toLowerCase().includes(q) ||
          item.auteur.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [photos, stories, maintenance, mods, damages, contribType, contribQuery]);

  const filteredCars = useMemo(() => {
    return cars.filter((c) => {
      if (!showRdwOnlyCars && c.isRdwRegisterOnly) return false;
      if (carQuery.trim()) {
        const q = carQuery.toLowerCase().trim();
        const cleanQ = cleanKenteken(q);
        return (
          c.cleanKenteken.toLowerCase().includes(cleanQ.toLowerCase()) ||
          c.kenteken.toLowerCase().includes(q) ||
          c.model.toLowerCase().includes(q) ||
          c.uitvoering.toLowerCase().includes(q) ||
          c.kleur.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [cars, showRdwOnlyCars, carQuery]);

  const enrichedMembers = useMemo(() => {
    const matchesMember = (
      recUserId: string | undefined,
      recEmail: string | undefined,
      recName: string | undefined,
      m: AdminMemberRecord
    ) => {
      if (recUserId && m.id && recUserId === m.id) return true;
      if (recEmail && m.email && recEmail.trim().toLowerCase() === m.email.trim().toLowerCase()) {
        return true;
      }
      if (
        !recUserId &&
        !recEmail &&
        m.naam.trim() &&
        (recName || '').trim().toLowerCase() === m.naam.trim().toLowerCase()
      ) {
        return true;
      }
      return false;
    };

    return members
      .map((m) => {
        const memberClaims = owners.filter((o) =>
          matchesMember(o.userId, o.userEmail, o.naam, m)
        );
        const memberPhotos = photos.filter((p) =>
          matchesMember(p.userId, p.userEmail, p.toegevoegdDoor, m)
        );
        const memberStories = stories.filter((s) =>
          matchesMember(s.userId, s.userEmail, s.auteur, m)
        );
        const memberMaint = maintenance.filter((mt) =>
          matchesMember(mt.userId, mt.userEmail, mt.toegevoegdDoor, m)
        );
        const claimedPlates = Array.from(new Set(memberClaims.map((c) => c.carKenteken)));

        return {
          ...m,
          claimedPlates,
          claimsCount: memberClaims.length,
          photosCount: memberPhotos.length,
          storiesCount: memberStories.length,
          maintCount: memberMaint.length,
        };
      })
      .filter((m) => {
        if (memberRoleFilter !== 'alle' && m.rol !== memberRoleFilter) return false;
        if (memberQuery.trim()) {
          const q = memberQuery.toLowerCase().trim();
          const cleanQ = cleanKenteken(q);
          return (
            m.naam.toLowerCase().includes(q) ||
            m.email.toLowerCase().includes(q) ||
            m.rol.toLowerCase().includes(q) ||
            m.claimedPlates.some(
              (p) => p.toLowerCase().includes(q) || cleanKenteken(p).includes(cleanQ)
            )
          );
        }
        return true;
      });
  }, [members, owners, photos, stories, maintenance, memberRoleFilter, memberQuery]);

  const handleDeleteContribution = (kind: Exclude<ContributionFilter, 'alle'>, id: string) => {
    if (kind === 'foto') VolvoStore.deletePhoto(id);
    if (kind === 'verhaal') VolvoStore.deleteStory(id);
    if (kind === 'onderhoud') VolvoStore.deleteMaintenance(id);
    if (kind === 'modificatie') VolvoStore.deleteMod(id);
    if (kind === 'schade') VolvoStore.deleteDamage(id);
    showNotice('Bijdrage verwijderd en historie-score bijgewerkt.');
  };

  const handleExportJson = () => {
    const payload = VolvoStore.exportFullArchive();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const datePart = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `p80-legacy-backup-${datePart}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Volledige back-up gedownload.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<ArchiveBackupPayload>;
        const result = VolvoStore.importFullArchive(parsed);
        if (result.ok) {
          loadArchiveData();
          showNotice('Back-up succesvol ingeladen.');
        } else {
          showNotice(result.error || 'Importeren mislukt.');
        }
      } catch {
        showNotice('Ongeldig JSON-bestand.');
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  if (authChecking) {
    return (
      <div className="flex-1 flex items-center justify-center p-12 text-sm text-neutral-500">
        {tr('Beheerstatus controleren...', 'Checking admin session...')}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // AANMELDSCHERM
  // ---------------------------------------------------------------------------
  if (!isAuthenticated) {
    return (
      <div className="flex-1 flex items-center justify-center px-4 py-20">
        <div className="w-full max-w-md border border-neutral-800 bg-neutral-950 p-8 sm:p-10 space-y-6">
          <div className="space-y-2">
            <div className="text-xs uppercase tracking-[0.18em] text-neutral-500">
              P80 Legacy · {tr('Beheer', 'Admin')}
            </div>
            <h1 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
              {tr('Aanmelden als beheerder', 'Administrator sign in')}
            </h1>
            <p className="text-sm text-neutral-400 leading-relaxed">
              {tr(
                "Beheer eigendomsclaims, foto's, verhalen, auto-pagina's en archiefback-ups.",
                'Moderate ownership claims, photos, stories, car pages and archive backups.'
              )}
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="text-xs uppercase tracking-[0.14em] text-neutral-400 block"
              >
                {tr('Beheerwachtwoord', 'Admin password')}
              </label>
              <input
                id="admin-password"
                type="password"
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder={tr('Voer wachtwoord in', 'Enter password')}
                autoFocus
                className="w-full bg-neutral-900 border border-neutral-700 focus:border-white text-white px-3.5 py-3 rounded-sm text-sm focus:outline-none transition-colors"
              />
            </div>

            {authError && (
              <p className="text-xs text-rose-300 border border-rose-900 bg-rose-950/50 px-3 py-2 rounded-sm">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmittingAuth || !passwordInput.trim()}
              className="w-full bg-white hover:bg-neutral-200 text-neutral-950 font-medium py-3 rounded-sm text-sm transition-colors disabled:opacity-40"
            >
              {isSubmittingAuth
                ? tr('Controleren...', 'Verifying...')
                : tr('Aanmelden', 'Sign in')}
            </button>
          </form>

          {usingDefaultPassword && (
            <div className="pt-4 border-t border-neutral-800 text-xs text-neutral-500 leading-relaxed">
              {tr('Lokale ontwikkelmodus zonder ', 'Local development mode without ')}
              <code className="text-neutral-300">ADMIN_PASSWORD</code> {tr('in', 'in')}{' '}
              <code className="text-neutral-300">.env.local</code>.{' '}
              {tr('Standaard wachtwoord:', 'Default password:')}{' '}
              <code className="text-neutral-200 font-mono">p80-admin</code>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // BEHEERDASHBOARD
  // ---------------------------------------------------------------------------
  const activeArchiveCarsCount = cars.filter((c) => !c.isRdwRegisterOnly).length;
  const currentOwnersCount = owners.filter((o) => o.isHuidig).length;
  const totalContributionsCount =
    photos.length + stories.length + maintenance.length + mods.length + damages.length;

  const tabs: { id: AdminTab; label: string; count?: number }[] = [
    {
      id: 'bezoekers',
      label: tr('Bezoekers', 'Visitors'),
      count: analytics ? analytics.today.uniques : undefined,
    },
    {
      id: 'claims',
      label: tr('Eigenaren', 'Owners'),
      count: owners.length,
    },
    {
      id: 'leden',
      label: tr('Leden & accounts', 'Members & accounts'),
      count: members.length,
    },
    {
      id: 'projecten',
      label: tr("Projectauto's", 'Project cars'),
      count: projects.length,
    },
    {
      id: 'sloop',
      label: tr('Sloopmeldingen', 'Scrapped reports'),
      count: scrapped.length,
    },
    {
      id: 'bijdragen',
      label: tr("Foto's & bijdragen", 'Photos & contributions'),
      count: totalContributionsCount,
    },
    {
      id: 'autos',
      label: tr("Auto-pagina's", 'Car pages'),
      count: activeArchiveCarsCount,
    },
    {
      id: 'berichten',
      label: tr('Berichten', 'Messages'),
      count: contactMessages.length,
    },
    { id: 'branding', label: tr('Branding & Promotie', 'Branding & Promo') },
    { id: 'systeem', label: tr('Back-up & systeem', 'Backup & system') },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 flex-1 w-full">
      {/* 1. Kopbalk */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
            {tr('Beheeromgeving', 'Administration')}
          </div>
          <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
            P80 Legacy Admin
          </h1>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="self-start sm:self-auto text-xs uppercase tracking-[0.14em] text-neutral-400 hover:text-white border border-neutral-800 hover:border-neutral-600 px-4 py-2.5 rounded-sm transition-colors"
        >
          {tr('Uitloggen', 'Sign out')}
        </button>
      </div>

      {/* Statusmelding bij acties */}
      {statusNotice && (
        <div className="border border-neutral-700 bg-neutral-900 px-4 py-3 text-xs text-neutral-200 rounded-sm">
          {statusNotice}
        </div>
      )}

      {/* 2. Kerncijfers */}
      <div className="grid grid-cols-2 lg:grid-cols-6 border-t border-l border-neutral-800">
        <button
          type="button"
          onClick={() => setActiveTab('bezoekers')}
          className="border-r border-b border-neutral-800 p-5 space-y-1 text-left hover:bg-neutral-900/50 transition-colors cursor-pointer"
        >
          <div className="text-xs text-neutral-500">
            {tr('Bezoekers vandaag', 'Visitors today')}
          </div>
          <div className="text-3xl font-light text-white tabular-nums">
            {analytics ? analytics.today.uniques : '—'}
          </div>
          <div className="text-[11px] text-neutral-500 tabular-nums">
            {analytics
              ? `${analytics.today.views} ${tr('weergaves', 'views')} · 7d: ${analytics.last7Days.uniques}`
              : tr('Laden...', 'Loading...')}
          </div>
        </button>
        <div className="border-r border-b border-neutral-800 p-5 space-y-1">
          <div className="text-xs text-neutral-500">
            {tr('Geregistreerde leden', 'Registered members')}
          </div>
          <div className="text-3xl font-light text-white tabular-nums">{members.length}</div>
        </div>
        <div className="border-r border-b border-neutral-800 p-5 space-y-1">
          <div className="text-xs text-neutral-500">
            {tr("Actieve auto-pagina's", 'Active car pages')}
          </div>
          <div className="text-3xl font-light text-white tabular-nums">{activeArchiveCarsCount}</div>
        </div>
        <div className="border-r border-b border-neutral-800 p-5 space-y-1">
          <div className="text-xs text-neutral-500">
            {tr('Geregistreerde eigenaren', 'Registered owners')}
          </div>
          <div className="text-3xl font-light text-white tabular-nums">{owners.length}</div>
        </div>
        <div className="border-r border-b border-neutral-800 p-5 space-y-1">
          <div className="text-xs text-neutral-500">
            {tr("Gebruikersfoto's", 'User photos')}
          </div>
          <div className="text-3xl font-light text-white tabular-nums">{photos.length}</div>
        </div>
        <div className="border-r border-b border-neutral-800 p-5 space-y-1">
          <div className="text-xs text-neutral-500">
            {tr('Verhalen & onderhoud', 'Stories & maintenance')}
          </div>
          <div className="text-3xl font-light text-white tabular-nums">
            {stories.length + maintenance.length + mods.length}
          </div>
        </div>
      </div>

      {/* 3. Navigatie-tabs */}
      <div className="border-b border-neutral-800 flex flex-wrap gap-6 text-sm">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative pb-3.5 transition-colors ${
                active ? 'text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="ml-2 text-xs text-neutral-500 tabular-nums">({tab.count})</span>
              )}
              {active && <span className="absolute left-0 right-0 bottom-0 h-px bg-white" />}
            </button>
          );
        })}
      </div>

      {/* TAB 0: BEZOEKERS & VERKEER */}
      {activeTab === 'bezoekers' && (
        <section className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-neutral-400">
              {tr(
                '100% cookieloze, AVG-vriendelijke bezoekersstatistieken (geen IP-opslag of trackingcookies). Bezoeken van zoekmachine-bots en je eigen /admin-sessies worden automatisch uitgefilterd.',
                '100% cookieless, GDPR-friendly visitor analytics (no IP storage or tracking cookies). Bot traffic and /admin views are excluded automatically.'
              )}
            </p>
            <button
              type="button"
              onClick={loadAnalytics}
              disabled={isLoadingAnalytics}
              className="self-start sm:self-auto px-3 py-1.5 rounded-sm border border-neutral-800 hover:border-neutral-600 text-xs text-neutral-300 hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isLoadingAnalytics ? tr('Laden...', 'Loading...') : tr('Vernieuwen', 'Refresh')}
            </button>
          </div>

          {/* Periode-overzicht: Vandaag / 7 dagen / 30 dagen */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="border border-neutral-800 bg-neutral-950 p-5 rounded-sm space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                {tr('Vandaag', 'Today')}
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <div className="text-3xl font-light text-white tabular-nums">
                    {analytics ? analytics.today.uniques.toLocaleString('nl-NL') : '—'}
                  </div>
                  <div className="text-xs text-neutral-400">
                    {tr('Unieke bezoekers', 'Unique visitors')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-light text-neutral-200 tabular-nums">
                    {analytics ? analytics.today.views.toLocaleString('nl-NL') : '—'}
                  </div>
                  <div className="text-xs text-neutral-500">
                    {tr("Paginaweergaves", 'Pageviews')}
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-neutral-800 bg-neutral-950 p-5 rounded-sm space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                {tr('Afgelopen 7 dagen', 'Last 7 days')}
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <div className="text-3xl font-light text-white tabular-nums">
                    {analytics ? analytics.last7Days.uniques.toLocaleString('nl-NL') : '—'}
                  </div>
                  <div className="text-xs text-neutral-400">
                    {tr('Dagbezoekers', 'Daily visitors')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-light text-neutral-200 tabular-nums">
                    {analytics ? analytics.last7Days.views.toLocaleString('nl-NL') : '—'}
                  </div>
                  <div className="text-xs text-neutral-500">
                    {tr("Paginaweergaves", 'Pageviews')}
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-neutral-800 bg-neutral-950 p-5 rounded-sm space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                {tr('Afgelopen 30 dagen', 'Last 30 days')}
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <div className="text-3xl font-light text-white tabular-nums">
                    {analytics ? analytics.last30Days.uniques.toLocaleString('nl-NL') : '—'}
                  </div>
                  <div className="text-xs text-neutral-400">
                    {tr('Dagbezoekers', 'Daily visitors')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-light text-neutral-200 tabular-nums">
                    {analytics ? analytics.last30Days.views.toLocaleString('nl-NL') : '—'}
                  </div>
                  <div className="text-xs text-neutral-500">
                    {tr("Paginaweergaves", 'Pageviews')}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 14-daagse grafiek */}
          <div className="border border-neutral-800 bg-neutral-950 p-6 rounded-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                  {tr('Trendoverzicht', 'Traffic trend')}
                </div>
                <h3 className="text-base font-medium text-white">
                  {tr('Bezoekers & weergaves per dag (14 dagen)', 'Daily visitors & views (14 days)')}
                </h3>
              </div>
              <div className="flex items-center gap-4 text-xs text-neutral-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-white inline-block rounded-[1px]" />
                  {tr('Unieke bezoekers', 'Unique visitors')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-neutral-700 inline-block rounded-[1px]" />
                  {tr('Paginaweergaves', 'Pageviews')}
                </span>
              </div>
            </div>

            {(() => {
              const series = analytics?.dailySeries || [];
              const maxVal = Math.max(1, ...series.map((d) => Math.max(d.views, d.uniques)));

              if (series.length === 0) {
                return (
                  <p className="py-8 text-xs text-neutral-500">
                    {isLoadingAnalytics
                      ? tr('Grafiek laden...', 'Loading chart...')
                      : tr('Nog geen daggegevens beschikbaar.', 'No daily data available yet.')}
                  </p>
                );
              }

              return (
                <div
                  className="grid gap-1.5 sm:gap-2.5 pt-4 items-end h-44 border-b border-neutral-800 pb-2"
                  style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}
                >
                  {series.map((day) => {
                    const viewHeightPct = Math.max(day.views > 0 ? 6 : 1, Math.round((day.views / maxVal) * 100));
                    const uniqHeightPct = Math.max(
                      day.uniques > 0 ? 6 : 0,
                      Math.round((day.uniques / maxVal) * 100)
                    );
                    const shortDate = `${day.date.slice(8, 10)}/${day.date.slice(5, 7)}`;

                    return (
                      <div
                        key={day.date}
                        className="flex flex-col items-center justify-end h-full gap-1.5 group"
                        title={`${day.date}: ${day.uniques} bezoekers · ${day.views} weergaves`}
                      >
                        <div className="text-[10px] text-neutral-400 tabular-nums opacity-80 group-hover:text-white">
                          {day.uniques > 0 ? day.uniques : ''}
                        </div>
                        <div className="w-full flex-1 flex items-end justify-center">
                          <div
                            className="w-full max-w-[28px] bg-neutral-700/80 rounded-t-[2px] relative overflow-hidden transition-all"
                            style={{ height: `${viewHeightPct}%` }}
                          >
                            {uniqHeightPct > 0 && (
                              <div
                                className="absolute bottom-0 left-0 right-0 bg-white rounded-t-[1px]"
                                style={{
                                  height: `${Math.min(100, Math.round((day.uniques / Math.max(1, day.views)) * 100))}%`,
                                }}
                              />
                            )}
                          </div>
                        </div>
                        <div className="text-[10px] font-mono text-neutral-500 tabular-nums">
                          {shortDate}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* 3 kolommen: Populairste Kentekens / Herkomst / Top Pagina's */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Kolom 1: Populairste kentekens */}
            <div className="border border-neutral-800 bg-neutral-950 p-6 rounded-sm space-y-4">
              <div>
                <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                  {tr('Afgelopen 30 dagen', 'Last 30 days')}
                </div>
                <h3 className="text-base font-medium text-white">
                  {tr("Populairste kentekens", 'Most viewed plates')}
                </h3>
              </div>

              {!analytics || analytics.topPlates.length === 0 ? (
                <p className="text-xs text-neutral-500 py-4">
                  {tr(
                    "Zodra bezoekers auto-pagina's bekijken verschijnen hier de meest bezochte kentekens.",
                    'Once visitors view car pages, the most popular plates appear here.'
                  )}
                </p>
              ) : (
                <div className="divide-y divide-neutral-800 border-t border-neutral-800">
                  {analytics.topPlates.map((item) => {
                    const matchedCar = cars.find((c) => c.cleanKenteken === item.cleanKenteken);
                    return (
                      <div
                        key={item.cleanKenteken}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Link href={`/auto/${item.cleanKenteken}`} className="shrink-0">
                            <KentekenBadge kenteken={item.kenteken} size="sm" />
                          </Link>
                          {matchedCar && (
                            <span className="text-neutral-400 truncate">
                              {matchedCar.model} {matchedCar.uitvoering}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-white tabular-nums shrink-0">
                          {item.views}×
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Kolom 2: Herkomst (Facebook, Google, Direct, etc.) */}
            <div className="border border-neutral-800 bg-neutral-950 p-6 rounded-sm space-y-4">
              <div>
                <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                  {tr('Verkeersbronnen (30d)', 'Traffic sources (30d)')}
                </div>
                <h3 className="text-base font-medium text-white">
                  {tr('Waar bezoekers vandaan komen', 'Where visitors come from')}
                </h3>
              </div>

              {!analytics || analytics.topReferrers.length === 0 ? (
                <p className="text-xs text-neutral-500 py-4">
                  {tr(
                    'Nog geen externe verwijzingen gemeten (zoals Facebook, Google of WhatsApp).',
                    'No external referrals recorded yet (such as Facebook, Google or WhatsApp).'
                  )}
                </p>
              ) : (
                <div className="divide-y divide-neutral-800 border-t border-neutral-800">
                  {(() => {
                    const maxRef = Math.max(1, ...analytics.topReferrers.map((r) => r.views));
                    return analytics.topReferrers.map((ref) => (
                      <div key={ref.source} className="py-2.5 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-neutral-200 font-medium truncate">{ref.source}</span>
                          <span className="font-mono text-white tabular-nums shrink-0">
                            {ref.views}
                          </span>
                        </div>
                        <div className="h-1 w-full bg-neutral-900 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-neutral-300"
                            style={{ width: `${Math.max(4, Math.round((ref.views / maxRef) * 100))}%` }}
                          />
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              )}
            </div>

            {/* Kolom 3: Meest bekeken pagina's */}
            <div className="border border-neutral-800 bg-neutral-950 p-6 rounded-sm space-y-4">
              <div>
                <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                  {tr('Afgelopen 30 dagen', 'Last 30 days')}
                </div>
                <h3 className="text-base font-medium text-white">
                  {tr("Meest bekeken pagina's", 'Top pages')}
                </h3>
              </div>

              {!analytics || analytics.topPages.length === 0 ? (
                <p className="text-xs text-neutral-500 py-4">
                  {tr('Nog geen paginaweergaves geregistreerd.', 'No pageviews recorded yet.')}
                </p>
              ) : (
                <div className="divide-y divide-neutral-800 border-t border-neutral-800">
                  {analytics.topPages.map((pg) => (
                    <div
                      key={pg.path}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <Link
                        href={pg.path}
                        className="font-mono text-neutral-300 hover:text-white truncate underline-offset-4 hover:underline"
                      >
                        {pg.path === '/' ? '/ (Voorpagina)' : pg.path}
                      </Link>
                      <span className="font-mono text-white tabular-nums shrink-0">
                        {pg.views}×
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB 1: EIGENAREN BEHEREN */}
      {activeTab === 'claims' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(
                [
                  { id: 'alle', label: `${tr('Alle', 'All')} (${owners.length})` },
                  {
                    id: 'huidig',
                    label: `${tr('Huidige eigenaren', 'Current owners')} (${currentOwnersCount})`,
                  },
                  {
                    id: 'voormalig',
                    label: `${tr('Oud-eigenaren', 'Former owners')} (${
                      owners.length - currentOwnersCount
                    })`,
                  },
                  ...(conflictPlatesSet.size > 0
                    ? [
                        {
                          id: 'conflict' as const,
                          label: `${tr('Dubbele huidige eigenaar', 'Conflicts')} (${conflictPlatesSet.size})`,
                        },
                      ]
                    : []),
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setClaimFilter(f.id)}
                  className={`px-3.5 py-2 rounded-sm transition-colors ${
                    claimFilter === f.id
                      ? 'bg-white text-neutral-950 font-medium'
                      : 'bg-neutral-900 text-neutral-300 border border-neutral-800 hover:border-neutral-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={claimQuery}
              onChange={(e) => setClaimQuery(e.target.value)}
              placeholder={tr('Filter op kenteken of naam...', 'Filter by plate or name...')}
              className="bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2 rounded-sm text-xs w-full sm:w-64 focus:outline-none"
            />
          </div>

          {filteredOwners.length === 0 ? (
            <p className="py-8 text-sm text-neutral-500">
              {tr('Geen eigendomsclaims gevonden.', 'No ownership claims found.')}
            </p>
          ) : (
            <div className="divide-y divide-neutral-800 border-y border-neutral-800">
              {filteredOwners.map((owner) => {
                const isLinkingThisOwner = linkingOwnerId === owner.id;
                const isEditingThisOwner = editingOwnerId === owner.id;
                const hasConflict = conflictPlatesSet.has(cleanKenteken(owner.carKenteken));
                return (
                  <div key={owner.id} className="py-5 space-y-4">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start lg:items-center">
                      <div className="lg:col-span-2 flex items-center gap-3">
                        <Link href={`/auto/${cleanKenteken(owner.carKenteken)}`}>
                          <KentekenBadge kenteken={owner.carKenteken} size="sm" />
                        </Link>
                      </div>

                      <div className="lg:col-span-5 space-y-1">
                        <div className="text-sm text-white font-medium flex flex-wrap items-center gap-2">
                          <span>{owner.naam}</span>
                          <span className="text-neutral-500 font-normal">
                            · {tVal(owner.periode)} (
                            {owner.slotType === 'eerste_nl'
                              ? tr('1e eigenaar NL', '1st owner NL')
                              : owner.isHuidig
                              ? tr('Huidige eigenaar', 'Current owner')
                              : tr('Oud-eigenaar', 'Former owner')}
                            )
                          </span>
                          {hasConflict && owner.isHuidig && (
                            <span className="text-[11px] px-2 py-0.5 rounded-sm border border-amber-700 bg-amber-950/40 text-amber-200">
                              {tr('Conflict: meerdere huidige eigenaren', 'Conflict: multiple current owners')}
                            </span>
                          )}
                        </div>
                        {owner.userEmail ? (
                          <div className="text-xs text-neutral-400 font-mono">{owner.userEmail}</div>
                        ) : (
                          <div className="text-xs text-amber-300/90">
                            {tr(
                              'Nog niet aan account gekoppeld',
                              'Not linked to an account yet'
                            )}
                          </div>
                        )}
                        {owner.opmerking && (
                          <p className="text-xs text-neutral-400 leading-relaxed">
                            {owner.opmerking}
                          </p>
                        )}
                      </div>

                      <div className="lg:col-span-5 flex flex-wrap items-center lg:justify-end gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditingThisOwner) {
                              setEditingOwnerId(null);
                            } else {
                              setEditingOwnerId(owner.id);
                              setOwnerEditDraft({
                                naam: owner.naam,
                                periode: owner.periode,
                                isHuidig: owner.isHuidig,
                                slotType:
                                  owner.slotType || (owner.isHuidig ? 'huidig' : 'tussenliggend'),
                                opmerking: owner.opmerking || '',
                              });
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                        >
                          {tr('Bewerken', 'Edit')}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (isLinkingThisOwner) {
                              setLinkingOwnerId(null);
                              setOwnerLinkError(null);
                            } else {
                              setLinkingOwnerId(owner.id);
                              setOwnerLinkDraft({
                                email: owner.userEmail || '',
                                naam: owner.naam,
                              });
                              setOwnerLinkError(null);
                            }
                          }}
                          className={`px-2.5 py-1.5 rounded-sm border transition-colors ${
                            !owner.userEmail
                              ? 'border-amber-800/80 text-amber-200 hover:border-amber-500'
                              : 'border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600'
                          }`}
                        >
                          {owner.userEmail
                            ? tr('Account wijzigen', 'Change account')
                            : tr('Koppel account', 'Link account')}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            VolvoStore.deleteOwner(owner.id);
                            showNotice(
                              tr(
                                `Eigenaar ${owner.naam} verwijderd.`,
                                `Removed owner ${owner.naam}.`
                              )
                            );
                          }}
                          className="px-2.5 py-1.5 rounded-sm border border-neutral-800 text-neutral-400 hover:text-rose-300 hover:border-rose-900 transition-colors"
                        >
                          {tr('Verwijderen', 'Delete')}
                        </button>
                      </div>
                    </div>

                    {isEditingThisOwner && (
                      <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Naam eigenaar', 'Owner name')}
                            </label>
                            <input
                              type="text"
                              value={ownerEditDraft.naam}
                              onChange={(e) =>
                                setOwnerEditDraft({ ...ownerEditDraft, naam: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Bezitsperiode', 'Ownership period')}
                            </label>
                            <input
                              type="text"
                              value={ownerEditDraft.periode}
                              onChange={(e) =>
                                setOwnerEditDraft({ ...ownerEditDraft, periode: e.target.value })
                              }
                              placeholder="2018 - heden"
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Rol / tijdslot', 'Role / slot')}
                            </label>
                            <select
                              value={
                                ownerEditDraft.slotType === 'eerste_nl'
                                  ? 'eerste_nl'
                                  : ownerEditDraft.isHuidig
                                  ? 'huidig'
                                  : 'tussenliggend'
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === 'eerste_nl') {
                                  setOwnerEditDraft({
                                    ...ownerEditDraft,
                                    slotType: 'eerste_nl',
                                    isHuidig: false,
                                  });
                                } else if (val === 'huidig') {
                                  setOwnerEditDraft({
                                    ...ownerEditDraft,
                                    slotType: 'huidig',
                                    isHuidig: true,
                                  });
                                } else {
                                  setOwnerEditDraft({
                                    ...ownerEditDraft,
                                    slotType: 'tussenliggend',
                                    isHuidig: false,
                                  });
                                }
                              }}
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            >
                              <option value="huidig">
                                {tr('Huidige eigenaar', 'Current owner')}
                              </option>
                              <option value="tussenliggend">
                                {tr('Voormalige eigenaar', 'Former owner')}
                              </option>
                              <option value="eerste_nl">
                                {tr('1e Nederlandse eigenaar', '1st Dutch owner')}
                              </option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Toelichting', 'Note')}
                            </label>
                            <input
                              type="text"
                              value={ownerEditDraft.opmerking}
                              onChange={(e) =>
                                setOwnerEditDraft({ ...ownerEditDraft, opmerking: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              VolvoStore.updateOwner(owner.id, ownerEditDraft);
                              setEditingOwnerId(null);
                              loadArchiveData();
                              showNotice(
                                tr(
                                  `Gegevens van ${ownerEditDraft.naam} opgeslagen.`,
                                  `Details of ${ownerEditDraft.naam} saved.`
                                )
                              );
                            }}
                            className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                          >
                            {tr('Opslaan', 'Save')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingOwnerId(null)}
                            className="text-neutral-400 hover:text-white px-3 py-2"
                          >
                            {tr('Annuleren', 'Cancel')}
                          </button>
                        </div>
                      </div>
                    )}

                    {isLinkingThisOwner && (
                      <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                        <div className="text-neutral-300 font-medium">
                          {tr(
                            `Claim op ${owner.carKenteken} koppelen aan een gebruikersaccount`,
                            `Link claim on ${owner.carKenteken} to a user account`
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Kies bestaand lid (optioneel)', 'Select existing member (optional)')}
                            </label>
                            <select
                              value=""
                              onChange={(e) => {
                                const selectedEmail = e.target.value;
                                if (!selectedEmail) return;
                                const found = members.find((m) => m.email === selectedEmail);
                                setOwnerLinkDraft({
                                  email: selectedEmail,
                                  naam: found?.naam || ownerLinkDraft.naam,
                                });
                                setOwnerLinkError(null);
                              }}
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            >
                              <option value="">
                                {tr('— Selecteer uit ledenlijst —', '— Pick from member list —')}
                              </option>
                              {members
                                .filter((m) => Boolean(m.email))
                                .map((m) => (
                                  <option key={m.id || m.email} value={m.email}>
                                    {m.naam} ({m.email})
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('E-mailadres van account', 'Account email address')}
                            </label>
                            <input
                              type="email"
                              value={ownerLinkDraft.email}
                              onChange={(e) => {
                                setOwnerLinkDraft({ ...ownerLinkDraft, email: e.target.value });
                                if (ownerLinkError) setOwnerLinkError(null);
                              }}
                              placeholder="naam@voorbeeld.nl"
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Weergavenaam bij claim', 'Display name on claim')}
                            </label>
                            <input
                              type="text"
                              value={ownerLinkDraft.naam}
                              onChange={(e) =>
                                setOwnerLinkDraft({ ...ownerLinkDraft, naam: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                        </div>

                        {ownerLinkError && (
                          <p className="text-rose-300">{ownerLinkError}</p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-neutral-500">
                            {tr(
                              'Tip: ook als dit e-mailadres zich later pas registreert, verschijnt de auto dan automatisch in dat profiel.',
                              'Tip: even if this email registers later, the car will automatically appear in their profile.'
                            )}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const res = VolvoStore.linkOwnerToAccount(
                                  owner.id,
                                  ownerLinkDraft.email,
                                  ownerLinkDraft.naam
                                );
                                if (!res.ok) {
                                  setOwnerLinkError(res.error || 'Koppelen mislukt.');
                                  return;
                                }
                                setLinkingOwnerId(null);
                                setOwnerLinkError(null);
                                loadArchiveData();
                                showNotice(
                                  tr(
                                    `Claim op ${owner.carKenteken} gekoppeld aan ${res.linkedEmail}.`,
                                    `Claim on ${owner.carKenteken} linked to ${res.linkedEmail}.`
                                  )
                                );
                              }}
                              className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm"
                            >
                              {tr('Koppeling opslaan', 'Save link')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLinkingOwnerId(null);
                                setOwnerLinkError(null);
                              }}
                              className="text-neutral-400 hover:text-white px-3 py-2"
                            >
                              {tr('Annuleren', 'Cancel')}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB: LEDEN & ACCOUNTS */}
      {activeTab === 'leden' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(
                [
                  { id: 'alle', label: `${tr('Alle leden', 'All members')} (${members.length})` },
                  { id: 'Lid', label: tr('Lid', 'Member') },
                  {
                    id: 'Geverifieerde eigenaar',
                    label: tr('Geverifieerde eigenaar', 'Verified owner'),
                  },
                  { id: 'Moderator', label: 'Moderator' },
                ] as const
              ).map((rf) => (
                <button
                  key={rf.id}
                  type="button"
                  onClick={() => setMemberRoleFilter(rf.id)}
                  className={`px-3.5 py-2 rounded-sm transition-colors ${
                    memberRoleFilter === rf.id
                      ? 'bg-white text-neutral-950 font-medium'
                      : 'bg-neutral-900 text-neutral-300 border border-neutral-800 hover:border-neutral-700'
                  }`}
                >
                  {rf.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder={tr(
                  'Zoek op naam, e-mail of kenteken...',
                  'Search by name, email or plate...'
                )}
                className="bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2 rounded-sm text-xs flex-1 sm:w-64 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  VolvoStore.refreshMembers()
                    .then(() => {
                      loadArchiveData();
                      showNotice(
                        tr('Ledenlijst ververst vanuit Supabase.', 'Member list refreshed from Supabase.')
                      );
                    })
                    .catch(() => {});
                }}
                className="px-3 py-2 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 text-xs transition-colors shrink-0"
              >
                {tr('Verversen', 'Refresh')}
              </button>
            </div>
          </div>

          {enrichedMembers.length === 0 ? (
            <p className="py-8 text-sm text-neutral-500">
              {tr(
                'Nog geen geregistreerde accounts gevonden (voer eenmalig cloud_sync_upgrade.sql uit in Supabase om bestaande accounts te synchroniseren).',
                'No registered accounts found yet.'
              )}
            </p>
          ) : (
            <div className="divide-y divide-neutral-800 border-y border-neutral-800">
              {enrichedMembers.map((member) => {
                const formattedJoinDate = member.createdAt
                  ? new Date(member.createdAt).toLocaleDateString('nl-NL', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })
                  : `${tr('Lid sinds', 'Member since')} ${member.lidSinds}`;

                const memberKey = member.id || member.email;
                const isEditingMember = editingMemberKey === memberKey;

                return (
                  <div
                    key={memberKey}
                    className="py-5 space-y-4"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start lg:items-center">
                    <div className="lg:col-span-4 space-y-1">
                      <div className="text-sm text-white font-medium">{member.naam}</div>
                      {member.email && (
                        <div className="text-xs text-neutral-400 font-mono break-all">
                          {member.email}
                        </div>
                      )}
                      <div className="text-xs text-neutral-500">
                        {tr('Aangemeld:', 'Registered:')} {formattedJoinDate}
                      </div>
                    </div>

                    <div className="lg:col-span-5 space-y-2">
                      <div className="flex flex-wrap gap-3 text-xs text-neutral-400">
                        <span>
                          <strong className="text-white tabular-nums">{member.claimsCount}</strong>{' '}
                          {tr('geclaimd', 'claimed')}
                        </span>
                        <span>·</span>
                        <span>
                          <strong className="text-white tabular-nums">{member.photosCount}</strong>{' '}
                          {tr("foto's", 'photos')}
                        </span>
                        <span>·</span>
                        <span>
                          <strong className="text-white tabular-nums">{member.storiesCount}</strong>{' '}
                          {tr('verhalen', 'stories')}
                        </span>
                        <span>·</span>
                        <span>
                          <strong className="text-white tabular-nums">{member.maintCount}</strong>{' '}
                          {tr('onderhoud', 'maintenance')}
                        </span>
                        <span>·</span>
                        <span>
                          <strong className="text-white tabular-nums">
                            {member.gevolgdeKentekens.length}
                          </strong>{' '}
                          {tr('volgend', 'following')}
                        </span>
                      </div>

                      {member.claimedPlates.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {member.claimedPlates.map((plate) => (
                            <Link key={plate} href={`/auto/${cleanKenteken(plate)}`}>
                              <KentekenBadge kenteken={plate} size="sm" />
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-3 flex flex-wrap items-center lg:justify-end gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setComposeDraft({
                            toEmail: member.email || '',
                            toName: member.naam || '',
                            targetUserId: member.id || '',
                            subject: 'Bericht van P80 Legacy Beheer',
                            body: `Hoi ${member.naam.split(' ')[0] || member.naam},\n\n`,
                            sendEmail: resendConfigured && Boolean(member.email),
                            sendInApp: Boolean(member.id),
                          });
                          setReplyError(null);
                          setReplyingMessageId(null);
                          setIsComposingNewMsg(true);
                          setActiveTab('berichten');
                        }}
                        className="px-3 py-2 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors cursor-pointer"
                      >
                        {tr('Bericht', 'Message')}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (isEditingMember) {
                            setEditingMemberKey(null);
                            setMemberEditError(null);
                          } else {
                            setEditingMemberKey(memberKey);
                            setMemberEditDraft({
                              naam: member.naam || '',
                              email: member.email || '',
                              password: '',
                            });
                            setMemberEditError(null);
                          }
                        }}
                        className={`px-3 py-2 rounded-sm border transition-colors cursor-pointer ${
                          isEditingMember
                            ? 'bg-white text-neutral-950 border-white font-medium'
                            : 'border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600'
                        }`}
                      >
                        {tr('Bewerken', 'Edit')}
                      </button>

                      <label className="text-neutral-500 sr-only">
                        {tr('Rol', 'Role')}
                      </label>
                      <select
                        value={member.rol}
                        onChange={(e) => {
                          const nextRole = e.target.value as UserRole;
                          VolvoStore.updateMemberRole(member.id, member.email, nextRole);
                          showNotice(
                            tr(
                              `Rol van ${member.naam} gewijzigd naar ${nextRole}.`,
                              `Role of ${member.naam} updated to ${nextRole}.`
                            )
                          );
                        }}
                        className="bg-neutral-900 border border-neutral-700 focus:border-white text-white px-3 py-2 rounded-sm text-xs focus:outline-none"
                      >
                        <option value="Lid">{tr('Lid', 'Member')}</option>
                        <option value="Geverifieerde eigenaar">
                          {tr('Geverifieerde eigenaar', 'Verified owner')}
                        </option>
                        <option value="Moderator">Moderator</option>
                      </select>
                    </div>
                    </div>

                    {isEditingMember && (
                      <div className="bg-neutral-900/70 border border-neutral-800 p-4 sm:p-5 rounded-sm space-y-4 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <span className="text-white font-medium">
                            {tr(
                              `Accountgegevens aanpassen voor ${member.naam}`,
                              `Edit account details for ${member.naam}`
                            )}
                          </span>
                          <span className="text-neutral-500">
                            {tr(
                              'Wijzigt direct het inlog-e-mailadres in Supabase Auth én alle gekoppelde claims/bijdragen',
                              'Updates login email in Supabase Auth and all linked claims/contributions immediately'
                            )}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="block text-neutral-400">
                              {tr('Naam lid', 'Member name')}
                            </label>
                            <input
                              type="text"
                              value={memberEditDraft.naam}
                              onChange={(e) => {
                                setMemberEditDraft({ ...memberEditDraft, naam: e.target.value });
                                if (memberEditError) setMemberEditError(null);
                              }}
                              className="w-full bg-neutral-950 border border-neutral-700 focus:border-white text-white px-3 py-2 rounded-sm focus:outline-none"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-neutral-400">
                              {tr('E-mailadres (login)', 'Email address (login)')}
                            </label>
                            <input
                              type="email"
                              value={memberEditDraft.email}
                              onChange={(e) => {
                                setMemberEditDraft({ ...memberEditDraft, email: e.target.value });
                                if (memberEditError) setMemberEditError(null);
                              }}
                              placeholder="naam@voorbeeld.nl"
                              className="w-full bg-neutral-950 border border-neutral-700 focus:border-white text-white px-3 py-2 rounded-sm font-mono focus:outline-none"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-neutral-400">
                              {tr(
                                'Nieuw wachtwoord (optioneel)',
                                'New password (optional)'
                              )}
                            </label>
                            <input
                              type="text"
                              value={memberEditDraft.password}
                              onChange={(e) => {
                                setMemberEditDraft({ ...memberEditDraft, password: e.target.value });
                                if (memberEditError) setMemberEditError(null);
                              }}
                              placeholder={tr(
                                'Laat leeg om huidig wachtwoord te behouden',
                                'Leave blank to keep current password'
                              )}
                              className="w-full bg-neutral-950 border border-neutral-700 focus:border-white text-white px-3 py-2 rounded-sm focus:outline-none"
                            />
                          </div>
                        </div>

                        {memberEditError && (
                          <p className="text-rose-300 border border-rose-900 bg-rose-950/40 px-3 py-2 rounded-sm">
                            {memberEditError}
                          </p>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isSavingMemberEdit}
                            onClick={async () => {
                              setIsSavingMemberEdit(true);
                              setMemberEditError(null);
                              const res = await VolvoStore.adminUpdateMemberAccount({
                                memberId: member.id,
                                oldEmail: member.email,
                                newEmail: memberEditDraft.email,
                                newNaam: memberEditDraft.naam,
                                newPassword: memberEditDraft.password.trim() || undefined,
                              });
                              setIsSavingMemberEdit(false);

                              if (!res.ok) {
                                setMemberEditError(res.error || 'Opslaan mislukt.');
                                return;
                              }

                              setEditingMemberKey(null);
                              await VolvoStore.refreshMembers().catch(() => {});
                              loadArchiveData();
                              showNotice(
                                tr(
                                  `Account van ${res.naam || memberEditDraft.naam} bijgewerkt naar ${res.email || memberEditDraft.email}.`,
                                  `Account of ${res.naam || memberEditDraft.naam} updated to ${res.email || memberEditDraft.email}.`
                                )
                              );
                            }}
                            className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            {isSavingMemberEdit
                              ? tr('Opslaan...', 'Saving...')
                              : tr('Wijzigingen opslaan', 'Save changes')}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingMemberKey(null);
                              setMemberEditError(null);
                            }}
                            className="text-neutral-400 hover:text-white px-3 py-2 cursor-pointer"
                          >
                            {tr('Annuleren', 'Cancel')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 1B: SLOOPMELDINGEN */}
      {activeTab === 'sloop' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-neutral-400 max-w-2xl leading-relaxed">
              {tr(
                'Kentekens in deze lijst zijn door de community gemeld als gesloopt/gedemonteerd en worden afgestreept tegen de RDW Open Data in het Overlevingsregister. Onterechte melding? Zet de auto met één klik terug in het register.',
                'Plates in this list have been reported as scrapped/dismantled by the community and are deducted from RDW Open Data in the Survival Register. Incorrect report? Restore the car with one click.'
              )}
            </p>

            <input
              type="text"
              value={scrapQuery}
              onChange={(e) => setScrapQuery(e.target.value)}
              placeholder={tr(
                'Filter op kenteken, model of melder...',
                'Filter by plate, model or reporter...'
              )}
              className="bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2 rounded-sm text-xs w-full sm:w-64 focus:outline-none shrink-0"
            />
          </div>

          {scrapped.length === 0 ? (
            <p className="py-8 text-sm text-neutral-500">
              {tr(
                "Nog geen gesloopte P80's gemeld om af te strepen tegen het RDW-register.",
                'No scrapped P80s reported yet.'
              )}
            </p>
          ) : (
            <div className="divide-y divide-neutral-800 border-y border-neutral-800">
              {scrapped
                .filter((s) => {
                  if (!scrapQuery.trim()) return true;
                  const q = scrapQuery.toLowerCase().trim();
                  const cleanQ = cleanKenteken(q);
                  return (
                    s.cleanKenteken.toLowerCase().includes(cleanQ.toLowerCase()) ||
                    s.kenteken.toLowerCase().includes(q) ||
                    s.model.toLowerCase().includes(q) ||
                    s.reden.toLowerCase().includes(q) ||
                    s.gemeldDoor.toLowerCase().includes(q)
                  );
                })
                .map((item) => {
                  const isEditingThisScrap = editingScrapId === item.id;
                  return (
                    <div key={item.id} className="py-5 space-y-4">
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start lg:items-center">
                        <div className="lg:col-span-3 flex items-center gap-3">
                          {item.bewijsFotoUrl && (
                            <div className="relative w-16 h-12 bg-neutral-900 shrink-0 overflow-hidden rounded-sm border border-neutral-800">
                              <Image
                                src={item.bewijsFotoUrl}
                                alt={`Proof ${item.kenteken}`}
                                fill
                                unoptimized
                                sizes="64px"
                                className="object-cover"
                              />
                            </div>
                          )}
                          <div className="space-y-1">
                            <Link href={`/auto/${item.cleanKenteken}`}>
                              <KentekenBadge kenteken={item.kenteken} size="sm" />
                            </Link>
                            <div className="text-[11px] text-neutral-400">
                              Volvo {item.model}
                              {item.bouwjaar ? ` · ${item.bouwjaar}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="lg:col-span-5 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm text-white font-medium">
                            <span>{tVal(item.reden)}</span>
                            <span className="text-neutral-500 font-normal">· {item.jaar}</span>
                          </div>
                          {item.toelichting && (
                            <p className="text-xs text-neutral-300 leading-relaxed">
                              {item.toelichting}
                            </p>
                          )}
                          <div className="text-xs text-neutral-500">
                            {tr('Gemeld door', 'Reported by')} {item.gemeldDoor} ({item.datum})
                          </div>
                        </div>

                        <div className="lg:col-span-4 flex flex-wrap items-center lg:justify-end gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditingThisScrap) {
                                setEditingScrapId(null);
                              } else {
                                setEditingScrapId(item.id);
                                setScrapDraft({
                                  reden: item.reden,
                                  jaar: item.jaar,
                                  toelichting: item.toelichting || '',
                                });
                              }
                            }}
                            className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                          >
                            {tr('Bewerken', 'Edit')}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              VolvoStore.restoreScrapped(item.id);
                              showNotice(
                                tr(
                                  `${item.kenteken} is hersteld en staat weer in het Overlevingsregister.`,
                                  `${item.kenteken} restored to the Survival Register.`
                                )
                              );
                            }}
                            className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                          >
                            {tr('Terugzetten in register', 'Restore to register')}
                          </button>
                        </div>
                      </div>

                      {isEditingThisScrap && (
                        <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-neutral-400 block">
                                {tr('Reden van afmelding', 'Reason')}
                              </label>
                              <select
                                value={scrapDraft.reden}
                                onChange={(e) =>
                                  setScrapDraft({
                                    ...scrapDraft,
                                    reden: e.target.value as SloopReden,
                                  })
                                }
                                className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                              >
                                {(
                                  [
                                    'Gedemonteerd / donorauto',
                                    'Total loss na schade',
                                    'Gesloopt (roest / technisch)',
                                    'Geëxporteerd in onderdelen',
                                    'Overig',
                                  ] as SloopReden[]
                                ).map((r) => (
                                  <option key={r} value={r}>
                                    {tVal(r)}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label className="text-neutral-400 block">
                                {tr('Jaar van sloop', 'Year')}
                              </label>
                              <input
                                type="number"
                                value={scrapDraft.jaar}
                                onChange={(e) =>
                                  setScrapDraft({
                                    ...scrapDraft,
                                    jaar: Number(e.target.value) || new Date().getFullYear(),
                                  })
                                }
                                className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                              />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Toelichting', 'Notes')}
                            </label>
                            <textarea
                              rows={2}
                              value={scrapDraft.toelichting}
                              onChange={(e) =>
                                setScrapDraft({ ...scrapDraft, toelichting: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                VolvoStore.updateScrapped(item.id, scrapDraft);
                                setEditingScrapId(null);
                                loadArchiveData();
                                showNotice(tr('Sloopmelding bijgewerkt.', 'Scrapped report updated.'));
                              }}
                              className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                            >
                              {tr('Opslaan', 'Save')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingScrapId(null)}
                              className="text-neutral-400 hover:text-white px-3 py-2"
                            >
                              {tr('Annuleren', 'Cancel')}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {/* TAB: PROJECTAUTO'S IN HERSTEL */}
      {activeTab === 'projecten' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-neutral-400">
              {tr(
                "Overzicht van geschorste P80's zonder geldige APK die zijn aangemeld als actief restauratie- of herstelproject.",
                'Overview of SORN / non-MOT P80s registered as active restoration or rebuild projects.'
              )}
            </p>
            <input
              type="text"
              value={projectQuery}
              onChange={(e) => setProjectQuery(e.target.value)}
              placeholder={tr('Zoek op kenteken, fase of naam...', 'Search plate, stage or name...')}
              className="bg-neutral-950 border border-neutral-800 focus:border-white rounded-sm px-3 py-1.5 text-xs text-white focus:outline-none sm:w-64"
            />
          </div>

          {projects.length === 0 ? (
            <p className="py-8 text-sm text-neutral-500">
              {tr(
                "Nog geen projectauto's in herstel aangemeld.",
                'No project cars in restoration registered yet.'
              )}
            </p>
          ) : (
            <div className="divide-y divide-neutral-800 border-y border-neutral-800">
              {projects
                .filter((p) => {
                  if (!projectQuery.trim()) return true;
                  const q = projectQuery.toLowerCase().trim();
                  const cleanQ = cleanKenteken(q);
                  return (
                    p.cleanKenteken.toLowerCase().includes(cleanQ.toLowerCase()) ||
                    p.kenteken.toLowerCase().includes(q) ||
                    p.model.toLowerCase().includes(q) ||
                    p.fase.toLowerCase().includes(q) ||
                    p.gemeldDoor.toLowerCase().includes(q)
                  );
                })
                .map((item) => {
                  const isEditingThisProject = editingProjectId === item.id;
                  return (
                    <div key={item.id} className="py-5 space-y-4">
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start lg:items-center">
                        <div className="lg:col-span-3 flex items-center gap-3">
                          {item.projectFotoUrl && (
                            <div className="relative w-16 h-12 bg-neutral-900 shrink-0 overflow-hidden rounded-sm border border-neutral-800">
                              <Image
                                src={item.projectFotoUrl}
                                alt={`Project ${item.kenteken}`}
                                fill
                                unoptimized
                                sizes="64px"
                                className="object-cover"
                              />
                            </div>
                          )}
                          <div className="space-y-1">
                            <Link href={`/auto/${item.cleanKenteken}`}>
                              <KentekenBadge kenteken={item.kenteken} size="sm" />
                            </Link>
                            <div className="text-[11px] text-neutral-400">
                              Volvo {item.model}
                              {item.bouwjaar ? ` · ${item.bouwjaar}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="lg:col-span-5 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm text-white font-medium">
                            <span>{tVal(item.fase)}</span>
                            {item.streefjaar ? (
                              <span className="text-neutral-500 font-normal">
                                · {tr('Streefjaar APK', 'Target MOT')} {item.streefjaar}
                              </span>
                            ) : null}
                          </div>
                          {item.toelichting && (
                            <p className="text-xs text-neutral-300 leading-relaxed">
                              {item.toelichting}
                            </p>
                          )}
                          <div className="text-xs text-neutral-500">
                            {tr('Gemeld door', 'Reported by')} {item.gemeldDoor} ({item.datum})
                          </div>
                        </div>

                        <div className="lg:col-span-4 flex flex-wrap items-center lg:justify-end gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditingThisProject) {
                                setEditingProjectId(null);
                              } else {
                                setEditingProjectId(item.id);
                                setProjectDraft({
                                  fase: item.fase,
                                  streefjaar: item.streefjaar ? String(item.streefjaar) : '',
                                  toelichting: item.toelichting || '',
                                });
                              }
                            }}
                            className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                          >
                            {tr('Bewerken', 'Edit')}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              VolvoStore.removeProject(item.id);
                              showNotice(
                                tr(
                                  `Projectstatus voor ${item.kenteken} afgemeld.`,
                                  `Project status for ${item.kenteken} removed.`
                                )
                              );
                            }}
                            className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                          >
                            {tr('Projectstatus afmelden', 'Remove project status')}
                          </button>
                        </div>
                      </div>

                      {isEditingThisProject && (
                        <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-neutral-400 block">
                                {tr('Projectfase', 'Project stage')}
                              </label>
                              <select
                                value={projectDraft.fase}
                                onChange={(e) =>
                                  setProjectDraft({
                                    ...projectDraft,
                                    fase: e.target.value as ProjectFase,
                                  })
                                }
                                className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                              >
                                {(
                                  [
                                    'Demontage & inspectie',
                                    'Plaatwerk & spuitwerk',
                                    'Technisch herstel (motor / bak / onderstel)',
                                    'Elektronica & interieur',
                                    'Wachten op onderdelen',
                                    'Opbouwen & afstellen',
                                    'Bijna klaar voor APK-keuring',
                                  ] as ProjectFase[]
                                ).map((f) => (
                                  <option key={f} value={f}>
                                    {tVal(f)}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label className="text-neutral-400 block">
                                {tr('Streefjaar APK (optioneel)', 'Target MOT year (optional)')}
                              </label>
                              <input
                                type="number"
                                value={projectDraft.streefjaar}
                                onChange={(e) =>
                                  setProjectDraft({
                                    ...projectDraft,
                                    streefjaar: e.target.value,
                                  })
                                }
                                placeholder="2027"
                                className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                              />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Toelichting', 'Notes')}
                            </label>
                            <textarea
                              rows={2}
                              value={projectDraft.toelichting}
                              onChange={(e) =>
                                setProjectDraft({ ...projectDraft, toelichting: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const parsedStreef = Number(projectDraft.streefjaar);
                                VolvoStore.updateProject(item.id, {
                                  fase: projectDraft.fase,
                                  streefjaar:
                                    !Number.isNaN(parsedStreef) && parsedStreef >= 2020
                                      ? parsedStreef
                                      : undefined,
                                  toelichting: projectDraft.toelichting,
                                });
                                setEditingProjectId(null);
                                loadArchiveData();
                                showNotice(tr('Projectgegevens bijgewerkt.', 'Project updated.'));
                              }}
                              className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                            >
                              {tr('Opslaan', 'Save')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingProjectId(null)}
                              className="text-neutral-400 hover:text-white px-3 py-2"
                            >
                              {tr('Annuleren', 'Cancel')}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: FOTO'S & BIJDRAGEN MODEREREN */}
      {activeTab === 'bijdragen' && (
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(
                [
                  { id: 'alle', label: tr('Alle', 'All') },
                  { id: 'foto', label: `${tr("Foto's", 'Photos')} (${photos.length})` },
                  { id: 'verhaal', label: `${tr('Verhalen', 'Stories')} (${stories.length})` },
                  {
                    id: 'onderhoud',
                    label: `${tr('Onderhoud', 'Maintenance')} (${maintenance.length})`,
                  },
                  {
                    id: 'modificatie',
                    label: `${tr('Modificaties', 'Modifications')} (${mods.length})`,
                  },
                  { id: 'schade', label: `${tr('Schade', 'Damage')} (${damages.length})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setContribType(f.id)}
                  className={`px-3 py-2 rounded-sm transition-colors ${
                    contribType === f.id
                      ? 'bg-white text-neutral-950 font-medium'
                      : 'bg-neutral-900 text-neutral-300 border border-neutral-800 hover:border-neutral-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={contribQuery}
              onChange={(e) => setContribQuery(e.target.value)}
              placeholder={tr(
                'Zoek op kenteken, titel of auteur...',
                'Search by plate, title or author...'
              )}
              className="bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2 rounded-sm text-xs w-full md:w-64 focus:outline-none"
            />
          </div>

          {unifiedContributions.length === 0 ? (
            <p className="py-8 text-sm text-neutral-500">
              {tr('Geen bijdragen gevonden voor dit filter.', 'No contributions found.')}
            </p>
          ) : (
            <div className="divide-y divide-neutral-800 border-y border-neutral-800">
              {unifiedContributions.map((item) => {
                const isEditingThisPhoto = item.kind === 'foto' && editingPhotoId === item.id;
                const isEditingThisStory = item.kind === 'verhaal' && editingStoryId === item.id;
                const isEditingThisMaint = item.kind === 'onderhoud' && editingMaintId === item.id;
                const isEditingThisMod = item.kind === 'modificatie' && editingModId === item.id;
                const isEditingThisDamage = item.kind === 'schade' && editingDamageId === item.id;

                return (
                  <div key={`${item.kind}-${item.id}`} className="py-5 space-y-4">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                      <div className="lg:col-span-3 flex items-center gap-3">
                        {item.photoUrl && (
                          <div className="relative w-16 h-12 bg-neutral-900 shrink-0 overflow-hidden">
                            <Image
                              src={item.photoUrl}
                              alt={item.titel}
                              fill
                              unoptimized
                              sizes="64px"
                              className="object-cover"
                            />
                          </div>
                        )}
                        <div className="space-y-1">
                          <Link href={`/auto/${cleanKenteken(item.kenteken)}`}>
                            <KentekenBadge kenteken={item.kenteken} size="sm" />
                          </Link>
                          <div className="text-[11px] uppercase tracking-[0.12em] text-neutral-500">
                            {tVal(item.kindLabel)}
                          </div>
                        </div>
                      </div>

                      <div className="lg:col-span-6 space-y-1">
                        <div className="text-sm font-medium text-white">{item.titel}</div>
                        <p className="text-xs text-neutral-400 leading-relaxed line-clamp-3">
                          {item.tekst}
                        </p>
                        <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span>
                            {tr('Door', 'By')}{' '}
                            <strong className="text-neutral-300 font-medium">
                              {item.auteur}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>{tVal(item.datum)}</span>
                          {item.userEmail ? (
                            <>
                              <span>·</span>
                              <span className="font-mono text-neutral-400">
                                {item.userEmail}
                              </span>
                            </>
                          ) : (
                            <>
                              <span>·</span>
                              <span className="text-amber-300/90 font-medium">
                                {tr(
                                  'Nog niet aan account gekoppeld',
                                  'Not linked to account yet'
                                )}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="lg:col-span-3 flex flex-wrap items-center lg:justify-end gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            const key = `${item.kind}-${item.id}`;
                            if (linkingContribKey === key) {
                              setLinkingContribKey(null);
                              setContribLinkError(null);
                            } else {
                              setLinkingContribKey(key);
                              setContribLinkDraft({
                                email: item.userEmail || '',
                                naam: item.auteur || '',
                              });
                              setContribLinkError(null);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-sm border transition-colors ${
                            !item.userEmail
                              ? 'border-amber-800/80 text-amber-200 hover:border-amber-500'
                              : 'border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600'
                          }`}
                        >
                          {item.userEmail
                            ? tr('Account wijzigen', 'Change account')
                            : tr('Koppel account', 'Link account')}
                        </button>
                        {item.kind === 'foto' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPhotoId(item.id);
                              setPhotoDraft({
                                titel: item.titel,
                                omschrijving: item.tekst,
                                jaar: item.jaar || 1998,
                              });
                            }}
                            className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                          >
                            {tr('Bewerken', 'Edit')}
                          </button>
                        )}

                        {item.kind === 'verhaal' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStoryId(item.id);
                              setStoryDraft({
                                titel: item.titel,
                                tekst: item.tekst,
                                periode: item.periode || '',
                              });
                            }}
                            className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                          >
                            {tr('Bewerken', 'Edit')}
                          </button>
                        )}

                        {item.kind === 'onderhoud' && (
                          <button
                            type="button"
                            onClick={() => {
                              const raw = maintenance.find((m) => m.id === item.id);
                              if (!raw) return;
                              setEditingMaintId(item.id);
                              setMaintDraft({
                                onderdeel: raw.onderdeel,
                                datum: raw.datum,
                                kilometerstand: raw.kilometerstand,
                                omschrijving: raw.omschrijving,
                              });
                            }}
                            className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                          >
                            {tr('Bewerken', 'Edit')}
                          </button>
                        )}

                        {item.kind === 'modificatie' && (
                          <button
                            type="button"
                            onClick={() => {
                              const raw = mods.find((m) => m.id === item.id);
                              if (!raw) return;
                              setEditingModId(item.id);
                              setModDraft({
                                categorie: raw.categorie,
                                titel: raw.titel,
                                datum: raw.datum,
                                omschrijving: raw.omschrijving,
                              });
                            }}
                            className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                          >
                            {tr('Bewerken', 'Edit')}
                          </button>
                        )}

                        {item.kind === 'schade' && (
                          <button
                            type="button"
                            onClick={() => {
                              const raw = damages.find((d) => d.id === item.id);
                              if (!raw) return;
                              setEditingDamageId(item.id);
                              setDamageDraft({
                                herstelstatus: raw.herstelstatus,
                                datum: raw.datum,
                                omschrijving: raw.omschrijving,
                              });
                            }}
                            className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                          >
                            {tr('Bewerken', 'Edit')}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteContribution(item.kind, item.id)}
                          className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-400 hover:text-rose-300 hover:border-rose-900 transition-colors"
                        >
                          {tr('Verwijderen', 'Delete')}
                        </button>
                      </div>
                    </div>

                    {isEditingThisPhoto && (
                      <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Fototitel', 'Photo title')}
                            </label>
                            <input
                              type="text"
                              value={photoDraft.titel}
                              onChange={(e) =>
                                setPhotoDraft({ ...photoDraft, titel: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Jaartal', 'Year')}
                            </label>
                            <input
                              type="number"
                              value={photoDraft.jaar}
                              onChange={(e) =>
                                setPhotoDraft({
                                  ...photoDraft,
                                  jaar: Number(e.target.value) || 1998,
                                })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Omschrijving', 'Description')}
                          </label>
                          <textarea
                            rows={2}
                            value={photoDraft.omschrijving}
                            onChange={(e) =>
                              setPhotoDraft({ ...photoDraft, omschrijving: e.target.value })
                            }
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              VolvoStore.updatePhoto(item.id, photoDraft);
                              setEditingPhotoId(null);
                              showNotice(tr('Fotogegevens opgeslagen.', 'Photo saved.'));
                            }}
                            className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                          >
                            {tr('Opslaan', 'Save')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPhotoId(null)}
                            className="text-neutral-400 hover:text-white px-3 py-2"
                          >
                            {tr('Annuleren', 'Cancel')}
                          </button>
                        </div>
                      </div>
                    )}

                    {isEditingThisStory && (
                      <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Titel', 'Title')}
                            </label>
                            <input
                              type="text"
                              value={storyDraft.titel}
                              onChange={(e) =>
                                setStoryDraft({ ...storyDraft, titel: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Periode', 'Period')}
                            </label>
                            <input
                              type="text"
                              value={storyDraft.periode}
                              onChange={(e) =>
                                setStoryDraft({ ...storyDraft, periode: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Verhaaltekst', 'Story text')}
                          </label>
                          <textarea
                            rows={4}
                            value={storyDraft.tekst}
                            onChange={(e) =>
                              setStoryDraft({ ...storyDraft, tekst: e.target.value })
                            }
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              VolvoStore.updateStory(item.id, storyDraft);
                              setEditingStoryId(null);
                              showNotice(tr('Verhaal opgeslagen.', 'Story saved.'));
                            }}
                            className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                          >
                            {tr('Opslaan', 'Save')}
                          </button>
                            <button
                              type="button"
                              onClick={() => setEditingStoryId(null)}
                              className="text-neutral-400 hover:text-white px-3 py-2"
                            >
                              {tr('Annuleren', 'Cancel')}
                            </button>
                          </div>
                        </div>
                      )}

                    {isEditingThisMaint && (
                      <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Onderdeel', 'Component')}
                            </label>
                            <select
                              value={maintDraft.onderdeel}
                              onChange={(e) =>
                                setMaintDraft({
                                  ...maintDraft,
                                  onderdeel: e.target.value as OnderhoudRecord['onderdeel'],
                                })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            >
                              {(
                                [
                                  'Distributieriem',
                                  'Remmen',
                                  'Olie',
                                  'Automaat',
                                  'Airco',
                                  'Elektronica',
                                  'Onderstel',
                                  'Overig',
                                ] as OnderhoudRecord['onderdeel'][]
                              ).map((opt) => (
                                <option key={opt} value={opt}>
                                  {tVal(opt)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Datum / jaartal', 'Date / year')}
                            </label>
                            <input
                              type="text"
                              value={maintDraft.datum}
                              onChange={(e) =>
                                setMaintDraft({ ...maintDraft, datum: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Kilometerstand', 'Mileage (km)')}
                            </label>
                            <input
                              type="number"
                              value={maintDraft.kilometerstand}
                              onChange={(e) =>
                                setMaintDraft({
                                  ...maintDraft,
                                  kilometerstand: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Omschrijving', 'Description')}
                          </label>
                          <textarea
                            rows={2}
                            value={maintDraft.omschrijving}
                            onChange={(e) =>
                              setMaintDraft({ ...maintDraft, omschrijving: e.target.value })
                            }
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              VolvoStore.updateMaintenance(item.id, maintDraft);
                              setEditingMaintId(null);
                              loadArchiveData();
                              showNotice(tr('Onderhoud opgeslagen.', 'Maintenance saved.'));
                            }}
                            className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                          >
                            {tr('Opslaan', 'Save')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMaintId(null)}
                            className="text-neutral-400 hover:text-white px-3 py-2"
                          >
                            {tr('Annuleren', 'Cancel')}
                          </button>
                        </div>
                      </div>
                    )}

                    {isEditingThisMod && (
                      <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Categorie', 'Category')}
                            </label>
                            <select
                              value={modDraft.categorie}
                              onChange={(e) =>
                                setModDraft({
                                  ...modDraft,
                                  categorie: e.target.value as ModificatieRecord['categorie'],
                                })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            >
                              {(
                                [
                                  'Motor',
                                  'Onderstel',
                                  'Remmen',
                                  'Interieur',
                                  'Exterieur',
                                  'Audio',
                                  'Elektronica',
                                ] as ModificatieRecord['categorie'][]
                              ).map((opt) => (
                                <option key={opt} value={opt}>
                                  {tVal(opt)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Titel', 'Title')}
                            </label>
                            <input
                              type="text"
                              value={modDraft.titel}
                              onChange={(e) =>
                                setModDraft({ ...modDraft, titel: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Datum / jaartal', 'Date / year')}
                            </label>
                            <input
                              type="text"
                              value={modDraft.datum}
                              onChange={(e) =>
                                setModDraft({ ...modDraft, datum: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Omschrijving', 'Description')}
                          </label>
                          <textarea
                            rows={2}
                            value={modDraft.omschrijving}
                            onChange={(e) =>
                              setModDraft({ ...modDraft, omschrijving: e.target.value })
                            }
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              VolvoStore.updateMod(item.id, modDraft);
                              setEditingModId(null);
                              loadArchiveData();
                              showNotice(tr('Modificatie opgeslagen.', 'Modification saved.'));
                            }}
                            className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                          >
                            {tr('Opslaan', 'Save')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingModId(null)}
                            className="text-neutral-400 hover:text-white px-3 py-2"
                          >
                            {tr('Annuleren', 'Cancel')}
                          </button>
                        </div>
                      </div>
                    )}

                    {isEditingThisDamage && (
                      <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Herstelstatus', 'Repair status')}
                            </label>
                            <select
                              value={damageDraft.herstelstatus}
                              onChange={(e) =>
                                setDamageDraft({
                                  ...damageDraft,
                                  herstelstatus: e.target.value as SchadeRecord['herstelstatus'],
                                })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            >
                              {(
                                [
                                  'Volledig hersteld',
                                  'Deels hersteld',
                                  'Onhersteld',
                                ] as SchadeRecord['herstelstatus'][]
                              ).map((opt) => (
                                <option key={opt} value={opt}>
                                  {tVal(opt)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Datum / jaartal', 'Date / year')}
                            </label>
                            <input
                              type="text"
                              value={damageDraft.datum}
                              onChange={(e) =>
                                setDamageDraft({ ...damageDraft, datum: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Omschrijving', 'Description')}
                          </label>
                          <textarea
                            rows={2}
                            value={damageDraft.omschrijving}
                            onChange={(e) =>
                              setDamageDraft({ ...damageDraft, omschrijving: e.target.value })
                            }
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              VolvoStore.updateDamage(item.id, damageDraft);
                              setEditingDamageId(null);
                              loadArchiveData();
                              showNotice(tr('Schaderegistratie opgeslagen.', 'Damage record saved.'));
                            }}
                            className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                          >
                            {tr('Opslaan', 'Save')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingDamageId(null)}
                            className="text-neutral-400 hover:text-white px-3 py-2"
                          >
                            {tr('Annuleren', 'Cancel')}
                          </button>
                        </div>
                      </div>
                    )}

                    {linkingContribKey === `${item.kind}-${item.id}` && (
                      <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                        <div className="text-neutral-300 font-medium">
                          {tr(
                            `Deze ${item.kindLabel.toLowerCase()} op ${item.kenteken} koppelen aan een geregistreerd account`,
                            `Link this ${item.kindLabel.toLowerCase()} on ${item.kenteken} to a registered account`
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Kies bestaand lid (optioneel)', 'Select existing member (optional)')}
                            </label>
                            <select
                              value=""
                              onChange={(e) => {
                                const selectedEmail = e.target.value;
                                if (!selectedEmail) return;
                                const found = members.find((m) => m.email === selectedEmail);
                                setContribLinkDraft({
                                  email: selectedEmail,
                                  naam: found?.naam || contribLinkDraft.naam,
                                });
                                setContribLinkError(null);
                              }}
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            >
                              <option value="">
                                {tr('— Selecteer uit ledenlijst —', '— Pick from member list —')}
                              </option>
                              {members
                                .filter((m) => Boolean(m.email))
                                .map((m) => (
                                  <option key={m.id || m.email} value={m.email}>
                                    {m.naam} ({m.email})
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('E-mailadres van account', 'Account email address')}
                            </label>
                            <input
                              type="email"
                              value={contribLinkDraft.email}
                              onChange={(e) => {
                                setContribLinkDraft({ ...contribLinkDraft, email: e.target.value });
                                if (contribLinkError) setContribLinkError(null);
                              }}
                              placeholder="naam@voorbeeld.nl"
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-neutral-400 block">
                              {tr('Naam van auteur / fotograaf', 'Name of author / photographer')}
                            </label>
                            <input
                              type="text"
                              value={contribLinkDraft.naam}
                              onChange={(e) =>
                                setContribLinkDraft({ ...contribLinkDraft, naam: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                        </div>

                        {contribLinkError && (
                          <p className="text-rose-300">{contribLinkError}</p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-neutral-500">
                            {tr(
                              'De bijdrage wordt direct meegeteld in het profiel van dit lid.',
                              'The contribution will be directly counted in this member profile.'
                            )}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const res = VolvoStore.linkContributionToAccount(
                                  item.kind,
                                  item.id,
                                  contribLinkDraft.email,
                                  contribLinkDraft.naam
                                );
                                if (!res.ok) {
                                  setContribLinkError(res.error || 'Koppelen mislukt.');
                                  return;
                                }
                                setLinkingContribKey(null);
                                setContribLinkError(null);
                                loadArchiveData();
                                showNotice(
                                  tr(
                                    `Bijdrage succesvol gekoppeld aan ${res.linkedEmail}.`,
                                    `Contribution successfully linked to ${res.linkedEmail}.`
                                  )
                                );
                              }}
                              className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm"
                            >
                              {tr('Koppeling opslaan', 'Save link')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLinkingContribKey(null);
                                setContribLinkError(null);
                              }}
                              className="text-neutral-400 hover:text-white px-3 py-2"
                            >
                              {tr('Annuleren', 'Cancel')}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: AUTO-PAGINA'S BEHEREN */}
      {activeTab === 'autos' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showRdwOnlyCars}
                onChange={(e) => setShowRdwOnlyCars(e.target.checked)}
                className="accent-white"
              />
              <span>
                {tr(
                  'Toon ook niet-geclaimde RDW-registervoertuigen',
                  'Also show unclaimed RDW register vehicles'
                )}
              </span>
            </label>

            <input
              type="text"
              value={carQuery}
              onChange={(e) => setCarQuery(e.target.value)}
              placeholder={tr(
                'Zoek op kenteken, model of kleur...',
                'Search by plate, model or color...'
              )}
              className="bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2 rounded-sm text-xs w-full sm:w-64 focus:outline-none"
            />
          </div>

          <div className="divide-y divide-neutral-800 border-y border-neutral-800">
            {filteredCars.map((car) => {
              const isEditing = editingCarPlate === car.cleanKenteken;
              return (
                <div key={car.cleanKenteken} className="py-5 space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start lg:items-center">
                    <div className="lg:col-span-2">
                      <KentekenBadge kenteken={car.kenteken} size="sm" />
                    </div>

                    <div className="lg:col-span-5 space-y-1">
                      <div className="text-sm text-white font-medium">
                        Volvo {car.model} {tVal(car.uitvoering)}{' '}
                        <span className="text-neutral-500 font-normal">· {car.bouwjaar}</span>
                      </div>
                      <div className="text-xs text-neutral-400">
                        {tVal(car.motor)} · {tVal(car.kleur)} · {tr('Historie', 'History')}{' '}
                        {car.historieScore}%
                      </div>
                      {(() => {
                        const currentOwner = owners.find(
                          (o) => cleanKenteken(o.carKenteken) === car.cleanKenteken && o.isHuidig
                        );
                        if (currentOwner) {
                          return (
                            <div className="text-xs text-emerald-400/90 pt-0.5">
                              {tr('Huidige eigenaar:', 'Current owner:')}{' '}
                              <strong>{currentOwner.naam}</strong>{' '}
                              {currentOwner.userEmail && (
                                <span className="font-mono text-neutral-400">
                                  ({currentOwner.userEmail})
                                </span>
                              )}
                            </div>
                          );
                        }
                        return (
                          <div className="text-xs text-neutral-500 pt-0.5">
                            {tr('Geen geregistreerde huidige eigenaar', 'No current owner assigned')}
                          </div>
                        );
                      })()}
                      {(() => {
                        const proj = projects.find((p) => p.cleanKenteken === car.cleanKenteken);
                        const scrap = scrapped.find((s) => s.cleanKenteken === car.cleanKenteken);
                        if (scrap) {
                          return (
                            <div className="pt-1">
                              <span className="inline-flex items-center gap-1.5 border border-rose-800/80 bg-rose-950/30 text-rose-200 px-2 py-0.5 rounded-sm text-[11px]">
                                {tr('Gesloopt gemeld', 'Reported scrapped')} · {tVal(scrap.reden)} (
                                {scrap.gemeldDoor})
                              </span>
                            </div>
                          );
                        }
                        if (proj) {
                          return (
                            <div className="pt-1">
                              <span className="inline-flex items-center gap-1.5 border border-amber-800/80 bg-amber-950/30 text-amber-200 px-2 py-0.5 rounded-sm text-[11px]">
                                {tr('Projectauto in herstel', 'Project car in restoration')} ·{' '}
                                {tVal(proj.fase)} ({proj.gemeldDoor})
                              </span>
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>

                    <div className="lg:col-span-5 flex flex-wrap items-center lg:justify-end gap-2 text-xs">
                      <Link
                        href={`/auto/${car.cleanKenteken}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                      >
                        <span>{tr('Openen', 'Open')}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>

                      <button
                        type="button"
                        onClick={() => {
                          if (assigningCarPlate === car.cleanKenteken) {
                            setAssigningCarPlate(null);
                            setAssignError(null);
                          } else {
                            const curOwner = owners.find(
                              (o) =>
                                cleanKenteken(o.carKenteken) === car.cleanKenteken && o.isHuidig
                            );
                            setAssigningCarPlate(car.cleanKenteken);
                            setAssignDraft({
                              email: curOwner?.userEmail || '',
                              naam: curOwner?.naam || '',
                              periode:
                                curOwner?.periode ||
                                (car.rdwGegevens.datumTenaamstelling
                                  ? `${car.rdwGegevens.datumTenaamstelling} - heden`
                                  : `${car.bouwjaar} - heden`),
                              isHuidig: true,
                              slotType: 'huidig',
                              opmerking: curOwner?.opmerking || 'Toegewezen door beheerder',
                            });
                            setAssignError(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-200 hover:text-white hover:border-neutral-500 transition-colors bg-neutral-900/60"
                      >
                        {tr('Eigenaar toewijzen', 'Assign owner')}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingCarPlate(car.cleanKenteken);
                          setCarDraft({
                            uitvoering: car.uitvoering,
                            kleur: car.kleur,
                            motor: car.motor,
                            transmissie: car.transmissie,
                          });
                        }}
                        className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                      >
                        {tr('Bewerken', 'Edit')}
                      </button>

                      {car.isRdwRegisterOnly ? (
                        <button
                          type="button"
                          onClick={() => {
                            VolvoStore.updateCarDetails(car.cleanKenteken, {
                              isRdwRegisterOnly: false,
                            });
                            showNotice(
                              tr(
                                `${car.kenteken} geactiveerd als archiefpagina.`,
                                `${car.kenteken} activated as archive page.`
                              )
                            );
                          }}
                          className="px-3 py-1.5 rounded-sm bg-white text-neutral-950 font-medium"
                        >
                          {tr('Activeren', 'Activate')}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              VolvoStore.archiveOrDeleteCar(car.cleanKenteken);
                              showNotice(
                                tr(
                                  `${car.kenteken} verwijderd uit actieve archiefpagina's.`,
                                  `${car.kenteken} removed from active archive pages.`
                                )
                              );
                            }}
                            className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-400 hover:text-rose-300 hover:border-rose-900 transition-colors"
                          >
                            {tr('Deactiveren', 'Deactivate')}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const confirmed = window.confirm(
                                tr(
                                  `Weet je zeker dat je ${car.kenteken} inclusief álle gekoppelde claims, foto's, verhalen en tijdlijn-items volledig wilt wissen uit de cloud?`,
                                  `Are you sure you want to permanently delete ${car.kenteken} including ALL linked claims, photos, stories and timeline events?`
                                )
                              );
                              if (!confirmed) return;
                              VolvoStore.purgeCarCompletely(car.cleanKenteken);
                              loadArchiveData();
                              showNotice(
                                tr(
                                  `${car.kenteken} inclusief alle gekoppelde bijdragen volledig gewist.`,
                                  `${car.kenteken} and all linked contributions permanently deleted.`
                                )
                              );
                            }}
                            className="px-3 py-1.5 rounded-sm border border-rose-900/70 bg-rose-950/30 text-rose-300 hover:bg-rose-900/60 hover:text-white transition-colors cursor-pointer"
                          >
                            {tr('Volledig wissen', 'Delete all')}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Uitvoering', 'Trim')}
                          </label>
                          <input
                            type="text"
                            value={carDraft.uitvoering}
                            onChange={(e) =>
                              setCarDraft({ ...carDraft, uitvoering: e.target.value })
                            }
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Fabriekskleur', 'Factory color')}
                          </label>
                          <input
                            type="text"
                            value={carDraft.kleur}
                            onChange={(e) => setCarDraft({ ...carDraft, kleur: e.target.value })}
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Motoromschrijving', 'Engine description')}
                          </label>
                          <input
                            type="text"
                            value={carDraft.motor}
                            onChange={(e) => setCarDraft({ ...carDraft, motor: e.target.value })}
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Transmissie', 'Transmission')}
                          </label>
                          <select
                            value={carDraft.transmissie}
                            onChange={(e) =>
                              setCarDraft({
                                ...carDraft,
                                transmissie: e.target.value as TransmissieType,
                              })
                            }
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          >
                            <option value="Niet geregistreerd">
                              {tr('Niet geregistreerd', 'Not registered')}
                            </option>
                            <option value="Handgeschakeld (5-bak)">
                              {tr('Handgeschakeld (5-bak)', 'Manual (5-speed)')}
                            </option>
                            <option value="Handgeschakeld (6-bak)">
                              {tr('Handgeschakeld (6-bak)', 'Manual (6-speed)')}
                            </option>
                            <option value="Automaat (4-traps)">
                              {tr('Automaat (4-traps)', 'Automatic (4-speed)')}
                            </option>
                            <option value="Automaat (5-traps)">
                              {tr('Automaat (5-traps)', 'Automatic (5-speed)')}
                            </option>
                            <option value="Automaat (6-traps)">
                              {tr('Automaat (6-traps)', 'Automatic (6-speed)')}
                            </option>
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            VolvoStore.updateCarDetails(car.cleanKenteken, carDraft);
                            setEditingCarPlate(null);
                            showNotice(
                              tr(
                                `Gegevens van ${car.kenteken} bijgewerkt.`,
                                `Details of ${car.kenteken} updated.`
                              )
                            );
                          }}
                          className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                        >
                          {tr('Opslaan', 'Save')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCarPlate(null)}
                          className="text-neutral-400 hover:text-white px-3 py-2"
                        >
                          {tr('Annuleren', 'Cancel')}
                        </button>
                      </div>
                    </div>
                  )}

                  {assigningCarPlate === car.cleanKenteken && (
                    <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                      <div className="text-neutral-200 font-medium flex items-center justify-between">
                        <span>
                          {tr(
                            `Eigenaar direct toewijzen aan ${car.kenteken}`,
                            `Assign owner directly to ${car.kenteken}`
                          )}
                        </span>
                        <span className="text-xs text-neutral-500 font-normal">
                          {tr('Verschijnt direct in het profiel van dit lid', 'Appears in member profile')}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Kies geregistreerd lid', 'Select registered member')}
                          </label>
                          <select
                            value=""
                            onChange={(e) => {
                              const selEmail = e.target.value;
                              if (!selEmail) return;
                              const found = members.find((m) => m.email === selEmail);
                              setAssignDraft({
                                ...assignDraft,
                                email: selEmail,
                                naam: found?.naam || assignDraft.naam,
                              });
                              setAssignError(null);
                            }}
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          >
                            <option value="">
                              {tr('— Selecteer lid uit lijst —', '— Pick from members —')}
                            </option>
                            {members
                              .filter((m) => Boolean(m.email))
                              .map((m) => (
                                <option key={m.id || m.email} value={m.email}>
                                  {m.naam} ({m.email})
                                </option>
                              ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('E-mailadres lid', 'Member email')}
                          </label>
                          <input
                            type="email"
                            value={assignDraft.email}
                            onChange={(e) => {
                              setAssignDraft({ ...assignDraft, email: e.target.value });
                              if (assignError) setAssignError(null);
                            }}
                            placeholder="lid@voorbeeld.nl"
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm font-mono"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Naam van eigenaar', 'Owner name')}
                          </label>
                          <input
                            type="text"
                            value={assignDraft.naam}
                            onChange={(e) =>
                              setAssignDraft({ ...assignDraft, naam: e.target.value })
                            }
                            placeholder="Volledige naam"
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Bezitsperiode', 'Ownership period')}
                          </label>
                          <input
                            type="text"
                            value={assignDraft.periode}
                            onChange={(e) =>
                              setAssignDraft({ ...assignDraft, periode: e.target.value })
                            }
                            placeholder="2020 - heden"
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Type eigenaarschap', 'Ownership type')}
                          </label>
                          <select
                            value={assignDraft.isHuidig ? 'huidig' : 'voormalig'}
                            onChange={(e) => {
                              const isH = e.target.value === 'huidig';
                              setAssignDraft({
                                ...assignDraft,
                                isHuidig: isH,
                                slotType: isH ? 'huidig' : 'tussenliggend',
                              });
                            }}
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          >
                            <option value="huidig">
                              {tr('Huidige eigenaar', 'Current owner')}
                            </option>
                            <option value="voormalig">
                              {tr('Voormalige eigenaar', 'Former owner')}
                            </option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-neutral-400 block">
                            {tr('Interne toelichting', 'Internal note')}
                          </label>
                          <input
                            type="text"
                            value={assignDraft.opmerking}
                            onChange={(e) =>
                              setAssignDraft({ ...assignDraft, opmerking: e.target.value })
                            }
                            placeholder="Toegewezen door beheerder"
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                      </div>

                      {assignError && <p className="text-rose-300">{assignError}</p>}

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-neutral-800">
                        <span className="text-neutral-500">
                          {tr(
                            'De auto wordt direct geactiveerd en gekoppeld aan het profiel van dit lid.',
                            'Car is activated and linked to this member profile.'
                          )}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const res = VolvoStore.assignCarOwnerByAdmin({
                                kenteken: car.kenteken,
                                email: assignDraft.email,
                                naam: assignDraft.naam,
                                periode: assignDraft.periode,
                                isHuidig: assignDraft.isHuidig,
                                slotType: assignDraft.slotType,
                                opmerking: assignDraft.opmerking,
                              });

                              if (!res.ok) {
                                setAssignError(res.error || 'Toewijzen mislukt.');
                                return;
                              }

                              setAssigningCarPlate(null);
                              setAssignError(null);
                              loadArchiveData();
                              showNotice(
                                tr(
                                  `${car.kenteken} succesvol toegewezen aan ${assignDraft.naam} (${assignDraft.email}).`,
                                  `${car.kenteken} successfully assigned to ${assignDraft.naam} (${assignDraft.email}).`
                                )
                              );
                            }}
                            className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm"
                          >
                            {tr('Eigenaar toewijzen & opslaan', 'Assign owner & save')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAssigningCarPlate(null);
                              setAssignError(null);
                            }}
                            className="text-neutral-400 hover:text-white px-3 py-2"
                          >
                            {tr('Annuleren', 'Cancel')}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB: BERICHTEN VIA CONTACTFORMULIER */}
      {activeTab === 'berichten' && (
        <section className="space-y-6">
          {/* Statusbalk Uitgaande E-mail + Actieknoppen */}
          <div className="border border-neutral-800 bg-neutral-950 p-4 sm:p-5 rounded-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="uppercase tracking-[0.14em] text-neutral-500">
                    {tr('Uitgaande e-mail vanaf info@p80legacy.nl', 'Outbound email from info@p80legacy.nl')}
                  </span>
                  {resendConfigured ? (
                    <span className="px-2 py-0.5 rounded-sm border border-emerald-800 bg-emerald-950/40 text-emerald-300 text-[11px]">
                      {tr('Actief (Resend gekoppeld)', 'Active (Resend connected)')}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-sm border border-amber-800 bg-amber-950/30 text-amber-200 text-[11px]">
                      {tr('Alleen P80-accountberichten actief (Resend optioneel)', 'In-app messages active (Resend optional)')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {resendConfigured
                    ? tr(
                        'Antwoorden worden rechtstreeks verzonden namens P80 Legacy <info@p80legacy.nl> én kunnen voor leden ook in hun P80-account getoond worden.',
                        'Replies are sent directly from P80 Legacy <info@p80legacy.nl> and can also be delivered into registered members’ P80 accounts.'
                      )
                    : tr(
                        'Geregistreerde leden kun je nú al direct een persoonlijk bericht sturen in hun P80-account. Wil je ook echte e-mails versturen vanaf info@p80legacy.nl? Koppel dan gratis Resend.',
                        'You can message registered members directly inside their P80 account right now. Connect free Resend to also send emails from info@p80legacy.nl.'
                      )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                {!resendConfigured && (
                  <button
                    type="button"
                    onClick={() => setShowResendSetupHelp((prev) => !prev)}
                    className="px-3 py-2 rounded-sm border border-neutral-700 hover:border-white text-neutral-200 hover:text-white transition-colors cursor-pointer"
                  >
                    {showResendSetupHelp
                      ? tr('Uitleg sluiten', 'Hide setup guide')
                      : tr('Hoe koppel ik info@p80legacy.nl?', 'How to connect info@p80legacy.nl?')}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setReplyingMessageId(null);
                    setReplyError(null);
                    setComposeDraft({
                      toEmail: '',
                      toName: '',
                      targetUserId: '',
                      subject: 'Bericht van P80 Legacy Beheer',
                      body: '',
                      sendEmail: resendConfigured,
                      sendInApp: !resendConfigured,
                    });
                    setIsComposingNewMsg((prev) => !prev);
                  }}
                  className="px-3.5 py-2 rounded-sm bg-white hover:bg-neutral-200 text-neutral-950 font-medium transition-colors cursor-pointer"
                >
                  {isComposingNewMsg
                    ? tr('Opstellen sluiten', 'Close composer')
                    : tr('Nieuw bericht opstellen', 'Compose new message')}
                </button>

                <button
                  type="button"
                  onClick={loadContactMessages}
                  className="px-3 py-2 rounded-sm border border-neutral-800 hover:border-neutral-600 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                >
                  {tr('Vernieuwen', 'Refresh')}
                </button>
              </div>
            </div>

            {showResendSetupHelp && !resendConfigured && (
              <div className="border-t border-neutral-800 pt-4 text-xs text-neutral-300 space-y-2 leading-relaxed">
                <div className="font-medium text-white">
                  Gratis uitgaande e-mail vanaf info@p80legacy.nl instellen (3 minuten, € 0/mnd):
                </div>
                <ol className="list-decimal list-inside space-y-1 text-neutral-400">
                  <li>
                    Maak een gratis account op <strong className="text-neutral-200">resend.com</strong> (tot 3.000 mails per maand gratis) en voeg bij <em>Domains</em> jouw domein <code className="text-neutral-200">p80legacy.nl</code> toe (regio <em>EU / Ireland</em>).
                  </li>
                  <li>
                    Voeg de getoonde DKIM/send-regels toe in je <strong className="text-neutral-200">TransIP DNS</strong> (je bestaande e-maildoorstuurservice op <code className="text-neutral-200">mx.transip.email</code> blijft gewoon intact!).
                  </li>
                  <li>
                    Maak in Resend een <em>API Key</em> aan en voeg die in <strong className="text-neutral-200">Vercel → Settings → Environment Variables</strong> toe als <code className="text-white font-mono">RESEND_API_KEY</code> (en klik eenmalig op Redeploy). Daarna springt deze balk automatisch op groen!
                  </li>
                </ol>
              </div>
            )}
          </div>

          {/* Nieuw los bericht opstellen vanuit Beheer */}
          {isComposingNewMsg && (
            <div className="border border-neutral-700 bg-neutral-900/50 p-5 rounded-sm space-y-4 text-xs">
              <div className="text-sm font-medium text-white">
                {tr('Nieuw bericht sturen vanuit P80 Legacy Beheer', 'Send new message from P80 Legacy Admin')}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-neutral-400">
                    {tr('Kies geregistreerd lid (optioneel)', 'Pick registered member (optional)')}
                  </label>
                  <select
                    value={composeDraft.targetUserId}
                    onChange={(e) => {
                      const uid = e.target.value;
                      const found = members.find((m) => m.id === uid);
                      setComposeDraft({
                        ...composeDraft,
                        targetUserId: uid,
                        toEmail: found?.email || composeDraft.toEmail,
                        toName: found?.naam || composeDraft.toName,
                        sendInApp: Boolean(uid),
                      });
                      setReplyError(null);
                    }}
                    className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                  >
                    <option value="">
                      {tr('— Of typ handmatig een e-mailadres —', '— Or enter any email manually —')}
                    </option>
                    {members.map((m) => (
                      <option key={m.id || m.email} value={m.id}>
                        {m.naam} {m.email ? `(${m.email})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-neutral-400">
                    {tr('Ontvanger e-mailadres', 'Recipient email')}
                  </label>
                  <input
                    type="email"
                    value={composeDraft.toEmail}
                    onChange={(e) => {
                      const em = e.target.value;
                      const matched = members.find(
                        (m) => m.email && m.email.toLowerCase() === em.trim().toLowerCase()
                      );
                      setComposeDraft({
                        ...composeDraft,
                        toEmail: em,
                        toName: matched?.naam || composeDraft.toName,
                        targetUserId: matched?.id || composeDraft.targetUserId,
                        sendInApp: matched?.id ? true : composeDraft.sendInApp,
                      });
                      setReplyError(null);
                    }}
                    placeholder="ontvanger@voorbeeld.nl"
                    className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-neutral-400">
                    {tr('Onderwerp', 'Subject')}
                  </label>
                  <input
                    type="text"
                    value={composeDraft.subject}
                    onChange={(e) => setComposeDraft({ ...composeDraft, subject: e.target.value })}
                    className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-neutral-400">
                  {tr('Jouw bericht', 'Your message')}
                </label>
                <textarea
                  rows={4}
                  value={composeDraft.body}
                  onChange={(e) => setComposeDraft({ ...composeDraft, body: e.target.value })}
                  placeholder={tr('Typ hier je bericht namens P80 Legacy...', 'Type your message on behalf of P80 Legacy...')}
                  className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className={`inline-flex items-center gap-2 ${resendConfigured ? 'text-neutral-200 cursor-pointer' : 'text-neutral-500'}`}>
                  <input
                    type="checkbox"
                    checked={composeDraft.sendEmail && resendConfigured}
                    disabled={!resendConfigured}
                    onChange={(e) => setComposeDraft({ ...composeDraft, sendEmail: e.target.checked })}
                  />
                  <span>
                    {tr('Verstuur per e-mail vanaf info@p80legacy.nl', 'Send via email from info@p80legacy.nl')}
                  </span>
                </label>

                <label className={`inline-flex items-center gap-2 ${composeDraft.targetUserId ? 'text-neutral-200 cursor-pointer' : 'text-neutral-500'}`}>
                  <input
                    type="checkbox"
                    checked={composeDraft.sendInApp && Boolean(composeDraft.targetUserId)}
                    disabled={!composeDraft.targetUserId}
                    onChange={(e) => setComposeDraft({ ...composeDraft, sendInApp: e.target.checked })}
                  />
                  <span>
                    {composeDraft.targetUserId
                      ? tr('Stuur als persoonlijk bericht in P80-account (Meldingen)', 'Deliver into member P80 account (Notifications)')
                      : tr('Geen gekoppeld P80-account geselecteerd', 'No linked P80 member selected')}
                  </span>
                </label>
              </div>

              {replyError && (
                <p className="text-rose-300 border border-rose-900 bg-rose-950/40 px-3 py-2 rounded-sm">
                  {replyError}
                </p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isSendingReply || !composeDraft.body.trim()}
                  onClick={async () => {
                    setIsSendingReply(true);
                    setReplyError(null);
                    try {
                      const res = await fetch('/api/admin/reply', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          toEmail: composeDraft.toEmail,
                          toName: composeDraft.toName,
                          targetUserId: composeDraft.targetUserId || undefined,
                          subject: composeDraft.subject,
                          replyBody: composeDraft.body,
                          sendEmail: composeDraft.sendEmail && resendConfigured,
                          sendInApp: composeDraft.sendInApp && Boolean(composeDraft.targetUserId),
                        }),
                      });
                      const data = await res.json().catch(() => ({}));
                      if (!res.ok || !data.ok) {
                        setReplyError(data.error || 'Versturen mislukt.');
                        return;
                      }
                      setIsComposingNewMsg(false);
                      loadContactMessages();
                      showNotice(
                        tr('Bericht succesvol verzonden!', 'Message sent successfully!')
                      );
                    } catch {
                      setReplyError('Netwerkfout bij versturen.');
                    } finally {
                      setIsSendingReply(false);
                    }
                  }}
                  className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSendingReply ? tr('Versturen...', 'Sending...') : tr('Bericht versturen', 'Send message')}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsComposingNewMsg(false);
                    setReplyError(null);
                  }}
                  className="text-neutral-400 hover:text-white px-3 py-2 cursor-pointer"
                >
                  {tr('Annuleren', 'Cancel')}
                </button>
              </div>
            </div>
          )}

          {contactMessages.length === 0 ? (
            <p className="py-12 border-y border-neutral-800 text-sm text-neutral-500">
              {tr('Nog geen berichten ontvangen via het contactformulier.', 'No contact messages received yet.')}
            </p>
          ) : (
            <div className="divide-y divide-neutral-800 border-y border-neutral-800">
              {contactMessages.map((msg) => {
                const matchedMember =
                  members.find(
                    (m) => m.email && msg.email && m.email.toLowerCase() === msg.email.toLowerCase()
                  ) ||
                  members.find(
                    (m) => m.naam.trim().toLowerCase() === msg.naam.trim().toLowerCase()
                  );
                const isReplyingHere = replyingMessageId === msg.id;
                const repliesList = Array.isArray(msg.replies) ? msg.replies : [];

                return (
                  <div key={msg.id} className="py-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm text-white font-medium">{msg.naam}</span>
                          {repliesList.length > 0 && (
                            <span className="px-2 py-0.5 rounded-sm border border-emerald-800 bg-emerald-950/40 text-emerald-300 text-[11px]">
                              {tr('Beantwoord', 'Replied')} ({repliesList.length}×)
                            </span>
                          )}
                          {matchedMember && (
                            <span className="px-2 py-0.5 rounded-sm border border-neutral-700 bg-neutral-900 text-neutral-300 text-[11px]">
                              {tr('Lid op P80 Legacy:', 'P80 Member:')} {matchedMember.naam}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-neutral-400 flex flex-wrap items-center gap-2">
                          <span className="font-mono">{msg.email}</span>
                          <span>·</span>
                          <span>{new Date(msg.createdAt).toLocaleString('nl-NL')}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            if (isReplyingHere) {
                              setReplyingMessageId(null);
                              setReplyError(null);
                            } else {
                              setIsComposingNewMsg(false);
                              setReplyingMessageId(msg.id);
                              setReplyDraft({
                                subject: 'Re: Je bericht op P80 Legacy',
                                body: `Hoi ${msg.naam.split(' ')[0] || msg.naam},\n\n`,
                                sendEmail: resendConfigured && msg.email.includes('@'),
                                sendInApp: Boolean(matchedMember?.id),
                                targetUserId: matchedMember?.id || '',
                              });
                              setReplyError(null);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-sm font-medium transition-colors cursor-pointer ${
                            isReplyingHere
                              ? 'border border-white text-white'
                              : 'bg-white hover:bg-neutral-200 text-neutral-950'
                          }`}
                        >
                          {isReplyingHere ? tr('Sluiten', 'Close') : tr('Beantwoorden', 'Reply')}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch(
                              `/api/contact?id=${encodeURIComponent(msg.id)}`,
                              { method: 'DELETE' }
                            );
                            if (res.ok) {
                              setContactMessages((prev) => prev.filter((m) => m.id !== msg.id));
                              showNotice(tr('Bericht verwijderd.', 'Message deleted.'));
                            }
                          }}
                          className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-400 hover:text-rose-300 hover:border-rose-900 transition-colors cursor-pointer"
                        >
                          {tr('Verwijderen', 'Delete')}
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-neutral-300 whitespace-pre-wrap leading-relaxed bg-neutral-900/50 border border-neutral-800/80 p-4 rounded-sm">
                      {msg.bericht}
                    </p>

                    {repliesList.length > 0 && (
                      <div className="pl-4 border-l-2 border-emerald-800/70 space-y-2">
                        {repliesList.map((rep, idx) => (
                          <div
                            key={`${msg.id}-rep-${idx}`}
                            className="bg-neutral-900/30 border border-neutral-800/70 p-3.5 rounded-sm space-y-1 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-neutral-400">
                              <span className="font-medium text-emerald-300">
                                {tr('Jouw antwoord', 'Your reply')} · {rep.subject}
                              </span>
                              <span>
                                {new Date(rep.repliedAt).toLocaleString('nl-NL')} ·{' '}
                                {[
                                  rep.viaEmail ? 'via info@p80legacy.nl' : null,
                                  rep.viaInApp ? 'in P80-account' : null,
                                ]
                                  .filter(Boolean)
                                  .join(' + ')}
                              </span>
                            </div>
                            <p className="text-neutral-200 whitespace-pre-wrap leading-relaxed pt-1">
                              {rep.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {isReplyingHere && (
                      <div className="bg-neutral-900/70 border border-neutral-700 p-4 sm:p-5 rounded-sm space-y-3.5 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="block text-neutral-400">
                              {tr('Onderwerp', 'Subject')}
                            </label>
                            <input
                              type="text"
                              value={replyDraft.subject}
                              onChange={(e) =>
                                setReplyDraft({ ...replyDraft, subject: e.target.value })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-neutral-400">
                              {tr('Koppel aan P80-lid (voor accountbericht)', 'Link to P80 member (for in-app reply)')}
                            </label>
                            <select
                              value={replyDraft.targetUserId}
                              onChange={(e) => {
                                const uid = e.target.value;
                                setReplyDraft({
                                  ...replyDraft,
                                  targetUserId: uid,
                                  sendInApp: Boolean(uid),
                                });
                              }}
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            >
                              <option value="">
                                {tr('— Geen P80-account geselecteerd —', '— No P80 account selected —')}
                              </option>
                              {members.map((m) => (
                                <option key={m.id || m.email} value={m.id}>
                                  {m.naam} {m.email ? `(${m.email})` : ''}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-neutral-400">
                            {tr('Jouw antwoord namens P80 Legacy', 'Your reply on behalf of P80 Legacy')}
                          </label>
                          <textarea
                            rows={4}
                            value={replyDraft.body}
                            onChange={(e) =>
                              setReplyDraft({ ...replyDraft, body: e.target.value })
                            }
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm leading-relaxed"
                            autoFocus
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-5">
                          <label
                            className={`inline-flex items-center gap-2 ${
                              resendConfigured ? 'text-neutral-200 cursor-pointer' : 'text-neutral-500'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={replyDraft.sendEmail && resendConfigured}
                              disabled={!resendConfigured}
                              onChange={(e) =>
                                setReplyDraft({ ...replyDraft, sendEmail: e.target.checked })
                              }
                            />
                            <span>
                              {tr(
                                `E-mail naar ${msg.email} (vanaf info@p80legacy.nl)`,
                                `Email to ${msg.email} (from info@p80legacy.nl)`
                              )}
                            </span>
                          </label>

                          <label
                            className={`inline-flex items-center gap-2 ${
                              replyDraft.targetUserId
                                ? 'text-neutral-200 cursor-pointer'
                                : 'text-neutral-500'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={replyDraft.sendInApp && Boolean(replyDraft.targetUserId)}
                              disabled={!replyDraft.targetUserId}
                              onChange={(e) =>
                                setReplyDraft({ ...replyDraft, sendInApp: e.target.checked })
                              }
                            />
                            <span>
                              {tr(
                                'Persoonlijk bericht in P80-account (Meldingen)',
                                'Direct message in P80 account (Notifications)'
                              )}
                            </span>
                          </label>
                        </div>

                        {replyError && (
                          <p className="text-rose-300 border border-rose-900 bg-rose-950/40 px-3 py-2 rounded-sm">
                            {replyError}
                          </p>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isSendingReply || !replyDraft.body.trim()}
                            onClick={async () => {
                              setIsSendingReply(true);
                              setReplyError(null);
                              try {
                                const res = await fetch('/api/admin/reply', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    messageId: msg.id,
                                    toEmail: msg.email,
                                    toName: msg.naam,
                                    targetUserId: replyDraft.targetUserId || undefined,
                                    subject: replyDraft.subject,
                                    replyBody: replyDraft.body,
                                    originalMessage: msg.bericht,
                                    sendEmail: replyDraft.sendEmail && resendConfigured,
                                    sendInApp:
                                      replyDraft.sendInApp && Boolean(replyDraft.targetUserId),
                                  }),
                                });
                                const data = await res.json().catch(() => ({}));
                                if (!res.ok || !data.ok) {
                                  setReplyError(data.error || 'Antwoord versturen mislukt.');
                                  return;
                                }
                                setReplyingMessageId(null);
                                loadContactMessages();
                                showNotice(
                                  tr('Antwoord verzonden en opgeslagen!', 'Reply sent and saved!')
                                );
                              } catch {
                                setReplyError('Netwerkfout bij versturen.');
                              } finally {
                                setIsSendingReply(false);
                              }
                            }}
                            className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            {isSendingReply
                              ? tr('Versturen...', 'Sending...')
                              : tr('Antwoord versturen', 'Send reply')}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setReplyingMessageId(null);
                              setReplyError(null);
                            }}
                            className="text-neutral-400 hover:text-white px-3 py-2 cursor-pointer"
                          >
                            {tr('Annuleren', 'Cancel')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB: BRANDING & PROMOTIE (ALLEEN VOOR ADMIN) */}
      {activeTab === 'branding' && (
        <section className="space-y-8">
          <p className="text-xs text-neutral-400">
            {tr(
              'Deze promotie-afbeeldingen zijn afgeschermd met je beheerderssessie en niet openbaar toegankelijk voor bezoekers.',
              'These promotional graphics are protected by your admin session and not publicly accessible.'
            )}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {ADMIN_BRANDING_ASSETS.map((item) => (
              <div
                key={item.id}
                className="border border-neutral-800 p-6 rounded-sm flex flex-col justify-between gap-6 bg-neutral-950"
              >
                <div className="space-y-4">
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-neutral-500">{item.dimensions}</div>
                    <h3 className="text-base font-medium text-white">{item.title}</h3>
                    <p className="text-xs text-neutral-400 leading-relaxed">{item.description}</p>
                  </div>

                  <div className={item.previewClass}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-neutral-800 flex items-center justify-between gap-3 text-xs">
                  <a
                    href={item.url}
                    download={item.filename}
                    className="inline-flex items-center gap-2 bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PNG</span>
                  </a>

                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-neutral-400 hover:text-white underline underline-offset-4"
                  >
                    {tr('Open op volledig formaat', 'Open full resolution')}
                  </a>
                </div>
              </div>
            ))}
          </div>

          <div className="border border-neutral-800 p-6 rounded-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                  Kant-en-klare tekst
                </div>
                <h3 className="text-base font-medium text-white">
                  Voorbeeldtekst voor je eerste Facebook-bericht
                </h3>
              </div>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(ADMIN_SUGGESTED_POST_TEXT);
                  setCopiedPostText(true);
                  setTimeout(() => setCopiedPostText(false), 2500);
                }}
                className="inline-flex items-center gap-2 border border-neutral-700 hover:border-white text-neutral-200 hover:text-white px-4 py-2 rounded-sm text-xs transition-colors self-start sm:self-auto cursor-pointer"
              >
                {copiedPostText ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedPostText ? 'Tekst gekopieerd!' : 'Kopieer berichttekst'}</span>
              </button>
            </div>

            <pre className="text-xs sm:text-sm text-neutral-300 whitespace-pre-wrap font-sans leading-relaxed bg-neutral-900/50 border border-neutral-800 p-4 rounded-sm">
              {ADMIN_SUGGESTED_POST_TEXT}
            </pre>
          </div>
        </section>
      )}

      {/* TAB 4: BACK-UP & SYSTEEM */}
      {activeTab === 'systeem' && (
        <section className="space-y-6">
          <div className="border border-neutral-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="uppercase tracking-[0.14em] text-neutral-500">
                {tr('AVG Server-beveiliging', 'GDPR Server Security')}
              </div>
              <div className="text-sm text-white font-medium">
                {VolvoStore.isAdminServiceRoleConfigured()
                  ? tr(
                      'Actief — Ledenlijst & e-mailadressen lopen uitsluitend via de beveiligde server-API',
                      'Active — Member list & emails run strictly via the protected server API'
                    )
                  : tr(
                      'Optioneel: voeg SUPABASE_SERVICE_ROLE_KEY toe in Vercel en draai avg_security_upgrade.sql om publieke RLS volledig dicht te zetten.',
                      'Optional: add SUPABASE_SERVICE_ROLE_KEY in Vercel and run avg_security_upgrade.sql to lock down public RLS.'
                    )}
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-sm border shrink-0 self-start sm:self-auto ${
                VolvoStore.isAdminServiceRoleConfigured()
                  ? 'border-emerald-800 bg-emerald-950/40 text-emerald-300'
                  : 'border-amber-800 bg-amber-950/30 text-amber-200'
              }`}
            >
              {VolvoStore.isAdminServiceRoleConfigured()
                ? tr('AVG Strikte Modus', 'GDPR Strict Mode')
                : tr('Standaard Modus', 'Standard Mode')}
            </span>
          </div>

          {/* Permanente P80 APK-Erfgoedkluis */}
          <div className="border border-neutral-800 p-6 rounded-sm space-y-4 bg-neutral-950">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                  {tr('APK-Erfgoedkluis (p80-apk-archive)', 'MOT Heritage Vault')}
                </div>
                <h3 className="text-lg font-light text-white">
                  {tr(
                    'Blijvend meerjarig APK-archief voor alle Nederlandse P80’s',
                    'Permanent multi-year MOT archive for all Dutch P80s'
                  )}
                </h3>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {tr(
                    'De RDW wist APK-keuringen en aandachtspunten na ~3 jaar. P80 Legacy bewaart alle bestaande keuringen blijvend en vult wekelijks én bij paginabezoek automatisch nieuwe keuringen aan.',
                    'RDW purges MOT inspections after ~3 years. P80 Legacy preserves all existing inspections permanently and appends new inspections automatically.'
                  )}
                </p>
              </div>

              <button
                type="button"
                disabled={isSyncingApkArchive}
                onClick={async () => {
                  setIsSyncingApkArchive(true);
                  try {
                    const sinceDate = apkMeta?.baselineCompletedAt
                      ? new Date(Date.now() - 45 * 86400_000)
                          .toISOString()
                          .slice(0, 10)
                          .replace(/-/g, '')
                      : undefined;
                    const res = await fetch('/api/admin/apk-archive', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(sinceDate ? { sinceDate } : {}),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (res.ok && data.meta) {
                      setApkMeta(data.meta);
                      showNotice(
                        tr(
                          `APK-kluis bijgewerkt (${data.newlyAddedInspections || 0} nieuwe keuringen toegevoegd).`,
                          `MOT vault updated (${data.newlyAddedInspections || 0} new inspections added).`
                        )
                      );
                    } else {
                      showNotice(data.error || tr('Synchroniseren mislukt.', 'Sync failed.'));
                    }
                  } catch {
                    showNotice(tr('Netwerkfout bij synchroniseren.', 'Network error during sync.'));
                  } finally {
                    setIsSyncingApkArchive(false);
                  }
                }}
                className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs transition-colors disabled:opacity-50 shrink-0 self-start sm:self-auto cursor-pointer"
              >
                {isSyncingApkArchive
                  ? tr('Bezig met bijwerken...', 'Syncing...')
                  : tr('Nieuwe APK-keuringen ophalen', 'Sync new MOT inspections')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-neutral-800 text-xs">
              <div className="space-y-0.5">
                <div className="text-neutral-500">
                  {tr("P80's met vastgelegde APK", 'P80s with archived MOT')}
                </div>
                <div className="text-xl font-light text-white tabular-nums">
                  {apkMeta ? apkMeta.totalVehiclesWithHistory.toLocaleString('nl-NL') : '—'}
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="text-neutral-500">
                  {tr('Totaal bewaarde keuringen', 'Total preserved inspections')}
                </div>
                <div className="text-xl font-light text-white tabular-nums">
                  {apkMeta ? apkMeta.totalInspections.toLocaleString('nl-NL') : '—'}
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="text-neutral-500">
                  {tr('Laatste synchronisatie', 'Last synchronized')}
                </div>
                <div className="text-sm text-neutral-200">
                  {apkMeta?.lastSyncedAt
                    ? new Date(apkMeta.lastSyncedAt).toLocaleString('nl-NL')
                    : tr('Nog niet uitgevoerd', 'Not synced yet')}
                </div>
              </div>
            </div>
          </div>

          {/* Automatische Wekelijkse Cloud-Back-ups */}
          <div className="border border-neutral-800 p-6 rounded-sm space-y-5 bg-neutral-950">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                  {tr('Cloud Back-upbeheer', 'Cloud Backup Management')}
                </div>
                <h3 className="text-lg font-light text-white">
                  {tr('Automatische Cloud Back-ups (Vercel Cron & Supabase)', 'Automated Cloud Backups')}
                </h3>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {tr(
                    'Wekelijks op zondagnacht om 03:00 uur wordt automatisch een complete momentopname van alle tabellen versleuteld opgeslagen in de afgeschermde p80-backups bucket.',
                    'Every Sunday at 03:00 AM UTC a full snapshot of all tables is encrypted and stored in the private p80-backups bucket.'
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isCreatingCloudBackup}
                  onClick={async () => {
                    setIsCreatingCloudBackup(true);
                    try {
                      const res = await fetch('/api/admin/backups', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'create' }),
                      });
                      const data = await res.json().catch(() => ({}));
                      if (res.ok) {
                        showNotice(tr('Nieuwe cloud back-up succesvol aangemaakt.', 'New cloud backup created successfully.'));
                        loadCloudBackups();
                      } else {
                        showNotice(data.error || tr('Maken van back-up mislukt.', 'Backup creation failed.'));
                      }
                    } catch {
                      showNotice(tr('Netwerkfout bij maken van back-up.', 'Network error creating backup.'));
                    } finally {
                      setIsCreatingCloudBackup(false);
                    }
                  }}
                  className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isCreatingCloudBackup
                    ? tr('Bezig met back-up...', 'Creating backup...')
                    : tr('Nu handmatig cloud back-up maken', 'Create cloud backup now')}
                </button>
              </div>
            </div>

            {cloudBackups.length === 0 ? (
              <p className="text-xs text-neutral-500 border-t border-neutral-800 pt-4">
                {tr(
                  'Nog geen eerdere wekelijkse back-ups gevonden. Klik op de knop hierboven om de eerste cloud back-up direct te genereren.',
                  'No previous weekly backups found yet. Click the button above to generate the first cloud backup immediately.'
                )}
              </p>
            ) : (
              <div className="divide-y divide-neutral-800 border-t border-neutral-800 pt-2">
                {cloudBackups.map((b) => (
                  <div
                    key={b.name}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-mono text-white text-sm">{b.name}</div>
                      <div className="text-neutral-500">
                        {b.createdAt ? new Date(b.createdAt).toLocaleString('nl-NL') : 'Onbekende datum'} ·{' '}
                        <span className="tabular-nums">{(b.sizeBytes / 1024).toFixed(1)} KB</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`/api/admin/backups?download=${encodeURIComponent(b.name)}`}
                        className="px-3 py-1.5 rounded-sm border border-neutral-700 hover:border-white text-neutral-200 hover:text-white transition-colors"
                      >
                        {tr('Downloaden', 'Download')}
                      </a>

                      <button
                        type="button"
                        disabled={restoringBackupName === b.name}
                        onClick={async () => {
                          const confirmed = window.confirm(
                            tr(
                              `Weet je zeker dat je alle database-tabellen wilt herstellen vanuit ${b.name}?`,
                              `Are you sure you want to restore all database tables from ${b.name}?`
                            )
                          );
                          if (!confirmed) return;

                          setRestoringBackupName(b.name);
                          try {
                            const res = await fetch('/api/admin/backups', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ action: 'restore', filename: b.name }),
                            });
                            const data = await res.json().catch(() => ({}));
                            if (res.ok) {
                              showNotice(tr('Archief succesvol hersteld vanuit cloud back-up.', 'Archive successfully restored from cloud backup.'));
                              loadArchiveData();
                              VolvoStore.syncFromCloud().catch(() => {});
                            } else {
                              showNotice(data.error || tr('Herstellen mislukt.', 'Restore failed.'));
                            }
                          } catch {
                            showNotice(tr('Netwerkfout bij herstellen.', 'Network error restoring backup.'));
                          } finally {
                            setRestoringBackupName(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-sm border border-neutral-800 hover:border-amber-600 text-neutral-400 hover:text-amber-200 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {restoringBackupName === b.name
                          ? tr('Bezig met herstel...', 'Restoring...')
                          : tr('Herstellen', 'Restore')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="border border-neutral-800 p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">Export</div>
              <h3 className="text-lg font-light text-white">
                {tr('Archiefback-up downloaden', 'Download archive backup')}
              </h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {tr(
                  "Download alle auto-pagina's, eigendomsclaims, foto's, verhalen en onderhoudsregels als volledig JSON-bestand.",
                  'Download all car pages, ownership claims, photos, stories and maintenance records as a complete JSON file.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportJson}
              className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2.5 rounded-sm text-xs self-start transition-colors"
            >
              {tr('Download JSON-back-up', 'Download JSON backup')}
            </button>
          </div>

          <div className="border border-neutral-800 p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">Import</div>
              <h3 className="text-lg font-light text-white">
                {tr('Back-up herstellen', 'Restore backup')}
              </h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {tr(
                  'Laad een eerder opgeslagen JSON-back-up in om het lokale archief direct te herstellen.',
                  'Load a previously saved JSON backup to restore the local archive immediately.'
                )}
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="border border-neutral-700 hover:border-white text-white font-medium px-4 py-2.5 rounded-sm text-xs transition-colors"
              >
                {tr('Kies JSON-bestand', 'Choose JSON file')}
              </button>
            </div>
          </div>

          <div className="border border-neutral-800 p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
                {tr('Systeem', 'System')}
              </div>
              <h3 className="text-lg font-light text-white">
                {tr('Standaardstaat herstellen', 'Reset to clean state')}
              </h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {tr(
                  'Zet alle lokaal toegevoegde testwijzigingen terug naar de oorspronkelijke lege startset van P80 Legacy.',
                  'Clear all locally saved test changes back to the clean initial state of P80 Legacy.'
                )}
              </p>
            </div>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="border border-neutral-800 hover:border-rose-900 text-neutral-400 hover:text-rose-300 px-4 py-2.5 rounded-sm text-xs self-start transition-colors"
              >
                {tr('Terugzetten naar standaard', 'Reset to defaults')}
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    VolvoStore.resetArchiveToDefaults();
                    setConfirmReset(false);
                    loadArchiveData();
                    showNotice(
                      tr(
                        'Archief teruggezet naar de standaardwaarden.',
                        'Archive reset to clean defaults.'
                      )
                    );
                  }}
                  className="bg-rose-900 hover:bg-rose-800 text-white font-medium px-3.5 py-2 rounded-sm"
                >
                  {tr('Bevestig reset', 'Confirm reset')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-neutral-400 hover:text-white px-2 py-2"
                >
                  {tr('Annuleren', 'Cancel')}
                </button>
              </div>
            )}
          </div>
          </div>
        </section>
      )}
    </div>
  );
}
