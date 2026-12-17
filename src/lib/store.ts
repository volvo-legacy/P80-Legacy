'use client';

import type {
  VolvoCar,
  VolvoModel,
  VehicleSpecsDraft,
  RdwColor,
  TimelineEvent,
  FotoItem,
  EigenaarRecord,
  OwnerSlotType,
  OnderhoudRecord,
  ModificatieRecord,
  SchadeRecord,
  VerhaalRecord,
  SloopMelding,
  SloopReden,
  ProjectMelding,
  ProjectFase,
  Melding,
  GebruikerProfiel,
  UserRole,
  VerificationLevel
} from '../types/volvo.ts';
import {
  INITIAL_CARS,
  INITIAL_TIMELINE_EVENTS,
  INITIAL_PHOTOS,
  INITIAL_OWNERS,
  INITIAL_MAINTENANCE,
  INITIAL_MODS,
  INITIAL_DAMAGES,
  INITIAL_STORIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_USER_PROFILE
} from '../data/mockVolvoData.ts';
import { getCompleteSurvivalRegister } from '../data/rdwSurvivalRegister.ts';
import { RDW_KLEUREN, getP80ColorByCode } from '../data/p80Colors.ts';
import { cleanKenteken, formatKenteken } from '../utils/kenteken.ts';
import { calculateHistorieScore } from '../utils/score.ts';
import type {
  ActiveUserSession,
  StoredAccount,
} from '../utils/userAuth.ts';
import {
  authenticateFromAccountList,
  normalizeEmail,
  registerInAccountList,
} from '../utils/userAuth.ts';
import {
  isSupabaseConfigured,
  signUpWithSupabase,
  signInWithSupabase,
  signOutFromSupabase,
  syncCarToSupabase,
  syncPhotoToSupabase,
  syncMaintenanceToSupabase,
  syncModToSupabase,
  syncDamageToSupabase,
  syncStoryToSupabase,
  syncOwnerToSupabase,
  syncScrappedToSupabase,
  deleteRecordFromSupabase
} from './supabase.ts';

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
  scrapped?: SloopMelding[];
  projects?: ProjectMelding[];
}

export { calculateHistorieScore };

const CLEAN_STORAGE_EPOCH_KEY = 'p80legacy_clean_epoch';
const CLEAN_STORAGE_EPOCH_VALUE = '20261217_clean_v2';

const STORAGE_KEYS = {
  CARS: 'p80legacy_cars_v15',
  TIMELINE: 'p80legacy_timeline_v5',
  PHOTOS: 'p80legacy_photos_v5',
  OWNERS: 'p80legacy_owners_v5',
  MAINTENANCE: 'p80legacy_maintenance_v5',
  MODS: 'p80legacy_mods_v5',
  DAMAGES: 'p80legacy_damages_v5',
  STORIES: 'p80legacy_stories_v5',
  SCRAPPED: 'p80legacy_scrapped_v3',
  PROJECTS: 'p80legacy_projects_v1',
  NOTIFICATIONS: 'p80legacy_notifications_v5',
  PROFILE: 'p80legacy_profile_v5',
  ACCOUNTS: 'p80legacy_accounts_v2',
  SESSION: 'p80legacy_session_v2'
};

let epochChecked = false;

function ensureCleanStorageEpoch(): void {
  if (epochChecked || typeof window === 'undefined') return;
  epochChecked = true;
  try {
    if (localStorage.getItem(CLEAN_STORAGE_EPOCH_KEY) !== CLEAN_STORAGE_EPOCH_VALUE) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('p80legacy_') && k !== CLEAN_STORAGE_EPOCH_KEY) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        localStorage.removeItem(k);
      }
      localStorage.setItem(CLEAN_STORAGE_EPOCH_KEY, CLEAN_STORAGE_EPOCH_VALUE);
    }
  } catch {
    // negeer storage-restricties in private mode
  }
}

const inMemoryNodeStore = new Map<string, string>();

function safeGet<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') {
    const mem = inMemoryNodeStore.get(key);
    return mem !== undefined ? JSON.parse(mem) : fallback;
  }
  ensureCleanStorageEpoch();
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

