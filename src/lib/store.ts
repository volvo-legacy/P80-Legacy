'use client';

import {
  VolvoCar,
  TimelineEvent,
  FotoItem,
  EigenaarRecord,
  OnderhoudRecord,
  ModificatieRecord,
  SchadeRecord,
  VerhaalRecord,
  Melding,
  GebruikerProfiel,
  UserRole,
  VerificationLevel
} from '@/types/volvo';
import {
  INITIAL_TIMELINE_EVENTS,
  INITIAL_PHOTOS,
  INITIAL_OWNERS,
  INITIAL_MAINTENANCE,
  INITIAL_MODS,
  INITIAL_DAMAGES,
  INITIAL_STORIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_USER_PROFILE
} from '@/data/mockVolvoData';
import { getCompleteSurvivalRegister } from '@/data/rdwSurvivalRegister';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';
import { calculateHistorieScore } from '@/utils/score';
import {
  syncCarToSupabase,
  syncPhotoToSupabase,
  syncMaintenanceToSupabase,
  syncModToSupabase,
  syncDamageToSupabase,
  syncStoryToSupabase,
  syncOwnerToSupabase,
  deleteRecordFromSupabase
} from '@/lib/supabase';

export interface ArchiveBackupPayload {
  version: string;
  exportedAt: string;
  cars: VolvoCar[];
  timeline: TimelineEvent[];
  photos: FotoItem[];
  owners: EigenaarRecord[];
  maintenance: OnderhoudRecord[];
  mods: ModificatieRecord[];
  damages: SchadeRecord[];
  stories: VerhaalRecord[];
}

export { calculateHistorieScore };

const STORAGE_KEYS = {
  CARS: 'p80legacy_cars_v1',
  TIMELINE: 'p80legacy_timeline_v1',
  PHOTOS: 'p80legacy_photos_v1',
  OWNERS: 'p80legacy_owners_v1',
  MAINTENANCE: 'p80legacy_maintenance_v1',
  MODS: 'p80legacy_mods_v1',
  DAMAGES: 'p80legacy_damages_v1',
  STORIES: 'p80legacy_stories_v1',
  NOTIFICATIONS: 'p80legacy_notifications_v1',
  PROFILE: 'p80legacy_profile_v1'
};

function safeGet<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const item = localStorage.getItem(key) || localStorage.getItem(key.replace('p80legacy_', 'volvolegacy_'));
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

function safeSet<T>(key: string, val: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(val));
    window.dispatchEvent(new Event('p80legacy_storage_updated'));
  } catch (e) {
    console.error('LocalStorage write error:', e);
  }
}

// calculateHistorieScore is imported and re-exported from @/utils/score

