'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { VolvoStore, ArchiveBackupPayload } from '@/lib/store';
import {
  VolvoCar,
  EigenaarRecord,
  FotoItem,
  VerhaalRecord,
  OnderhoudRecord,
  ModificatieRecord,
  SchadeRecord,
  VerificationLevel,
  TransmissieType,
} from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { cleanKenteken } from '@/utils/kenteken';

type AdminTab = 'claims' | 'bijdragen' | 'autos' | 'systeem';
type ContributionFilter = 'alle' | 'foto' | 'verhaal' | 'onderhoud' | 'modificatie' | 'schade';

export default function AdminPage() {
  const [authChecking, setAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [usingDefaultPassword, setUsingDefaultPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('claims');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Archiefdata
  const [cars, setCars] = useState<VolvoCar[]>([]);
  const [owners, setOwners] = useState<EigenaarRecord[]>([]);
  const [photos, setPhotos] = useState<FotoItem[]>([]);
  const [stories, setStories] = useState<VerhaalRecord[]>([]);
  const [maintenance, setMaintenance] = useState<OnderhoudRecord[]>([]);
  const [mods, setMods] = useState<ModificatieRecord[]>([]);
  const [damages, setDamages] = useState<SchadeRecord[]>([]);

  // Filters
  const [claimFilter, setClaimFilter] = useState<'alle' | 'open' | 'geverifieerd'>('alle');
  const [claimQuery, setClaimQuery] = useState('');

  const [contribType, setContribType] = useState<ContributionFilter>('alle');
  const [contribQuery, setContribQuery] = useState('');

  const [carQuery, setCarQuery] = useState('');
  const [showRdwOnlyCars, setShowRdwOnlyCars] = useState(false);

  // Inline edit states
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [photoDraft, setPhotoDraft] = useState({ titel: '', omschrijving: '', jaar: 1998 });

  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [storyDraft, setStoryDraft] = useState({ titel: '', tekst: '', periode: '' });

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

  const [confirmReset, setConfirmReset] = useState(false);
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

  useEffect(() => {
    if (!isAuthenticated) return;
    loadArchiveData();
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
    setIsAuthenticated(false);
  };

  // Gefilterde lijsten
  const filteredOwners = useMemo(() => {
    return owners.filter((o) => {
      if (claimFilter === 'open' && o.verificatieNiveau === 3) return false;
      if (claimFilter === 'geverifieerd' && o.verificatieNiveau !== 3) return false;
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
  }, [owners, claimFilter, claimQuery]);

  const unifiedContributions = useMemo(() => {
    const items: {
      id: string;
      kind: Exclude<ContributionFilter, 'alle'>;
      kindLabel: string;
      kenteken: string;
      datum: string;
      auteur: string;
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
        Beheerstatus controleren...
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
              P80 Legacy · Beheer
            </div>
            <h1 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
              Aanmelden als beheerder
            </h1>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Beheer eigendomsclaims, foto&apos;s, verhalen, auto-pagina&apos;s en archiefback-ups.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="text-xs uppercase tracking-[0.14em] text-neutral-400 block">
                Beheerwachtwoord
              </label>
              <input
                id="admin-password"
                type="password"
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder="Voer wachtwoord in"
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
              {isSubmittingAuth ? 'Controleren...' : 'Aanmelden'}
            </button>
          </form>

          {usingDefaultPassword && (
            <div className="pt-4 border-t border-neutral-800 text-xs text-neutral-500 leading-relaxed">
              Lokale ontwikkelmodus zonder <code className="text-neutral-300">ADMIN_PASSWORD</code> in{' '}
              <code className="text-neutral-300">.env.local</code>. Standaard wachtwoord:{' '}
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
  const unverifiedClaimsCount = owners.filter((o) => o.verificatieNiveau < 3).length;
  const totalContributionsCount =
    photos.length + stories.length + maintenance.length + mods.length + damages.length;

  const tabs: { id: AdminTab; label: string; count?: number }[] = [
    { id: 'claims', label: 'Claims & verificatie', count: unverifiedClaimsCount },
    { id: 'bijdragen', label: "Foto's & bijdragen", count: totalContributionsCount },
    { id: 'autos', label: "Auto-pagina's", count: activeArchiveCarsCount },
    { id: 'systeem', label: 'Back-up & systeem' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 flex-1 w-full">
      {/* 1. Kopbalk */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">Beheeromgeving</div>
          <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
            P80 Legacy Admin
          </h1>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="self-start sm:self-auto text-xs uppercase tracking-[0.14em] text-neutral-400 hover:text-white border border-neutral-800 hover:border-neutral-600 px-4 py-2.5 rounded-sm transition-colors"
        >
          Uitloggen
        </button>
      </div>

      {/* Statusmelding bij acties */}
      {statusNotice && (
        <div className="border border-neutral-700 bg-neutral-900 px-4 py-3 text-xs text-neutral-200 rounded-sm">
          {statusNotice}
        </div>
      )}

      {/* 2. Kerncijfers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-neutral-800">
        <div className="border-r border-b border-neutral-800 p-5 space-y-1">
          <div className="text-xs text-neutral-500">Actieve auto-pagina&apos;s</div>
          <div className="text-3xl font-light text-white tabular-nums">{activeArchiveCarsCount}</div>
        </div>
        <div className="border-r border-b border-neutral-800 p-5 space-y-1">
          <div className="text-xs text-neutral-500">Openstaande claims (niv. 1–2)</div>
          <div className="text-3xl font-light text-white tabular-nums">{unverifiedClaimsCount}</div>
        </div>
        <div className="border-r border-b border-neutral-800 p-5 space-y-1">
          <div className="text-xs text-neutral-500">Gebruikersfoto&apos;s</div>
          <div className="text-3xl font-light text-white tabular-nums">{photos.length}</div>
        </div>
        <div className="border-r border-b border-neutral-800 p-5 space-y-1">
          <div className="text-xs text-neutral-500">Verhalen &amp; onderhoud</div>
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

      {/* =====================================================================
          TAB 1: EIGENDOMSCLAIMS & VERIFICATIE
      ===================================================================== */}
      {activeTab === 'claims' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(
                [
                  { id: 'alle', label: `Alle (${owners.length})` },
                  { id: 'open', label: `Te verifiëren (${unverifiedClaimsCount})` },
                  {
                    id: 'geverifieerd',
                    label: `Geverifieerd (${owners.length - unverifiedClaimsCount})`,
                  },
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
              placeholder="Filter op kenteken of naam..."
              className="bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2 rounded-sm text-xs w-full sm:w-64 focus:outline-none"
            />
          </div>

          {filteredOwners.length === 0 ? (
            <p className="py-8 text-sm text-neutral-500">Geen eigendomsclaims gevonden.</p>
          ) : (
            <div className="divide-y divide-neutral-800 border-y border-neutral-800">
              {filteredOwners.map((owner) => (
                <div
                  key={owner.id}
                  className="py-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start lg:items-center"
                >
                  <div className="lg:col-span-2 flex items-center gap-3">
                    <Link href={`/auto/${cleanKenteken(owner.carKenteken)}`}>
                      <KentekenBadge kenteken={owner.carKenteken} size="sm" />
                    </Link>
                  </div>

                  <div className="lg:col-span-5 space-y-1">
                    <div className="text-sm text-white font-medium">
                      {owner.naam}{' '}
                      <span className="text-neutral-500 font-normal">
                        · {owner.periode} ({owner.isHuidig ? 'Huidige eigenaar' : 'Oud-eigenaar'})
                      </span>
                    </div>
                    {owner.opmerking && (
                      <p className="text-xs text-neutral-400 leading-relaxed">{owner.opmerking}</p>
                    )}
                  </div>

                  <div className="lg:col-span-5 flex flex-wrap items-center lg:justify-end gap-2 text-xs">
                    {([1, 2, 3] as VerificationLevel[]).map((lvl) => {
                      const active = owner.verificatieNiveau === lvl;
                      const lbl =
                        lvl === 1
                          ? 'Niv. 1 · Onbevestigd'
                          : lvl === 2
                          ? 'Niv. 2 · Community'
                          : 'Niv. 3 · Geverifieerd';
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => {
                            VolvoStore.updateOwnerVerification(owner.id, lvl);
                            showNotice(`Verificatieniveau voor ${owner.naam} ingesteld op niveau ${lvl}.`);
                          }}
                          className={`px-2.5 py-1.5 rounded-sm border transition-colors ${
                            active
                              ? 'bg-white text-neutral-950 border-white font-medium'
                              : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-600'
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        VolvoStore.deleteOwner(owner.id);
                        showNotice(`Claim van ${owner.naam} verwijderd.`);
                      }}
                      className="px-2.5 py-1.5 rounded-sm border border-neutral-800 text-neutral-400 hover:text-rose-300 hover:border-rose-900 transition-colors"
                    >
                      Verwijderen
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* =====================================================================
          TAB 2: FOTO'S & BIJDRAGEN MODEREREN
      ===================================================================== */}
      {activeTab === 'bijdragen' && (
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(
                [
                  { id: 'alle', label: 'Alle' },
                  { id: 'foto', label: `Foto's (${photos.length})` },
                  { id: 'verhaal', label: `Verhalen (${stories.length})` },
                  { id: 'onderhoud', label: `Onderhoud (${maintenance.length})` },
                  { id: 'modificatie', label: `Modificaties (${mods.length})` },
                  { id: 'schade', label: `Schade (${damages.length})` },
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
              placeholder="Zoek op kenteken, titel of auteur..."
              className="bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2 rounded-sm text-xs w-full md:w-64 focus:outline-none"
            />
          </div>

          {unifiedContributions.length === 0 ? (
            <p className="py-8 text-sm text-neutral-500">Geen bijdragen gevonden voor dit filter.</p>
          ) : (
            <div className="divide-y divide-neutral-800 border-y border-neutral-800">
              {unifiedContributions.map((item) => {
                const isEditingThisPhoto = item.kind === 'foto' && editingPhotoId === item.id;
                const isEditingThisStory = item.kind === 'verhaal' && editingStoryId === item.id;

                return (
                  <div key={`${item.kind}-${item.id}`} className="py-5 space-y-4">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                      {/* Kenteken + type */}
                      <div className="lg:col-span-3 flex items-center gap-3">
                        {item.photoUrl && (
                          <div className="relative w-16 h-12 bg-neutral-900 shrink-0 overflow-hidden">
                            <Image
                              src={item.photoUrl}
                              alt={item.titel}
                              fill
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
                            {item.kindLabel}
                          </div>
                        </div>
                      </div>

                      {/* Inhoud */}
                      <div className="lg:col-span-6 space-y-1">
                        <div className="text-sm font-medium text-white">{item.titel}</div>
                        <p className="text-xs text-neutral-400 leading-relaxed line-clamp-3">
                          {item.tekst}
                        </p>
                        <div className="text-xs text-neutral-500">
                          Door {item.auteur} · {item.datum}
                        </div>
                      </div>

                      {/* Acties */}
                      <div className="lg:col-span-3 flex items-center lg:justify-end gap-2 text-xs">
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
                            Bewerken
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
                            Bewerken
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteContribution(item.kind, item.id)}
                          className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-400 hover:text-rose-300 hover:border-rose-900 transition-colors"
                        >
                          Verwijderen
                        </button>
                      </div>
                    </div>

                    {/* Inline Foto Bewerken */}
                    {isEditingThisPhoto && (
                      <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-neutral-400 block">Fototitel</label>
                            <input
                              type="text"
                              value={photoDraft.titel}
                              onChange={(e) => setPhotoDraft({ ...photoDraft, titel: e.target.value })}
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">Jaartal</label>
                            <input
                              type="number"
                              value={photoDraft.jaar}
                              onChange={(e) =>
                                setPhotoDraft({ ...photoDraft, jaar: Number(e.target.value) || 1998 })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">Omschrijving</label>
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
                              showNotice('Fotogegevens opgeslagen.');
                            }}
                            className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                          >
                            Opslaan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPhotoId(null)}
                            className="text-neutral-400 hover:text-white px-3 py-2"
                          >
                            Annuleren
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Inline Verhaal Bewerken */}
                    {isEditingThisStory && (
                      <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-neutral-400 block">Titel</label>
                            <input
                              type="text"
                              value={storyDraft.titel}
                              onChange={(e) => setStoryDraft({ ...storyDraft, titel: e.target.value })}
                              className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-neutral-400 block">Periode</label>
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
                          <label className="text-neutral-400 block">Verhaaltekst</label>
                          <textarea
                            rows={4}
                            value={storyDraft.tekst}
                            onChange={(e) => setStoryDraft({ ...storyDraft, tekst: e.target.value })}
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              VolvoStore.updateStory(item.id, storyDraft);
                              setEditingStoryId(null);
                              showNotice('Verhaal opgeslagen.');
                            }}
                            className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                          >
                            Opslaan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingStoryId(null)}
                            className="text-neutral-400 hover:text-white px-3 py-2"
                          >
                            Annuleren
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

      {/* =====================================================================
          TAB 3: AUTO-PAGINA'S BEHEREN
      ===================================================================== */}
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
              <span>Toon ook niet-geclaimde RDW-registervoertuigen</span>
            </label>

            <input
              type="text"
              value={carQuery}
              onChange={(e) => setCarQuery(e.target.value)}
              placeholder="Zoek op kenteken, model of kleur..."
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

                    <div className="lg:col-span-6 space-y-1">
                      <div className="text-sm text-white font-medium">
                        Volvo {car.model} {car.uitvoering}{' '}
                        <span className="text-neutral-500 font-normal">· {car.bouwjaar}</span>
                      </div>
                      <div className="text-xs text-neutral-400">
                        {car.motor} · {car.kleur} · Historie {car.historieScore}%
                      </div>
                    </div>

                    <div className="lg:col-span-4 flex flex-wrap items-center lg:justify-end gap-2 text-xs">
                      <Link
                        href={`/auto/${car.cleanKenteken}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                      >
                        <span>Openen</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>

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
                        Bewerken
                      </button>

                      {car.isRdwRegisterOnly ? (
                        <button
                          type="button"
                          onClick={() => {
                            VolvoStore.updateCarDetails(car.cleanKenteken, {
                              isRdwRegisterOnly: false,
                            });
                            showNotice(`${car.kenteken} geactiveerd als archiefpagina.`);
                          }}
                          className="px-3 py-1.5 rounded-sm bg-white text-neutral-950 font-medium"
                        >
                          Activeren
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            VolvoStore.archiveOrDeleteCar(car.cleanKenteken);
                            showNotice(`${car.kenteken} verwijderd uit actieve archiefpagina's.`);
                          }}
                          className="px-3 py-1.5 rounded-sm border border-neutral-800 text-neutral-400 hover:text-rose-300 hover:border-rose-900 transition-colors"
                        >
                          Deactiveren
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="bg-neutral-900 border border-neutral-800 p-4 space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">Uitvoering</label>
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
                          <label className="text-neutral-400 block">Fabriekskleur</label>
                          <input
                            type="text"
                            value={carDraft.kleur}
                            onChange={(e) => setCarDraft({ ...carDraft, kleur: e.target.value })}
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">Motoromschrijving</label>
                          <input
                            type="text"
                            value={carDraft.motor}
                            onChange={(e) => setCarDraft({ ...carDraft, motor: e.target.value })}
                            className="w-full bg-neutral-950 border border-neutral-700 text-white px-3 py-2 rounded-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-neutral-400 block">Transmissie</label>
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
                            <option value="Handgeschakeld (5-bak)">Handgeschakeld (5-bak)</option>
                            <option value="Automaat (4-traps)">Automaat (4-traps)</option>
                            <option value="Automaat (5-traps)">Automaat (5-traps)</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            VolvoStore.updateCarDetails(car.cleanKenteken, carDraft);
                            setEditingCarPlate(null);
                            showNotice(`Gegevens van ${car.kenteken} bijgewerkt.`);
                          }}
                          className="bg-white text-neutral-950 font-medium px-4 py-2 rounded-sm"
                        >
                          Opslaan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCarPlate(null)}
                          className="text-neutral-400 hover:text-white px-3 py-2"
                        >
                          Annuleren
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          TAB 4: BACK-UP & SYSTEEM
      ===================================================================== */}
      {activeTab === 'systeem' && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="border border-neutral-800 p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">Export</div>
              <h3 className="text-lg font-light text-white">Archiefback-up downloaden</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Download alle auto-pagina&apos;s, eigendomsclaims, foto&apos;s, verhalen en onderhoudsregels als volledig JSON-bestand.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportJson}
              className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2.5 rounded-sm text-xs self-start transition-colors"
            >
              Download JSON-back-up
            </button>
          </div>

          <div className="border border-neutral-800 p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">Import</div>
              <h3 className="text-lg font-light text-white">Back-up herstellen</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Laad een eerder opgeslagen JSON-back-up in om het lokale archief direct te herstellen.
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
                Kies JSON-bestand
              </button>
            </div>
          </div>

          <div className="border border-neutral-800 p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">Systeem</div>
              <h3 className="text-lg font-light text-white">Standaardstaat herstellen</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Zet alle lokaal toegevoegde testwijzigingen terug naar de oorspronkelijke startset van P80 Legacy.
              </p>
            </div>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="border border-neutral-800 hover:border-rose-900 text-neutral-400 hover:text-rose-300 px-4 py-2.5 rounded-sm text-xs self-start transition-colors"
              >
                Terugzetten naar standaard
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    VolvoStore.resetArchiveToDefaults();
                    setConfirmReset(false);
                    loadArchiveData();
                    showNotice('Archief teruggezet naar de standaardwaarden.');
                  }}
                  className="bg-rose-900 hover:bg-rose-800 text-white font-medium px-3.5 py-2 rounded-sm"
                >
                  Bevestig reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-neutral-400 hover:text-white px-2 py-2"
                >
                  Annuleren
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