function safeSet<T>(key: string, val: T): void {
  if (typeof window === 'undefined') {
    inMemoryNodeStore.set(key, JSON.stringify(val));
    return;
  }
  ensureCleanStorageEpoch();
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
    return safeGet<VolvoCar[]>(STORAGE_KEYS.CARS, INITIAL_CARS);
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

  getCurrentUser(): GebruikerProfiel | null {
    const session = safeGet<ActiveUserSession | null>(STORAGE_KEYS.SESSION, null);
    if (!session) return null;

    const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
    const found =
      accounts.find((a) => a.id === session.accountId) ||
      accounts.find((a) => a.email === session.email);
    return found ? found.profile : null;
  },

  getUserProfile(): GebruikerProfiel {
    return this.getCurrentUser() || { ...INITIAL_USER_PROFILE, naam: '' };
  },

  updateUserProfile(profile: Partial<GebruikerProfiel>): GebruikerProfiel | null {
    const session = safeGet<ActiveUserSession | null>(STORAGE_KEYS.SESSION, null);
    if (!session) return null;

    const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
    let updatedProfile: GebruikerProfiel | null = null;

    const nextAccounts = accounts.map((acc) => {
      if (acc.id === session.accountId || acc.email === session.email) {
        updatedProfile = { ...acc.profile, ...profile };
        return { ...acc, profile: updatedProfile };
      }
      return acc;
    });

    if (updatedProfile) {
      safeSet(STORAGE_KEYS.ACCOUNTS, nextAccounts);
    }
    return updatedProfile;
  },

  async registerUser(input: {
    naam: string;
    email: string;
    password: string;
  }): Promise<{ ok: boolean; error?: string; user?: GebruikerProfiel }> {
    const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
    const localRes = await registerInAccountList(accounts, input);
    if (!localRes.ok) {
      return { ok: false, error: localRes.error };
    }

    if (isSupabaseConfigured) {
      const { error } = await signUpWithSupabase(
        localRes.account.email,
        input.password,
        localRes.account.profile.naam
      );
      if (error) {
        return { ok: false, error };
      }
    }

    safeSet(STORAGE_KEYS.ACCOUNTS, localRes.nextAccounts);
    safeSet<ActiveUserSession>(STORAGE_KEYS.SESSION, {
      accountId: localRes.account.id,
      email: localRes.account.email,
    });

    return { ok: true, user: localRes.account.profile };
  },

  async loginUser(input: {
    email: string;
    password: string;
  }): Promise<{ ok: boolean; error?: string; user?: GebruikerProfiel }> {
    const email = normalizeEmail(input.email);

    if (isSupabaseConfigured) {
      const sbRes = await signInWithSupabase(email, input.password);
      if (!sbRes.ok) {
        return { ok: false, error: sbRes.error || 'Onjuist e-mailadres of wachtwoord.' };
      }

      const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
      let account = accounts.find((a) => a.email === email);
      if (!account) {
        const created = await registerInAccountList(accounts, {
          naam: sbRes.naam || email.split('@')[0],
          email,
          password: input.password,
        });
        if (created.ok) {
          account = created.account;
          safeSet(STORAGE_KEYS.ACCOUNTS, created.nextAccounts);
        }
      }

      if (account) {
        safeSet<ActiveUserSession>(STORAGE_KEYS.SESSION, {
          accountId: account.id,
          email: account.email,
        });
        return { ok: true, user: account.profile };
      }
    }

    const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
    const authRes = await authenticateFromAccountList(accounts, input);
    if (!authRes.ok) {
      return { ok: false, error: authRes.error };
    }

    safeSet<ActiveUserSession>(STORAGE_KEYS.SESSION, {
      accountId: authRes.account.id,
      email: authRes.account.email,
    });

    return { ok: true, user: authRes.account.profile };
  },

  async logoutUser(): Promise<void> {
    if (isSupabaseConfigured) {
      await signOutFromSupabase();
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      window.dispatchEvent(new Event('p80legacy_storage_updated'));
    }
  },

  setUserRole(rol: UserRole): void {
    this.updateUserProfile({ rol });
  },

  isFollowing(kenteken: string): boolean {
    const current = this.getCurrentUser();
    if (!current) return false;
    const clean = cleanKenteken(kenteken);
    return current.gevolgdeKentekens.some((k) => cleanKenteken(k) === clean);
  },

  getUserClaimedCars(): {
    claim: EigenaarRecord;
    car: VolvoCar | null;
    cleanKenteken: string;
  }[] {
    const current = this.getCurrentUser();
    if (!current) return [];

    const allOwners = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);
    const allCars = this.getCars();
    const normName = current.naam.trim().toLowerCase();

    const myClaims = allOwners.filter((o) => {
      if (o.userId && o.userId === current.id) return true;
      if (o.userEmail && current.email && o.userEmail === current.email) return true;
      if (!o.userId && !o.userEmail && normName && o.naam.trim().toLowerCase() === normName) {
        return true;
      }
      return false;
    });

    return myClaims.map((claim) => {
      const clean = cleanKenteken(claim.carKenteken);
      const car = allCars.find((c) => c.cleanKenteken === clean) || null;
      return { claim, car, cleanKenteken: clean };
    });
  },

  getUserPhotos(): {
    photo: FotoItem;
    car: VolvoCar | null;
    cleanKenteken: string;
  }[] {
    const current = this.getCurrentUser();
    if (!current) return [];

    const allPhotos = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
    const allCars = this.getCars();
    const normName = current.naam.trim().toLowerCase();

    const myPhotos = allPhotos.filter((p) => {
      if (p.userId && p.userId === current.id) return true;
      if (p.userEmail && current.email && p.userEmail === current.email) return true;
      if (
        !p.userId &&
        !p.userEmail &&
        normName &&
        p.toegevoegdDoor.trim().toLowerCase() === normName
      ) {
        return true;
      }
      return false;
    });

    return myPhotos.map((photo) => {
      const clean = cleanKenteken(photo.carKenteken);
      const car = allCars.find((c) => c.cleanKenteken === clean) || null;
      return { photo, car, cleanKenteken: clean };
    });
  },

  getUserStories(): {
    story: VerhaalRecord;
    car: VolvoCar | null;
    cleanKenteken: string;
  }[] {
    const current = this.getCurrentUser();
    if (!current) return [];

    const allStories = safeGet<VerhaalRecord[]>(STORAGE_KEYS.STORIES, INITIAL_STORIES);
    const allCars = this.getCars();
    const normName = current.naam.trim().toLowerCase();

    const myStories = allStories.filter((s) => {
      if (s.userId && s.userId === current.id) return true;
      if (s.userEmail && current.email && s.userEmail === current.email) return true;
      if (!s.userId && !s.userEmail && normName && s.auteur.trim().toLowerCase() === normName) {
        return true;
      }
      return false;
    });

    return myStories.map((story) => {
      const clean = cleanKenteken(story.carKenteken);
      const car = allCars.find((c) => c.cleanKenteken === clean) || null;
      return { story, car, cleanKenteken: clean };
    });
  },

  getUserMaintenance(): {
    record: OnderhoudRecord;
    car: VolvoCar | null;
    cleanKenteken: string;
  }[] {
    const current = this.getCurrentUser();
    if (!current) return [];

    const allMaint = safeGet<OnderhoudRecord[]>(STORAGE_KEYS.MAINTENANCE, INITIAL_MAINTENANCE);
    const allCars = this.getCars();
    const normName = current.naam.trim().toLowerCase();

    const myMaint = allMaint.filter((m) => {
      if (m.userId && m.userId === current.id) return true;
      if (m.userEmail && current.email && m.userEmail === current.email) return true;
      if (
        !m.userId &&
        !m.userEmail &&
        normName &&
        m.toegevoegdDoor.trim().toLowerCase() === normName
      ) {
        return true;
      }
      return false;
    });

    return myMaint.map((record) => {
      const clean = cleanKenteken(record.carKenteken);
      const car = allCars.find((c) => c.cleanKenteken === clean) || null;
      return { record, car, cleanKenteken: clean };
    });
  },

  toggleFollow(kenteken: string): boolean {
    const profile = this.getCurrentUser();
    if (!profile) return false;
    const clean = cleanKenteken(kenteken);
    const isFollowed = profile.gevolgdeKentekens.some((k) => cleanKenteken(k) === clean);

    const updated = isFollowed
      ? profile.gevolgdeKentekens.filter((k) => cleanKenteken(k) !== clean)
      : [...profile.gevolgdeKentekens, formatKenteken(clean)];

    this.updateUserProfile({ gevolgdeKentekens: updated });

    // Update auto volgersaantal
    const car = this.getCar(clean);
    if (car) {
      car.volgersAantal = Math.max(0, car.volgersAantal + (isFollowed ? -1 : 1));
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
    const currentUser = this.getCurrentUser();
    const auteur = currentUser?.naam || data.auteur;
    const photos = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
    const newPhoto: FotoItem = {
      id: `photo-${Date.now()}`,
      carKenteken: data.kenteken,
      userId: currentUser?.id,
      userEmail: currentUser?.email,
      jaar: data.jaar,
      datum: data.datum,
      titel: data.titel,
      omschrijving: data.omschrijving,
      url: data.url,
      toegevoegdDoor: auteur,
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

    const existingCar = this.getCar(data.kenteken);
    if (existingCar && (!existingCar.heroImage || existingCar.isRdwRegisterOnly)) {
      this.saveCar({
        ...existingCar,
        heroImage: existingCar.heroImage || data.url,
        isRdwRegisterOnly: false,
      });
    }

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
    const currentUser = this.getCurrentUser();
    const auteur = currentUser?.naam || data.auteur;
    const maint = safeGet<OnderhoudRecord[]>(STORAGE_KEYS.MAINTENANCE, INITIAL_MAINTENANCE);
    const record: OnderhoudRecord = {
      id: `maint-${Date.now()}`,
      carKenteken: data.kenteken,
      userId: currentUser?.id,
      userEmail: currentUser?.email,
      datum: data.datum,
      kilometerstand: data.kilometerstand,
      onderdeel: data.onderdeel,
      omschrijving: data.omschrijving,
      heeftFactuur: data.heeftFactuur,
      factuurReferentie: data.factuurReferentie,
      toegevoegdDoor: auteur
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
    const currentUser = this.getCurrentUser();
    const auteur = currentUser?.naam || data.auteur;
    const stories = safeGet<VerhaalRecord[]>(STORAGE_KEYS.STORIES, INITIAL_STORIES);
    const record: VerhaalRecord = {
      id: `story-${Date.now()}`,
      carKenteken: data.kenteken,
      userId: currentUser?.id,
      userEmail: currentUser?.email,
      datum: data.datum,
      titel: data.titel,
      tekst: data.tekst,
      periode: data.periode,
      auteur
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
   * Voertuiggegevens bevestigen of corrigeren (bijv. wanneer RDW of decoder afwijkt)
   */
  updateCarSpecs(
    kenteken: string,
    specs: VehicleSpecsDraft,
    actorName = 'Eigenaar',
    logTimeline = true
  ): { updatedCar?: VolvoCar; changes: string[] } {
    const clean = cleanKenteken(kenteken);
    const existingCar = this.getCar(clean);
    if (!existingCar) return { changes: [] };

    const changes: string[] = [];

    let nextKleur = existingCar.kleur;
    let nextKleurcode = existingCar.kleurcode;
    let nextP80Code = existingCar.p80KleurCode;
    let nextRdwKleur = existingCar.rdwKleur;

    if (specs.colorMode === 'oem' && specs.p80KleurCode) {
      const chosen = getP80ColorByCode(specs.p80KleurCode);
      if (chosen) {
        nextKleur = chosen.naam.includes(chosen.code)
          ? chosen.naam
          : `${chosen.naam} (${chosen.code})`;
        nextKleurcode = chosen.hex;
        nextP80Code = chosen.code;
        nextRdwKleur = chosen.rdwKleur;
      }
    } else if (specs.colorMode === 'custom') {
      const rk: RdwColor =
        specs.customRdwKleur && specs.customRdwKleur in RDW_KLEUREN
          ? specs.customRdwKleur
          : (existingCar.rdwKleur as RdwColor) || 'DIVERSEN';
      nextKleur = specs.customKleurNaam?.trim() || existingCar.kleur;
      nextRdwKleur = rk;
      nextKleurcode = RDW_KLEUREN[rk]?.representativeHex || existingCar.kleurcode;
      nextP80Code = undefined;
    }

    const cleanUitvoering = specs.uitvoering.trim() || existingCar.uitvoering;
    const cleanMotor = specs.motor.trim() || existingCar.motor;
    const cleanMotorcode = specs.motorcode?.trim() || undefined;
    const cleanBrandstof = specs.brandstof.trim() || existingCar.brandstof;
    const validBouwjaar =
      specs.bouwjaar >= 1990 && specs.bouwjaar <= 2006 ? specs.bouwjaar : existingCar.bouwjaar;

    if (specs.model !== existingCar.model) changes.push(`Model: ${specs.model}`);
    if (validBouwjaar !== existingCar.bouwjaar) changes.push(`Bouwjaar: ${validBouwjaar}`);
    if (cleanUitvoering !== existingCar.uitvoering) changes.push(`Uitvoering: ${cleanUitvoering}`);
    if (specs.specialeEditie !== (existingCar.specialeEditie || 'Classic')) {
      changes.push(`Editie: ${specs.specialeEditie}`);
    }
    if (cleanMotor !== existingCar.motor) changes.push(`Motor: ${cleanMotor}`);
    if (specs.transmissie !== existingCar.transmissie) {
      changes.push(`Transmissie: ${specs.transmissie}`);
    }
    if (specs.aandrijving !== existingCar.aandrijving) {
      changes.push(`Aandrijving: ${specs.aandrijving}`);
    }
    if (cleanBrandstof !== existingCar.brandstof) changes.push(`Brandstof: ${cleanBrandstof}`);
    if (nextKleur !== existingCar.kleur) changes.push(`Kleur: ${nextKleur}`);

    const nextPk =
      specs.vermogenPk && specs.vermogenPk > 0
        ? specs.vermogenPk
        : existingCar.rdwGegevens.vermogenPk;
    const nextKw =
      specs.vermogenPk && specs.vermogenPk > 0
        ? Math.round(specs.vermogenPk / 1.35962)
        : existingCar.rdwGegevens.vermogenKw;
    const nextCc =
      specs.cilinderinhoudCc && specs.cilinderinhoudCc > 0
        ? `${specs.cilinderinhoudCc} cc`
        : existingCar.rdwGegevens.cilinderinhoud;
    const nextDoors =
      specs.carrosserie === 'Coupé' || specs.carrosserie === 'Cabriolet'
        ? 2
        : specs.carrosserie === 'Sedan'
        ? 4
        : 5;

    const updatedCar: VolvoCar = {
      ...existingCar,
      model: specs.model,
      bouwjaar: validBouwjaar,
      uitvoering: cleanUitvoering,
      specialeEditie: specs.specialeEditie,
      motor: cleanMotor,
      motorcode: cleanMotorcode,
      motorType: specs.motorType,
      brandstof: cleanBrandstof,
      transmissie: specs.transmissie,
      aandrijving: specs.aandrijving,
      kleur: nextKleur,
      kleurcode: nextKleurcode,
      p80KleurCode: nextP80Code,
      rdwKleur: nextRdwKleur,
      isRdwRegisterOnly: false,
      specsGeverifieerdDoorEigenaar: true,
      laatstBijgewerkt: 'Zojuist',
      rdwGegevens: {
        ...existingCar.rdwGegevens,
        inrichting: specs.carrosserie,
        cilinderinhoud: nextCc,
        vermogenPk: nextPk,
        vermogenKw: nextKw,
        aantalDeuren: nextDoors,
      },
    };

    this.saveCar(updatedCar);

    if (logTimeline) {
      const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
      const summary =
        changes.length > 0
          ? `Aangepaste gegevens: ${changes.join(' · ')}.`
          : 'Alle voertuigspecificaties gecontroleerd en bevestigd.';
      const ev: TimelineEvent = {
        id: `tl-specs-${Date.now()}`,
        carKenteken: existingCar.kenteken,
        jaar: new Date().getFullYear(),
        datum: new Date().toLocaleDateString('nl-NL'),
        type: 'eigenaar',
        titel: 'Voertuiggegevens gecontroleerd & bevestigd',
        omschrijving: summary,
        auteur: actorName,
        badge: 'Geverifieerd',
      };
      safeSet(STORAGE_KEYS.TIMELINE, [ev, ...timeline]);
    }

    return { updatedCar, changes };
  },

  /**
   * Volvo Claimen (Eigenaarsclaim + Voertuig-check)
   */
  claimVolvo(data: {
    kenteken: string;
    naam: string;
    periode: string;
    isHuidig: boolean;
    slotType?: OwnerSlotType;
    verificatieNiveau: VerificationLevel;
    bewijsOmschrijving?: string;
    p80KleurCode?: string;
    specsDraft?: VehicleSpecsDraft;
  }): void {
    const clean = cleanKenteken(data.kenteken);
    const owners = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);

    const labels: Record<VerificationLevel, EigenaarRecord['verificatieLabel']> = {
      1: 'Niet bevestigd',
      2: 'Community bevestigd',
      3: 'Geverifieerd'
    };

    const resolvedSlotType: OwnerSlotType =
      data.slotType || (data.isHuidig ? 'huidig' : 'tussenliggend');

    const currentUser = this.getCurrentUser();

    const newOwner: EigenaarRecord = {
      id: `owner-${Date.now()}`,
      carKenteken: data.kenteken,
      userId: currentUser?.id,
      userEmail: currentUser?.email,
      naam: data.naam,
      periode: data.periode,
      isHuidig: data.isHuidig,
      slotType: resolvedSlotType,
      verificatieNiveau: data.verificatieNiveau,
      verificatieLabel: labels[data.verificatieNiveau],
      bijdragenAantal: 1,
      opmerking:
        data.bewijsOmschrijving ||
        (resolvedSlotType === 'eerste_nl'
          ? '1e Nederlandse eigenaar geclaimd'
          : data.isHuidig
          ? 'Huidige eigenaar geclaimd'
          : 'Voormalige eigenaar geclaimd')
    };

    // Als er een nieuwe huidige eigenaar geclaimd wordt, zet eerdere isHuidig voor deze auto op false
    const updatedExisting = owners.map((o) => {
      if (cleanKenteken(o.carKenteken) !== clean) return o;
      if (data.isHuidig && o.isHuidig) {
        return { ...o, isHuidig: false, slotType: o.slotType === 'huidig' ? 'tussenliggend' : o.slotType };
      }
      return o;
    });

    safeSet(STORAGE_KEYS.OWNERS, [newOwner, ...updatedExisting]);
    syncOwnerToSupabase(newOwner).catch(() => {});

    let specNote = '';
    if (data.specsDraft) {
      const { changes } = this.updateCarSpecs(clean, data.specsDraft, data.naam, false);
      specNote =
        changes.length > 0
          ? ` Voertuiggegevens gecontroleerd en gecorrigeerd (${changes.join(', ')}).`
          : ' Voertuiggegevens gecontroleerd en bevestigd.';
    } else {
      const chosenP80Color = data.p80KleurCode ? getP80ColorByCode(data.p80KleurCode) : undefined;
      if (chosenP80Color) {
        specNote = ` Fabriekskleur vastgelegd: ${chosenP80Color.naam} (${chosenP80Color.code}).`;
      }
      const existingCar = this.getCar(clean);
      if (existingCar) {
        if (chosenP80Color) {
          const cleanColorName = chosenP80Color.naam.includes(chosenP80Color.code)
            ? chosenP80Color.naam
            : `${chosenP80Color.naam} (${chosenP80Color.code})`;
          this.saveCar({
            ...existingCar,
            kleur: cleanColorName,
            kleurcode: chosenP80Color.hex,
            p80KleurCode: chosenP80Color.code,
            rdwKleur: chosenP80Color.rdwKleur,
            isRdwRegisterOnly: false,
          });
        } else if (existingCar.isRdwRegisterOnly) {
          this.saveCar({ ...existingCar, isRdwRegisterOnly: false });
        }
      }
    }

    // Timeline event toevoegen
    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    const yearMatch = data.periode.match(/\b(19\d{2}|20\d{2})\b/);
    const eventYear = yearMatch ? parseInt(yearMatch[1], 10) : new Date().getFullYear();
    const roleLabel =
      resolvedSlotType === 'eerste_nl'
        ? '1e Eigenaar NL'
        : data.isHuidig
        ? 'Huidige eigenaar'
        : 'Voormalige eigenaar';

    const newEvent: TimelineEvent = {
      id: `tl-${Date.now()}`,
      carKenteken: data.kenteken,
      jaar: eventYear,
      datum: `${data.periode}`,
      type: 'eigenaar',
      titel: `Eigenaar: ${data.naam} (${roleLabel})`,
      omschrijving: `Periode: ${data.periode}. Verificatiestatus: ${labels[data.verificatieNiveau]}.${specNote}`,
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
    if (car) {
      car.statistieken.aantalFotos += inc.foto || 0;
      car.statistieken.aantalOnderhoud += inc.onderhoud || 0;
      car.statistieken.aantalModificaties += inc.mod || 0;
      car.statistieken.aantalVerhalen += inc.verhaal || 0;
      car.statistieken.aantalDocumenten += inc.doc || 0;
      car.statistieken.bekendeEigenaren += inc.eigenaar || 0;

      car.isRdwRegisterOnly = false;
      car.historieScore = calculateHistorieScore(car.statistieken, car.apkIsGeldig);
      car.laatstBijgewerkt = 'Zojuist';

      this.saveCar(car);
    }

    // Werk ook direct de eigen profieltellers bij vanaf 0
    if (inc.foto || inc.onderhoud || inc.verhaal || inc.eigenaar) {
      const profile = this.getUserProfile();
      this.updateUserProfile({
        fotosToegevoegd: profile.fotosToegevoegd + (inc.foto || 0),
        onderhoudsActies: profile.onderhoudsActies + (inc.onderhoud || 0),
        verhalenGeschreven: profile.verhalenGeschreven + (inc.verhaal || 0),
        volvosGehad: profile.volvosGehad + (inc.eigenaar || 0),
      });
    }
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
      version: '1.1',
      exportedAt: new Date().toISOString(),
      cars: this.getCars(),
      timeline: this.getAllTimeline(),
      photos: this.getAllPhotos(),
      owners: this.getAllOwners(),
      maintenance: this.getAllMaintenance(),
      mods: this.getAllMods(),
      damages: this.getAllDamages(),
      stories: this.getAllStories(),
      scrapped: this.getAllScrapped(),
      projects: this.getAllProjects(),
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
    if (Array.isArray(payload.scrapped)) safeSet(STORAGE_KEYS.SCRAPPED, payload.scrapped);
    if (Array.isArray(payload.projects)) safeSet(STORAGE_KEYS.PROJECTS, payload.projects);

    return { ok: true };
  },

  // ============================================================================
  // SLOOPREGISTER (RDW AFSTREPEN VOOR OVERLEVINGSREGISTER)
  // ============================================================================

  getAllScrapped(): SloopMelding[] {
    return safeGet<SloopMelding[]>(STORAGE_KEYS.SCRAPPED, []);
  },

  getScrappedSet(): Set<string> {
    const all = this.getAllScrapped();
    return new Set(all.map((s) => s.cleanKenteken));
  },

  getScrappedRecord(kenteken: string): SloopMelding | null {
    const clean = cleanKenteken(kenteken);
    return this.getAllScrapped().find((s) => s.cleanKenteken === clean) || null;
  },

  isScrapped(kenteken: string): boolean {
    return Boolean(this.getScrappedRecord(kenteken));
  },

  reportScrapped(data: {
    kenteken: string;
    model: VolvoModel;
    handelsbenaming?: string;
    bouwjaar?: number;
    wasApkGeldig: boolean;
    reden: SloopReden;
    toelichting?: string;
    jaar: number;
    datum: string;
    gemeldDoor: string;
    bewijsFotoUrl?: string;
  }): SloopMelding {
    const clean = cleanKenteken(data.kenteken);

    // Beveiliging: als de auto als projectauto geregistreerd staat, mag alleen de projecteigenaar hem als gesloopt melden
    const scrapCheck = this.canReportScrapped(clean);
    if (!scrapCheck.allowed && scrapCheck.project) {
      throw new Error(
        `Deze Volvo (${data.kenteken}) staat geregistreerd als actief project door ${scrapCheck.project.gemeldDoor}. Alleen de eigenaar van het project kan deze auto als gesloopt melden.`
      );
    }

    const formatted = formatKenteken(clean);
    const existing = this.getAllScrapped();
    const existingRecord = existing.find((s) => s.cleanKenteken === clean);

    const record: SloopMelding = {
      id: existingRecord?.id || `scrap-${Date.now()}`,
      kenteken: formatted,
      cleanKenteken: clean,
      model: data.model,
      handelsbenaming: data.handelsbenaming,
      bouwjaar: data.bouwjaar,
      wasApkGeldig: data.wasApkGeldig,
      reden: data.reden,
      toelichting: data.toelichting?.trim() || undefined,
      jaar: data.jaar,
      datum: data.datum,
      gemeldDoor: data.gemeldDoor.trim() || 'Community lid',
      bewijsFotoUrl: data.bewijsFotoUrl?.trim() || undefined,
      verificatieStatus: 'gemeld',
    };

    const filtered = existing.filter((s) => s.cleanKenteken !== clean);
    safeSet(STORAGE_KEYS.SCRAPPED, [record, ...filtered]);
    syncScrappedToSupabase(record).catch(() => {});

    // Als de auto als projectauto geregistreerd stond, verwijder de projectstatus automatisch
    const activeProjects = this.getAllProjects();
    if (activeProjects.some((p) => p.cleanKenteken === clean)) {
      safeSet(
        STORAGE_KEYS.PROJECTS,
        activeProjects.filter((p) => p.cleanKenteken !== clean)
      );
    }

    // Voeg laatste hoofdstuk toe aan de tijdlijn (zodat digitaal monument compleet blijft)
    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    const withoutOldScrapEvent = timeline.filter(
      (e) => !(cleanKenteken(e.carKenteken) === clean && e.type === 'sloop')
    );
    const scrapEvent: TimelineEvent = {
      id: `tl-scrap-${Date.now()}`,
      carKenteken: formatted,
      jaar: data.jaar,
      datum: data.datum,
      type: 'sloop',
      titel: `Uit het Overlevingsregister gehaald (${data.reden})`,
      omschrijving:
        data.toelichting?.trim() ||
        `Deze Volvo ${data.model} is door ${record.gemeldDoor} afgemeld als gesloopt/gedemonteerd en afgestreept uit het actieve overlevingsregister.`,
      auteur: record.gemeldDoor,
      badge: 'Gesloopt / Gedemonteerd',
      afbeeldingen: record.bewijsFotoUrl ? [record.bewijsFotoUrl] : undefined,
    };
    safeSet(STORAGE_KEYS.TIMELINE, [scrapEvent, ...withoutOldScrapEvent]);

    this.addNotification({
      kenteken: formatted,
      titel: 'Sloopmelding geregistreerd',
      bericht: `${formatted} (Volvo ${data.model}) is gemeld als gesloopt (${data.reden}) en afgestreept uit het Overlevingsregister.`,
      type: 'sloop',
    });

    return record;
  },

  verifyScrapped(id: string): void {
    const all = this.getAllScrapped();
    const target = all.find((s) => s.id === id);
    if (!target) return;

    const updated: SloopMelding = {
      ...target,
      verificatieStatus: 'geverifieerd',
    };
    safeSet(
      STORAGE_KEYS.SCRAPPED,
      all.map((s) => (s.id === id ? updated : s))
    );
    syncScrappedToSupabase(updated).catch(() => {});
  },

  restoreScrapped(idOrKenteken: string): void {
    const all = this.getAllScrapped();
    const cleanInput = cleanKenteken(idOrKenteken);
    const target = all.find(
      (s) => s.id === idOrKenteken || s.cleanKenteken === cleanInput
    );
    if (!target) return;

    safeSet(
      STORAGE_KEYS.SCRAPPED,
      all.filter((s) => s.id !== target.id)
    );
    deleteRecordFromSupabase('scrapped_vehicles', 'clean_kenteken', target.cleanKenteken).catch(
      () => {}
    );

    // Verwijder ook het sloop-event van de tijdlijn bij herstel
    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    safeSet(
      STORAGE_KEYS.TIMELINE,
      timeline.filter(
        (e) => !(cleanKenteken(e.carKenteken) === target.cleanKenteken && e.type === 'sloop')
      )
    );
  },

  // ============================================================================
  // PROJECTAUTO'S IN HERSTEL (AUTO'S ZONDER GELDIGE APK DIE WEER DE WEG OP GAAN)
  // ============================================================================

  getAllProjects(): ProjectMelding[] {
    return safeGet<ProjectMelding[]>(STORAGE_KEYS.PROJECTS, []);
  },

  getProjectsMap(): Record<string, ProjectMelding> {
    const all = this.getAllProjects();
    const map: Record<string, ProjectMelding> = {};
    for (const p of all) {
      map[p.cleanKenteken] = p;
    }
    return map;
  },

  getProjectRecord(kenteken: string): ProjectMelding | null {
    const clean = cleanKenteken(kenteken);
    return this.getAllProjects().find((p) => p.cleanKenteken === clean) || null;
  },

  isProjectOwner(kenteken: string): boolean {
    const project = this.getProjectRecord(kenteken);
    if (!project) return false;
    const current = this.getCurrentUser();
    if (!current) return false;

    if (project.userId && project.userId === current.id) return true;
    if (project.userEmail && current.email && project.userEmail === current.email) return true;
    if (
      !project.userId &&
      !project.userEmail &&
      current.naam &&
      project.gemeldDoor.trim().toLowerCase() === current.naam.trim().toLowerCase()
    ) {
      return true;
    }
    return false;
  },

  canReportScrapped(kenteken: string): { allowed: boolean; project?: ProjectMelding } {
    const project = this.getProjectRecord(kenteken);
    if (!project) return { allowed: true };
    const isOwner = this.isProjectOwner(kenteken);
    return { allowed: isOwner, project };
  },

  reportProject(data: {
    kenteken: string;
    model: VolvoModel;
    handelsbenaming?: string;
    bouwjaar?: number;
    fase: ProjectFase;
    streefjaar?: number;
    toelichting?: string;
    jaar: number;
    datum: string;
    gemeldDoor: string;
    projectFotoUrl?: string;
  }): ProjectMelding {
    const clean = cleanKenteken(data.kenteken);
    const formatted = formatKenteken(clean);
    const existing = this.getAllProjects();
    const existingRecord = existing.find((p) => p.cleanKenteken === clean);
    const currentUser = this.getCurrentUser();

    const record: ProjectMelding = {
      id: existingRecord?.id || `proj-${Date.now()}`,
      kenteken: formatted,
      cleanKenteken: clean,
      userId: currentUser?.id || existingRecord?.userId,
      userEmail: currentUser?.email || existingRecord?.userEmail,
      model: data.model,
      handelsbenaming: data.handelsbenaming,
      bouwjaar: data.bouwjaar,
      fase: data.fase,
      streefjaar: data.streefjaar && data.streefjaar >= 2020 ? data.streefjaar : undefined,
      toelichting: data.toelichting?.trim() || undefined,
      jaar: data.jaar,
      datum: data.datum,
      gemeldDoor: data.gemeldDoor.trim() || currentUser?.naam || 'Community lid',
      projectFotoUrl: data.projectFotoUrl?.trim() || existingRecord?.projectFotoUrl || undefined,
      verificatieStatus: existingRecord?.verificatieStatus || 'gemeld',
    };

    const filtered = existing.filter((p) => p.cleanKenteken !== clean);
    safeSet(STORAGE_KEYS.PROJECTS, [record, ...filtered]);

    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    const withoutOldProjectEvent = timeline.filter(
      (e) => !(cleanKenteken(e.carKenteken) === clean && e.type === 'project')
    );
    const streefSuffix = record.streefjaar ? ` (streefjaar APK: ${record.streefjaar})` : '';
    const projectEvent: TimelineEvent = {
      id: `tl-proj-${Date.now()}`,
      carKenteken: formatted,
      jaar: data.jaar,
      datum: data.datum,
      type: 'project',
      titel: `Aangemeld als projectauto: ${data.fase}`,
      omschrijving:
        data.toelichting?.trim() ||
        `Aan deze Volvo ${data.model} wordt gewerkt om hem weer met geldige APK op de weg te krijgen${streefSuffix}.`,
      auteur: record.gemeldDoor,
      badge: 'Projectauto',
      afbeeldingen: record.projectFotoUrl ? [record.projectFotoUrl] : undefined,
    };
    safeSet(STORAGE_KEYS.TIMELINE, [projectEvent, ...withoutOldProjectEvent]);

    this.addNotification({
      kenteken: formatted,
      titel: 'Projectauto aangemeld',
      bericht: `${formatted} (Volvo ${data.model}) staat geregistreerd als projectauto in herstel (${data.fase}).`,
      type: 'project',
    });

    return record;
  },

  verifyProject(id: string): void {
    const all = this.getAllProjects();
    const target = all.find((p) => p.id === id);
    if (!target) return;

    const updated: ProjectMelding = {
      ...target,
      verificatieStatus: 'geverifieerd',
    };
    safeSet(
      STORAGE_KEYS.PROJECTS,
      all.map((p) => (p.id === id ? updated : p))
    );
  },

  removeProject(idOrKenteken: string): void {
    const all = this.getAllProjects();
    const cleanInput = cleanKenteken(idOrKenteken);
    const target = all.find(
      (p) => p.id === idOrKenteken || p.cleanKenteken === cleanInput
    );
    if (!target) return;

    safeSet(
      STORAGE_KEYS.PROJECTS,
      all.filter((p) => p.id !== target.id)
    );

    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    safeSet(
      STORAGE_KEYS.TIMELINE,
      timeline.filter(
        (e) => !(cleanKenteken(e.carKenteken) === target.cleanKenteken && e.type === 'project')
      )
    );
  },

  resetArchiveToDefaults(): void {
    if (typeof window === 'undefined') return;
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('p80legacy_') && k !== CLEAN_STORAGE_EPOCH_KEY) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((key) => {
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