export const VolvoStore = {
  getCars(): VolvoCar[] {
    const stored = safeGet<VolvoCar[]>(STORAGE_KEYS.CARS, getCompleteSurvivalRegister());
    const register = getCompleteSurvivalRegister();
    const map = new Map<string, VolvoCar>();
    for (const car of register) {
      map.set(car.cleanKenteken, car);
    }
    for (const car of stored) {
      map.set(car.cleanKenteken, car);
    }
    return Array.from(map.values());
  },

  getCar(kenteken: string): VolvoCar | null {
    const clean = cleanKenteken(kenteken);
    const cars = this.getCars();
    return cars.find((c) => c.cleanKenteken === clean) || null;
  },

  saveCar(car: VolvoCar): void {
    const cars = this.getCars();
    const existingIdx = cars.findIndex((c) => c.cleanKenteken === car.cleanKenteken);
    let updated: VolvoCar[];
    if (existingIdx >= 0) {
      updated = [...cars];
      updated[existingIdx] = car;
    } else {
      updated = [car, ...cars];
    }
    safeSet(STORAGE_KEYS.CARS, updated);
    syncCarToSupabase(car).catch(() => {});
  },

  getTimeline(kenteken: string): TimelineEvent[] {
    const clean = cleanKenteken(kenteken);
    const all = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    return all
      .filter((e) => cleanKenteken(e.carKenteken) === clean)
      .sort((a, b) => b.jaar - a.jaar);
  },

  getPhotos(kenteken: string): FotoItem[] {
    const clean = cleanKenteken(kenteken);
    const all = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
    return all.filter((p) => cleanKenteken(p.carKenteken) === clean);
  },

  getAllPhotosMap(): Record<string, { count: number; coverUrl: string }> {
    const all = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
    const map: Record<string, { count: number; coverUrl: string }> = {};
    for (const p of all) {
      const clean = cleanKenteken(p.carKenteken);
      if (!clean) continue;
      if (!map[clean]) {
        map[clean] = { count: 1, coverUrl: p.url };
      } else {
        map[clean].count += 1;
      }
    }
    return map;
  },

  getOwners(kenteken: string): EigenaarRecord[] {
    const clean = cleanKenteken(kenteken);
    const all = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);
    return all.filter((o) => cleanKenteken(o.carKenteken) === clean);
  },

  getMaintenance(kenteken: string): OnderhoudRecord[] {
    const clean = cleanKenteken(kenteken);
    const all = safeGet<OnderhoudRecord[]>(STORAGE_KEYS.MAINTENANCE, INITIAL_MAINTENANCE);
    return all.filter((m) => cleanKenteken(m.carKenteken) === clean);
  },

  getMods(kenteken: string): ModificatieRecord[] {
    const clean = cleanKenteken(kenteken);
    const all = safeGet<ModificatieRecord[]>(STORAGE_KEYS.MODS, INITIAL_MODS);
    return all.filter((m) => cleanKenteken(m.carKenteken) === clean);
  },

  getDamages(kenteken: string): SchadeRecord[] {
    const clean = cleanKenteken(kenteken);
    const all = safeGet<SchadeRecord[]>(STORAGE_KEYS.DAMAGES, INITIAL_DAMAGES);
    return all.filter((d) => cleanKenteken(d.carKenteken) === clean);
  },

  getStories(kenteken: string): VerhaalRecord[] {
    const clean = cleanKenteken(kenteken);
    const all = safeGet<VerhaalRecord[]>(STORAGE_KEYS.STORIES, INITIAL_STORIES);
    return all.filter((s) => cleanKenteken(s.carKenteken) === clean);
  },

  getNotifications(): Melding[] {
    return safeGet<Melding[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
  },

  getUserProfile(): GebruikerProfiel {
    return safeGet<GebruikerProfiel>(STORAGE_KEYS.PROFILE, INITIAL_USER_PROFILE);
  },

  updateUserProfile(profile: Partial<GebruikerProfiel>): GebruikerProfiel {
    const current = this.getUserProfile();
    const updated = { ...current, ...profile };
    safeSet(STORAGE_KEYS.PROFILE, updated);
    return updated;
  },

  setUserRole(rol: UserRole): void {
    this.updateUserProfile({ rol });
  },

  isFollowing(kenteken: string): boolean {
    const clean = cleanKenteken(kenteken);
    const profile = this.getUserProfile();
    return profile.gevolgdeKentekens.some((k) => cleanKenteken(k) === clean);
  },

  toggleFollow(kenteken: string): boolean {
    const clean = cleanKenteken(kenteken);
    const profile = this.getUserProfile();
    const isFollowed = profile.gevolgdeKentekens.some((k) => cleanKenteken(k) === clean);

    const updated = isFollowed
      ? profile.gevolgdeKentekens.filter((k) => cleanKenteken(k) !== clean)
      : [...profile.gevolgdeKentekens, formatKenteken(clean)];

    this.updateUserProfile({ gevolgdeKentekens: updated });

    // Update auto volgersaantal
    const car = this.getCar(clean);
    if (car) {
      car.volgersAantal += isFollowed ? -1 : 1;
      this.saveCar(car);
    }

    return !isFollowed;
  },

  markNotificationRead(id: string): void {
    const notifs = this.getNotifications();
    const updated = notifs.map((n) => (n.id === id ? { ...n, gelezen: true } : n));
    safeSet(STORAGE_KEYS.NOTIFICATIONS, updated);
  },

  markAllNotificationsRead(): void {
    const notifs = this.getNotifications();
    const updated = notifs.map((n) => ({ ...n, gelezen: true }));
    safeSet(STORAGE_KEYS.NOTIFICATIONS, updated);
  },

  /**
   * Bijdrage toevoegen: Foto
   */
  addPhotoContribution(data: {
    kenteken: string;
    datum: string;
    jaar: number;
    titel: string;
    omschrijving: string;
    url: string;
    auteur: string;
  }): void {
    const photos = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
    const newPhoto: FotoItem = {
      id: `photo-${Date.now()}`,
      carKenteken: data.kenteken,
      jaar: data.jaar,
      datum: data.datum,
      titel: data.titel,
      omschrijving: data.omschrijving,
      url: data.url,
      toegevoegdDoor: data.auteur,
      tijdperk: `${data.jaar} - Gebruikersfoto`
    };
    safeSet(STORAGE_KEYS.PHOTOS, [newPhoto, ...photos]);
    syncPhotoToSupabase(newPhoto).catch(() => {});

    // Timeline event
    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    const newEvent: TimelineEvent = {
      id: `tl-${Date.now()}`,
      carKenteken: data.kenteken,
      jaar: data.jaar,
      datum: data.datum,
      type: 'foto',
      titel: `Foto toegevoegd: ${data.titel}`,
      omschrijving: data.omschrijving,
      auteur: data.auteur,
      auteurRol: 'Lid',
      badge: 'Nieuwe Foto'
    };
    safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);

    this.recalculateCarStats(data.kenteken, { foto: 1 });
    this.addNotification({
      kenteken: data.kenteken,
      titel: 'Nieuwe foto toegevoegd',
      bericht: `${data.auteur} heeft een nieuwe foto geplaatst: "${data.titel}".`,
      type: 'foto'
    });
  },

  /**
   * Bijdrage toevoegen: Onderhoud
   */
  addMaintenanceContribution(data: {
    kenteken: string;
    datum: string;
    jaar: number;
    kilometerstand: number;
    onderdeel: OnderhoudRecord['onderdeel'];
    omschrijving: string;
    heeftFactuur: boolean;
    factuurReferentie?: string;
    auteur: string;
  }): void {
    const maint = safeGet<OnderhoudRecord[]>(STORAGE_KEYS.MAINTENANCE, INITIAL_MAINTENANCE);
    const record: OnderhoudRecord = {
      id: `maint-${Date.now()}`,
      carKenteken: data.kenteken,
      datum: data.datum,
      kilometerstand: data.kilometerstand,
      onderdeel: data.onderdeel,
      omschrijving: data.omschrijving,
      heeftFactuur: data.heeftFactuur,
      factuurReferentie: data.factuurReferentie,
      toegevoegdDoor: data.auteur
    };
    safeSet(STORAGE_KEYS.MAINTENANCE, [record, ...maint]);
    syncMaintenanceToSupabase(record).catch(() => {});

    // Timeline event
    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    const newEvent: TimelineEvent = {
      id: `tl-${Date.now()}`,
      carKenteken: data.kenteken,
      jaar: data.jaar,
      datum: data.datum,
      type: 'onderhoud',
      titel: `Onderhoud: ${data.onderdeel}`,
      omschrijving: `${data.omschrijving} (km-stand: ${data.kilometerstand.toLocaleString('nl-NL')} km)`,
      auteur: data.auteur,
      auteurRol: 'Geverifieerde eigenaar',
      badge: data.onderdeel,
      kilometerstand: data.kilometerstand
    };
    safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);

    this.recalculateCarStats(data.kenteken, { onderhoud: 1, doc: data.heeftFactuur ? 1 : 0 });
    this.addNotification({
      kenteken: data.kenteken,
      titel: 'Nieuw onderhoud geregistreerd',
      bericht: `${data.auteur} heeft onderhoud geregistreerd aan ${data.onderdeel}.`,
      type: 'onderhoud'
    });
  },

  /**
   * Bijdrage toevoegen: Modificatie
   */
  addModContribution(data: {
    kenteken: string;
    datum: string;
    jaar: number;
    categorie: ModificatieRecord['categorie'];
    titel: string;
    omschrijving: string;
    auteur: string;
  }): void {
    const mods = safeGet<ModificatieRecord[]>(STORAGE_KEYS.MODS, INITIAL_MODS);
    const record: ModificatieRecord = {
      id: `mod-${Date.now()}`,
      carKenteken: data.kenteken,
      datum: data.datum,
      categorie: data.categorie,
      titel: data.titel,
      omschrijving: data.omschrijving,
      toegevoegdDoor: data.auteur
    };
    safeSet(STORAGE_KEYS.MODS, [record, ...mods]);
    syncModToSupabase(record).catch(() => {});

    // Timeline event
    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    const newEvent: TimelineEvent = {
      id: `tl-${Date.now()}`,
      carKenteken: data.kenteken,
      jaar: data.jaar,
      datum: data.datum,
      type: 'modificatie',
      titel: `Modificatie: ${data.titel}`,
      omschrijving: data.omschrijving,
      auteur: data.auteur,
      badge: data.categorie
    };
    safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);

    this.recalculateCarStats(data.kenteken, { mod: 1 });
    this.addNotification({
      kenteken: data.kenteken,
      titel: 'Modificatie toegevoegd',
      bericht: `${data.auteur} heeft een modificatie (${data.categorie}) toegevoegd.`,
      type: 'bijdrage'
    });
  },

  /**
   * Bijdrage toevoegen: Schade
   */
  addDamageContribution(data: {
    kenteken: string;
    datum: string;
    jaar: number;
    omschrijving: string;
    herstelstatus: SchadeRecord['herstelstatus'];
    auteur: string;
  }): void {
    const damages = safeGet<SchadeRecord[]>(STORAGE_KEYS.DAMAGES, INITIAL_DAMAGES);
    const record: SchadeRecord = {
      id: `dmg-${Date.now()}`,
      carKenteken: data.kenteken,
      datum: data.datum,
      omschrijving: data.omschrijving,
      herstelstatus: data.herstelstatus,
      toegevoegdDoor: data.auteur
    };
    safeSet(STORAGE_KEYS.DAMAGES, [record, ...damages]);
    syncDamageToSupabase(record).catch(() => {});

    // Timeline event
    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    const newEvent: TimelineEvent = {
      id: `tl-${Date.now()}`,
      carKenteken: data.kenteken,
      jaar: data.jaar,
      datum: data.datum,
      type: 'schade',
      titel: `Schaderegistratie (${data.herstelstatus})`,
      omschrijving: data.omschrijving,
      auteur: data.auteur,
      badge: 'Schade'
    };
    safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);

    this.recalculateCarStats(data.kenteken, {});
  },

  /**
   * Bijdrage toevoegen: Verhaal
   */
  addStoryContribution(data: {
    kenteken: string;
    datum: string;
    jaar: number;
    titel: string;
    tekst: string;
    periode?: string;
    auteur: string;
  }): void {
    const stories = safeGet<VerhaalRecord[]>(STORAGE_KEYS.STORIES, INITIAL_STORIES);
    const record: VerhaalRecord = {
      id: `story-${Date.now()}`,
      carKenteken: data.kenteken,
      datum: data.datum,
      titel: data.titel,
      tekst: data.tekst,
      periode: data.periode,
      auteur: data.auteur
    };
    safeSet(STORAGE_KEYS.STORIES, [record, ...stories]);
    syncStoryToSupabase(record).catch(() => {});

    // Timeline event
    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    const newEvent: TimelineEvent = {
      id: `tl-${Date.now()}`,
      carKenteken: data.kenteken,
      jaar: data.jaar,
      datum: data.datum,
      type: 'verhaal',
      titel: `Verhaal: ${data.titel}`,
      omschrijving: data.tekst.slice(0, 160) + '...',
      auteur: data.auteur,
      badge: 'Herinnering'
    };
    safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);

    this.recalculateCarStats(data.kenteken, { verhaal: 1 });
    this.addNotification({
      kenteken: data.kenteken,
      titel: 'Nieuw verhaal gedeeld',
      bericht: `${data.auteur} heeft een persoonlijk verhaal geplaatst: "${data.titel}".`,
      type: 'bijdrage'
    });
  },

  /**
   * Volvo Claimen (Eigenaarsclaim)
   */
  claimVolvo(data: {
    kenteken: string;
    naam: string;
    periode: string;
    isHuidig: boolean;
    verificatieNiveau: VerificationLevel;
    bewijsOmschrijving?: string;
  }): void {
    const owners = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);

    const labels: Record<VerificationLevel, EigenaarRecord['verificatieLabel']> = {
      1: 'Niet bevestigd',
      2: 'Community bevestigd',
      3: 'Geverifieerd'
    };

    const newOwner: EigenaarRecord = {
      id: `owner-${Date.now()}`,
      carKenteken: data.kenteken,
      naam: data.naam,
      periode: data.periode,
      isHuidig: data.isHuidig,
      verificatieNiveau: data.verificatieNiveau,
      verificatieLabel: labels[data.verificatieNiveau],
      bijdragenAantal: 1,
      opmerking: data.bewijsOmschrijving || (data.isHuidig ? 'Huidige eigenaar geclaimd' : 'Oud-eigenaar geclaimd')
    };

    safeSet(STORAGE_KEYS.OWNERS, [newOwner, ...owners]);
    syncOwnerToSupabase(newOwner).catch(() => {});

    // Timeline event toevoegen
    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    const eventYear = parseInt(data.periode.slice(0, 4), 10) || new Date().getFullYear();
    const newEvent: TimelineEvent = {
      id: `tl-${Date.now()}`,
      carKenteken: data.kenteken,
      jaar: eventYear,
      datum: `${data.periode}`,
      type: 'eigenaar',
      titel: `Eigenaar: ${data.naam} (${data.isHuidig ? 'Huidige eigenaar' : 'Oud-eigenaar'})`,
      omschrijving: `Periode: ${data.periode}. Verificatiestatus: ${labels[data.verificatieNiveau]}.`,
      auteur: data.naam,
      badge: 'Eigendom'
    };
    safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);

    this.recalculateCarStats(data.kenteken, { eigenaar: 1 });
    this.addNotification({
      kenteken: data.kenteken,
      titel: 'Nieuwe eigendomsclaim ingediend',
      bericht: `${data.naam} heeft eigenaarschap geclaimd voor de periode ${data.periode}.`,
      type: 'claim'
    });
  },

  recalculateCarStats(
    kenteken: string,
    inc: { foto?: number; onderhoud?: number; mod?: number; verhaal?: number; doc?: number; eigenaar?: number }
  ): void {
    const car = this.getCar(kenteken);
    if (!car) return;

    car.statistieken.aantalFotos += inc.foto || 0;
    car.statistieken.aantalOnderhoud += inc.onderhoud || 0;
    car.statistieken.aantalModificaties += inc.mod || 0;
    car.statistieken.aantalVerhalen += inc.verhaal || 0;
    car.statistieken.aantalDocumenten += inc.doc || 0;
    car.statistieken.bekendeEigenaren += inc.eigenaar || 0;

    car.historieScore = calculateHistorieScore(car.statistieken, car.apkIsGeldig);
    car.laatstBijgewerkt = 'Zojuist';

    this.saveCar(car);
  },

  syncCarStatsFromRecords(kenteken: string): void {
    const clean = cleanKenteken(kenteken);
    const car = this.getCar(clean);
    if (!car) return;

    const photos = this.getPhotos(clean);
    const owners = this.getOwners(clean);
    const maint = this.getMaintenance(clean);
    const mods = this.getMods(clean);
    const stories = this.getStories(clean);

    car.statistieken = {
      bekendeEigenaren: Math.max(1, owners.length),
      aantalFotos: photos.length,
      aantalOnderhoud: maint.length,
      aantalModificaties: mods.length,
      aantalVerhalen: stories.length,
      aantalDocumenten: 1 + maint.filter((m) => m.heeftFactuur).length,
    };

    car.historieScore = calculateHistorieScore(car.statistieken, car.apkIsGeldig);
    car.laatstBijgewerkt = 'Zojuist';
    this.saveCar(car);
  },

  // ============================================================================
  // ADMIN BEHEERFUNCTIES
  // ============================================================================

  getAllOwners(): EigenaarRecord[] {
    return safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);
  },

  getAllPhotos(): FotoItem[] {
    return safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
  },

  getAllMaintenance(): OnderhoudRecord[] {
    return safeGet<OnderhoudRecord[]>(STORAGE_KEYS.MAINTENANCE, INITIAL_MAINTENANCE);
  },

  getAllMods(): ModificatieRecord[] {
    return safeGet<ModificatieRecord[]>(STORAGE_KEYS.MODS, INITIAL_MODS);
  },

  getAllDamages(): SchadeRecord[] {
    return safeGet<SchadeRecord[]>(STORAGE_KEYS.DAMAGES, INITIAL_DAMAGES);
  },

  getAllStories(): VerhaalRecord[] {
    return safeGet<VerhaalRecord[]>(STORAGE_KEYS.STORIES, INITIAL_STORIES);
  },

  getAllTimeline(): TimelineEvent[] {
    return safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
  },

  updateOwnerVerification(
    ownerId: string,
    niveau: VerificationLevel,
    opmerking?: string
  ): void {
    const labels: Record<VerificationLevel, EigenaarRecord['verificatieLabel']> = {
      1: 'Niet bevestigd',
      2: 'Community bevestigd',
      3: 'Geverifieerd',
    };
    const all = this.getAllOwners();
    const target = all.find((o) => o.id === ownerId);
    if (!target) return;

    const updatedRecord: EigenaarRecord = {
      ...target,
      verificatieNiveau: niveau,
      verificatieLabel: labels[niveau],
      opmerking: opmerking !== undefined ? opmerking : target.opmerking,
    };

    const next = all.map((o) => (o.id === ownerId ? updatedRecord : o));
    safeSet(STORAGE_KEYS.OWNERS, next);
    syncOwnerToSupabase(updatedRecord).catch(() => {});

    if (niveau === 3 && target.verificatieNiveau !== 3) {
      this.addNotification({
        kenteken: target.carKenteken,
        titel: 'Eigendomsclaim geverifieerd',
        bericht: `Eigendomsclaim van ${target.naam} (${target.periode}) is beoordeeld op Niveau 3: Geverifieerd.`,
        type: 'claim',
      });
    }
  },

  deleteOwner(ownerId: string): void {
    const all = this.getAllOwners();
    const target = all.find((o) => o.id === ownerId);
    if (!target) return;

    safeSet(
      STORAGE_KEYS.OWNERS,
      all.filter((o) => o.id !== ownerId)
    );
    deleteRecordFromSupabase('owners', 'id', ownerId).catch(() => {});
    this.syncCarStatsFromRecords(target.carKenteken);
  },

  updatePhoto(
    photoId: string,
    patch: Partial<Pick<FotoItem, 'titel' | 'omschrijving' | 'jaar'>>
  ): void {
    const all = this.getAllPhotos();
    const next = all.map((p) =>
      p.id === photoId
        ? {
            ...p,
            ...patch,
            tijdperk: patch.jaar ? `${patch.jaar} - Archiefbeeld` : p.tijdperk,
          }
        : p
    );
    safeSet(STORAGE_KEYS.PHOTOS, next);
  },

  deletePhoto(photoId: string): void {
    const all = this.getAllPhotos();
    const target = all.find((p) => p.id === photoId);
    if (!target) return;

    safeSet(
      STORAGE_KEYS.PHOTOS,
      all.filter((p) => p.id !== photoId)
    );
    deleteRecordFromSupabase('photos', 'id', photoId).catch(() => {});
    this.syncCarStatsFromRecords(target.carKenteken);
  },

  updateStory(
    storyId: string,
    patch: Partial<Pick<VerhaalRecord, 'titel' | 'tekst' | 'periode'>>
  ): void {
    const all = this.getAllStories();
    const next = all.map((s) => (s.id === storyId ? { ...s, ...patch } : s));
    safeSet(STORAGE_KEYS.STORIES, next);
  },

  deleteStory(storyId: string): void {
    const all = this.getAllStories();
    const target = all.find((s) => s.id === storyId);
    if (!target) return;

    safeSet(
      STORAGE_KEYS.STORIES,
      all.filter((s) => s.id !== storyId)
    );
    deleteRecordFromSupabase('stories', 'id', storyId).catch(() => {});
    this.syncCarStatsFromRecords(target.carKenteken);
  },

  deleteMaintenance(maintId: string): void {
    const all = this.getAllMaintenance();
    const target = all.find((m) => m.id === maintId);
    if (!target) return;

    safeSet(
      STORAGE_KEYS.MAINTENANCE,
      all.filter((m) => m.id !== maintId)
    );
    deleteRecordFromSupabase('maintenance', 'id', maintId).catch(() => {});
    this.syncCarStatsFromRecords(target.carKenteken);
  },

  deleteMod(modId: string): void {
    const all = this.getAllMods();
    const target = all.find((m) => m.id === modId);
    if (!target) return;

    safeSet(
      STORAGE_KEYS.MODS,
      all.filter((m) => m.id !== modId)
    );
    deleteRecordFromSupabase('modifications', 'id', modId).catch(() => {});
    this.syncCarStatsFromRecords(target.carKenteken);
  },

  deleteDamage(damageId: string): void {
    const all = this.getAllDamages();
    const target = all.find((d) => d.id === damageId);
    if (!target) return;

    safeSet(
      STORAGE_KEYS.DAMAGES,
      all.filter((d) => d.id !== damageId)
    );
    deleteRecordFromSupabase('damages', 'id', damageId).catch(() => {});
    this.syncCarStatsFromRecords(target.carKenteken);
  },

  deleteTimelineEvent(eventId: string): void {
    const all = this.getAllTimeline();
    safeSet(
      STORAGE_KEYS.TIMELINE,
      all.filter((e) => e.id !== eventId)
    );
  },

  updateCarDetails(
    kenteken: string,
    patch: Partial<
      Pick<
        VolvoCar,
        | 'uitvoering'
        | 'kleur'
        | 'p80KleurCode'
        | 'motor'
        | 'transmissie'
        | 'heroImage'
        | 'isRdwRegisterOnly'
      >
    >
  ): void {
    const car = this.getCar(kenteken);
    if (!car) return;

    const updated: VolvoCar = {
      ...car,
      ...patch,
      laatstBijgewerkt: 'Beheerdersupdate',
    };
    this.saveCar(updated);
  },

  archiveOrDeleteCar(kenteken: string): void {
    const clean = cleanKenteken(kenteken);
    const registerPlates = new Set(
      getCompleteSurvivalRegister().map((c) => c.cleanKenteken)
    );
    const allCars = this.getCars();

    let updatedCars: VolvoCar[];
    if (registerPlates.has(clean)) {
      updatedCars = allCars.map((c) =>
        c.cleanKenteken === clean ? { ...c, isRdwRegisterOnly: true } : c
      );
    } else {
      updatedCars = allCars.filter((c) => c.cleanKenteken !== clean);
      deleteRecordFromSupabase('cars', 'clean_kenteken', clean).catch(() => {});
    }
    safeSet(STORAGE_KEYS.CARS, updatedCars);
  },

  exportFullArchive(): ArchiveBackupPayload {
    return {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      cars: this.getCars(),
      timeline: this.getAllTimeline(),
      photos: this.getAllPhotos(),
      owners: this.getAllOwners(),
      maintenance: this.getAllMaintenance(),
      mods: this.getAllMods(),
      damages: this.getAllDamages(),
      stories: this.getAllStories(),
    };
  },

  importFullArchive(payload: Partial<ArchiveBackupPayload>): { ok: boolean; error?: string } {
    if (!payload || !Array.isArray(payload.cars)) {
      return { ok: false, error: 'Ongeldig back-upbestand: lijst met voertuigen ontbreekt.' };
    }

    safeSet(STORAGE_KEYS.CARS, payload.cars);
    if (Array.isArray(payload.timeline)) safeSet(STORAGE_KEYS.TIMELINE, payload.timeline);
    if (Array.isArray(payload.photos)) safeSet(STORAGE_KEYS.PHOTOS, payload.photos);
    if (Array.isArray(payload.owners)) safeSet(STORAGE_KEYS.OWNERS, payload.owners);
    if (Array.isArray(payload.maintenance)) safeSet(STORAGE_KEYS.MAINTENANCE, payload.maintenance);
    if (Array.isArray(payload.mods)) safeSet(STORAGE_KEYS.MODS, payload.mods);
    if (Array.isArray(payload.damages)) safeSet(STORAGE_KEYS.DAMAGES, payload.damages);
    if (Array.isArray(payload.stories)) safeSet(STORAGE_KEYS.STORIES, payload.stories);

    return { ok: true };
  },

  resetArchiveToDefaults(): void {
    if (typeof window === 'undefined') return;
    Object.values(STORAGE_KEYS).forEach((key) => {
      localStorage.removeItem(key);
    });
    window.dispatchEvent(new Event('p80legacy_storage_updated'));
  },

  addNotification(data: {
    kenteken: string;
    titel: string;
    bericht: string;
    type: Melding['type'];
  }): void {
    const notifs = this.getNotifications();
    const car = this.getCar(data.kenteken);
    const newNotif: Melding = {
      id: `notif-${Date.now()}`,
      kenteken: data.kenteken,
      autoModel: car ? `Volvo ${car.model} ${car.uitvoering}` : 'Volvo Classic',
      titel: data.titel,
      bericht: data.bericht,
      tijd: 'Zojuist',
      type: data.type,
      gelezen: false
    };
    safeSet(STORAGE_KEYS.NOTIFICATIONS, [newNotif, ...notifs]);
  }
};
