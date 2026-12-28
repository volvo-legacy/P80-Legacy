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
  MeldingVoorkeuren,
  GebruikerProfiel,
  UserRole,
  VerificationLevel,
} from '../types/volvo.ts';
import {
  DEFAULT_MELDING_VOORKEUREN,
  normalizeMeldingVoorkeuren,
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
  INITIAL_USER_PROFILE,
} from '../data/mockVolvoData.ts';
import { getCompleteSurvivalRegister } from '../data/rdwSurvivalRegister.ts';
import {
  RDW_KLEUREN,
  formatP80ColorDisplay,
  formatVerifiedColorDisplay,
  getP80ColorByCode,
  normalizeColorDisplayLabel,
} from '../data/p80Colors.ts';
import { cleanKenteken, formatKenteken } from '../utils/kenteken.ts';
import { isStoredVolvoCarP80 } from '../utils/rdwRegister.ts';
import { calculateHistorieScore } from '../utils/score.ts';
import {
  formatPublicAuthorName,
  formatPublicTimelineDescription,
  formatPublicTimelineTitle,
  sanitizeNotificationMessage,
} from '../utils/privacy.ts';
import type { ActiveUserSession, StoredAccount } from '../utils/userAuth.ts';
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
  sendPasswordResetEmail,
  updateSupabasePassword,
  deleteOwnAccountInSupabase,
  getActiveSupabaseAuthProfile,
  fetchProfileFromSupabase,
  fetchAllMembersFromSupabase,
  updateMemberRoleInSupabase,
  syncProfileToSupabase,
  fetchFullArchiveFromSupabase,
  syncCarToSupabase,
  syncTimelineEventToSupabase,
  deleteTimelineEventsByTypeFromSupabase,
  syncPhotoToSupabase,
  syncMaintenanceToSupabase,
  syncModToSupabase,
  syncDamageToSupabase,
  syncStoryToSupabase,
  syncOwnerToSupabase,
  syncScrappedToSupabase,
  syncProjectToSupabase,
  syncNotificationToSupabase,
  deleteRecordFromSupabase,
  purgeCarFromSupabaseByAdmin,
  getSupabaseAccessToken,
  refreshSupabaseAuthSession,
} from './supabase.ts';
import type { AdminMemberRecord } from './supabase.ts';

export type { AdminMemberRecord };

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
const CLOUD_MIGRATED_KEY = 'p80legacy_cloud_migrated_v1';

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
  READ_NOTIF_IDS: 'p80legacy_read_notif_ids_v1',
  PROFILE: 'p80legacy_profile_v5',
  CLOUD_PROFILE: 'p80legacy_cloud_profile_v1',
  MEMBERS: 'p80legacy_members_v1',
  ACCOUNTS: 'p80legacy_accounts_v2',
  SESSION: 'p80legacy_session_v2',
};

let epochChecked = false;
let inFlightCloudSync: Promise<void> | null = null;
const recentLocalOwnerWrites = new Map<string, number>();
const RECENT_OWNER_TTL_MS = 60 * 1000;

// Alleen in-memory bewaard tijdens een actieve /admin sessie (nooit in localStorage!)
let inMemoryAdminMembers: AdminMemberRecord[] | null = null;
let inMemoryAdminIdentityMap: Record<
  string,
  { userId?: string; userEmail?: string; fullName?: string }
> = {};
let inMemoryAdminServiceRoleConfigured: boolean | null = null;

async function adminServerMutate(body: {
  action: 'upsert' | 'update' | 'delete';
  table: string;
  payload?: Record<string, unknown>;
  onConflict?: string;
  matchColumn?: string;
  matchValue?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const res = await fetch('/api/admin/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean; serviceRoleConfigured?: boolean };
    return Boolean(data.ok && data.serviceRoleConfigured);
  } catch {
    return false;
  }
}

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

function safeSetSilent<T>(key: string, val: T): boolean {
  const serialized = JSON.stringify(val);
  if (typeof window === 'undefined') {
    const prev = inMemoryNodeStore.get(key);
    inMemoryNodeStore.set(key, serialized);
    return prev !== serialized;
  }
  ensureCleanStorageEpoch();
  try {
    const prev = localStorage.getItem(key);
    if (prev === serialized) return false;
    localStorage.setItem(key, serialized);
    return true;
  } catch (e) {
    console.error('LocalStorage write error:', e);
    return false;
  }
}

function safeSet<T>(key: string, val: T): void {
  safeSetSilent(key, val);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('p80legacy_storage_updated'));
  }
}

function matchesUserIdentity(
  recordUserId: string | undefined,
  recordEmail: string | undefined,
  recordAuthorName: string | undefined,
  current: GebruikerProfiel
): boolean {
  if (recordUserId && current.id && recordUserId === current.id) return true;
  if (
    recordEmail &&
    current.email &&
    normalizeEmail(recordEmail) === normalizeEmail(current.email)
  ) {
    return true;
  }
  const normName = current.naam.trim().toLowerCase();
  if (
    !recordUserId &&
    !recordEmail &&
    normName &&
    (recordAuthorName || '').trim().toLowerCase() === normName
  ) {
    return true;
  }
  return false;
}

function assertAuthenticatedInBrowser(current: GebruikerProfiel | null): void {
  if (typeof window !== 'undefined' && !current) {
    throw new Error('Log eerst in met een account om deze actie uit te voeren.');
  }
}

export const VolvoStore = {
  /**
   * Synchroniseert alle collecties en het actieve gebruikersprofiel twee-richtings
   * met Supabase Cloud. Bestaande lokale bijdragen op een apparaat worden eenmalig
   * automatisch gemigreerd naar Supabase zodat geen enkele claim of foto verloren gaat.
   */
  async syncFromCloud(): Promise<void> {
    if (!isSupabaseConfigured || typeof window === 'undefined') return;
    if (inFlightCloudSync) return inFlightCloudSync;

    inFlightCloudSync = (async () => {
      try {
        ensureCleanStorageEpoch();
        let anyChanged = false;
        const alreadyMigrated = localStorage.getItem(CLOUD_MIGRATED_KEY) === 'true';

        // 1. Herstel of ververs het actieve gebruikersprofiel vanuit Supabase
        const localSession = safeGet<ActiveUserSession | null>(STORAGE_KEYS.SESSION, null);
        const localProfileBefore = this.getCurrentUser();

        let cloudProfileData = await getActiveSupabaseAuthProfile();
        if (!cloudProfileData && localSession) {
          cloudProfileData = await fetchProfileFromSupabase(
            localSession.accountId,
            localSession.email
          );
        }

        if (cloudProfileData) {
          const mergedFollows = Array.from(
            new Set([
              ...cloudProfileData.profile.gevolgdeKentekens,
              ...(!alreadyMigrated && localProfileBefore
                ? localProfileBefore.gevolgdeKentekens
                : []),
            ])
          );
          const localReadIds = safeGet<string[]>(STORAGE_KEYS.READ_NOTIF_IDS, []);
          const mergedReadIds = Array.from(
            new Set([...cloudProfileData.gelezenMeldingIds, ...localReadIds])
          );

          const localPrefs = localProfileBefore?.meldingVoorkeuren;
          const cloudPrefs = cloudProfileData.profile.meldingVoorkeuren;
          const localNewerPrefs =
            Boolean(localPrefs?.updatedAt) &&
            (!cloudPrefs?.updatedAt || localPrefs!.updatedAt! > cloudPrefs.updatedAt);
          const resolvedPrefs = localNewerPrefs ? localPrefs : cloudPrefs || localPrefs;

          const nextProfile: GebruikerProfiel = {
            ...cloudProfileData.profile,
            gevolgdeKentekens: mergedFollows,
            ...(resolvedPrefs ? { meldingVoorkeuren: resolvedPrefs } : {}),
          };

          if (safeSetSilent(STORAGE_KEYS.CLOUD_PROFILE, nextProfile)) anyChanged = true;
          if (safeSetSilent(STORAGE_KEYS.READ_NOTIF_IDS, mergedReadIds)) anyChanged = true;
          if (
            safeSetSilent<ActiveUserSession>(STORAGE_KEYS.SESSION, {
              accountId: nextProfile.id,
              email: nextProfile.email || localSession?.email || '',
            })
          ) {
            anyChanged = true;
          }

          if (
            mergedFollows.length !== cloudProfileData.profile.gevolgdeKentekens.length ||
            mergedReadIds.length !== cloudProfileData.gelezenMeldingIds.length ||
            localNewerPrefs
          ) {
            syncProfileToSupabase(nextProfile, mergedReadIds).catch(() => {});
          }
        }

        // 2. Haal het volledige archief op vanuit Supabase
        const snap = await fetchFullArchiveFromSupabase();
        if (!snap) {
          if (anyChanged) window.dispatchEvent(new Event('p80legacy_storage_updated'));
          return;
        }

        // 3. Eenmalige automatische migratie van eventuele lokale browser-items naar Supabase
        if (!alreadyMigrated && snap.schemaReady) {
          const localCars = safeGet<VolvoCar[]>(STORAGE_KEYS.CARS, INITIAL_CARS);
          const localOwners = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);
          const localTimeline = safeGet<TimelineEvent[]>(
            STORAGE_KEYS.TIMELINE,
            INITIAL_TIMELINE_EVENTS
          );
          const localPhotos = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
          const localMaint = safeGet<OnderhoudRecord[]>(
            STORAGE_KEYS.MAINTENANCE,
            INITIAL_MAINTENANCE
          );
          const localMods = safeGet<ModificatieRecord[]>(STORAGE_KEYS.MODS, INITIAL_MODS);
          const localDamages = safeGet<SchadeRecord[]>(STORAGE_KEYS.DAMAGES, INITIAL_DAMAGES);
          const localStories = safeGet<VerhaalRecord[]>(STORAGE_KEYS.STORIES, INITIAL_STORIES);
          const localScrapped = safeGet<SloopMelding[]>(STORAGE_KEYS.SCRAPPED, []);
          const localProjects = safeGet<ProjectMelding[]>(STORAGE_KEYS.PROJECTS, []);
          const localNotifs = safeGet<Melding[]>(
            STORAGE_KEYS.NOTIFICATIONS,
            INITIAL_NOTIFICATIONS
          );

          const activeUser = this.getCurrentUser();
          const referencedPlates = new Set<string>();
          for (const o of localOwners) referencedPlates.add(cleanKenteken(o.carKenteken));
          for (const p of localPhotos) referencedPlates.add(cleanKenteken(p.carKenteken));
          for (const m of localMaint) referencedPlates.add(cleanKenteken(m.carKenteken));
          for (const m of localMods) referencedPlates.add(cleanKenteken(m.carKenteken));
          for (const d of localDamages) referencedPlates.add(cleanKenteken(d.carKenteken));
          for (const s of localStories) referencedPlates.add(cleanKenteken(s.carKenteken));
          for (const sc of localScrapped) referencedPlates.add(sc.cleanKenteken);
          for (const pr of localProjects) referencedPlates.add(pr.cleanKenteken);

          const pushTasks: Promise<void>[] = [];

          const cloudCarPlates = new Set((snap.cars || []).map((c) => c.cleanKenteken));
          for (const c of localCars) {
            if (
              !cloudCarPlates.has(c.cleanKenteken) &&
              (!c.isRdwRegisterOnly || referencedPlates.has(c.cleanKenteken))
            ) {
              const normalizedCar = referencedPlates.has(c.cleanKenteken)
                ? { ...c, isRdwRegisterOnly: false }
                : c;
              snap.cars = [normalizedCar, ...(snap.cars || [])];
              pushTasks.push(syncCarToSupabase(normalizedCar));
            }
          }

          const cloudOwnerIds = new Set((snap.owners || []).map((o) => o.id));
          for (const o of localOwners) {
            if (!cloudOwnerIds.has(o.id)) {
              const enriched: EigenaarRecord = {
                ...o,
                userEmail:
                  o.userEmail ||
                  (activeUser &&
                  o.naam.trim().toLowerCase() === activeUser.naam.trim().toLowerCase()
                    ? activeUser.email
                    : undefined),
                userId:
                  activeUser &&
                  ((o.userEmail &&
                    activeUser.email &&
                    normalizeEmail(o.userEmail) === normalizeEmail(activeUser.email)) ||
                    (!o.userEmail &&
                      o.naam.trim().toLowerCase() === activeUser.naam.trim().toLowerCase()))
                    ? activeUser.id
                    : o.userId,
              };
              snap.owners = [enriched, ...(snap.owners || [])];
              pushTasks.push(syncOwnerToSupabase(enriched));
            }
          }

          const cloudTimelineIds = new Set((snap.timeline || []).map((e) => e.id));
          for (const e of localTimeline) {
            if (!cloudTimelineIds.has(e.id)) {
              snap.timeline = [e, ...(snap.timeline || [])];
              pushTasks.push(syncTimelineEventToSupabase(e));
            }
          }

          const cloudPhotoIds = new Set((snap.photos || []).map((p) => p.id));
          for (const p of localPhotos) {
            if (!cloudPhotoIds.has(p.id)) {
              snap.photos = [p, ...(snap.photos || [])];
              pushTasks.push(syncPhotoToSupabase(p));
            }
          }

          const cloudMaintIds = new Set((snap.maintenance || []).map((m) => m.id));
          for (const m of localMaint) {
            if (!cloudMaintIds.has(m.id)) {
              snap.maintenance = [m, ...(snap.maintenance || [])];
              pushTasks.push(syncMaintenanceToSupabase(m));
            }
          }

          const cloudModIds = new Set((snap.mods || []).map((m) => m.id));
          for (const m of localMods) {
            if (!cloudModIds.has(m.id)) {
              snap.mods = [m, ...(snap.mods || [])];
              pushTasks.push(syncModToSupabase(m));
            }
          }

          const cloudDamageIds = new Set((snap.damages || []).map((d) => d.id));
          for (const d of localDamages) {
            if (!cloudDamageIds.has(d.id)) {
              snap.damages = [d, ...(snap.damages || [])];
              pushTasks.push(syncDamageToSupabase(d));
            }
          }

          const cloudStoryIds = new Set((snap.stories || []).map((s) => s.id));
          for (const s of localStories) {
            if (!cloudStoryIds.has(s.id)) {
              snap.stories = [s, ...(snap.stories || [])];
              pushTasks.push(syncStoryToSupabase(s));
            }
          }

          const cloudScrappedPlates = new Set((snap.scrapped || []).map((s) => s.cleanKenteken));
          for (const s of localScrapped) {
            if (!cloudScrappedPlates.has(s.cleanKenteken)) {
              snap.scrapped = [s, ...(snap.scrapped || [])];
              pushTasks.push(syncScrappedToSupabase(s));
            }
          }

          const cloudProjectPlates = new Set((snap.projects || []).map((p) => p.cleanKenteken));
          for (const p of localProjects) {
            if (!cloudProjectPlates.has(p.cleanKenteken)) {
              snap.projects = [p, ...(snap.projects || [])];
              pushTasks.push(syncProjectToSupabase(p));
            }
          }

          const cloudNotifIds = new Set((snap.notifications || []).map((n) => n.id));
          for (const n of localNotifs) {
            if (!cloudNotifIds.has(n.id)) {
              snap.notifications = [n, ...(snap.notifications || [])];
              pushTasks.push(syncNotificationToSupabase(n));
            }
          }

          if (pushTasks.length > 0) {
            await Promise.allSettled(pushTasks);
          }

          try {
            localStorage.setItem(CLOUD_MIGRATED_KEY, 'true');
          } catch {
            // ignore
          }
        }

        // Filter bekende spook-tijdlijn/notificaties van mislukte uploads uit
        const GHOST_TIMELINE_IDS = new Set([
          'tl-1797531999520',
          'tl-1797532024958',
          'tl-1797532081754',
          'tl-1797532416361',
        ]);
        const GHOST_NOTIF_IDS = new Set([
          'notif-1797531999522',
          'notif-1797532024960',
          'notif-1797532081757',
          'notif-1797532416365',
        ]);

        if (snap.timeline !== null) {
          const hadGhosts = snap.timeline.some((e) => GHOST_TIMELINE_IDS.has(e.id));
          snap.timeline = snap.timeline.filter((e) => !GHOST_TIMELINE_IDS.has(e.id));
          if (hadGhosts) {
            for (const id of GHOST_TIMELINE_IDS) {
              deleteRecordFromSupabase('timeline_events', 'id', id).catch(() => {});
            }
          }
        }

        if (snap.notifications !== null) {
          const hadGhostNotifs = snap.notifications.some((n) => GHOST_NOTIF_IDS.has(n.id));
          snap.notifications = snap.notifications.filter((n) => !GHOST_NOTIF_IDS.has(n.id));
          if (hadGhostNotifs) {
            for (const id of GHOST_NOTIF_IDS) {
              deleteRecordFromSupabase('notifications', 'id', id).catch(() => {});
            }
          }
        }

        // 4. Herstel eventuele projectmeldingen die wel in timeline_events stonden maar nog niet in project_vehicles
        //    en neem projectfoto's automatisch op in de fotos-collectie
        if (snap.timeline !== null && snap.projects !== null) {
          const existingProjectPlates = new Set(snap.projects.map((p) => p.cleanKenteken));
          const scrappedPlates = new Set((snap.scrapped || []).map((s) => s.cleanKenteken));

          for (const ev of snap.timeline) {
            if (ev.type !== 'project') continue;
            const ck = cleanKenteken(ev.carKenteken);
            if (!ck || existingProjectPlates.has(ck) || scrappedPlates.has(ck)) continue;

            const matchedCar = (snap.cars || []).find((c) => c.cleanKenteken === ck);
            const rawFase = ev.titel.replace(/^Aangemeld als projectauto:\s*/i, '').trim();
            const recoveredProject: ProjectMelding = {
              id: ev.id.replace(/^tl-proj-/, 'proj-'),
              kenteken: formatKenteken(ck),
              cleanKenteken: ck,
              model: matchedCar?.model || 'V70',
              handelsbenaming: matchedCar
                ? `${matchedCar.model} ${matchedCar.uitvoering}`
                : undefined,
              bouwjaar: matchedCar?.bouwjaar,
              fase: (rawFase as ProjectFase) || 'Technisch herstel (motor / bak / onderstel)',
              jaar: ev.jaar,
              datum: ev.datum,
              gemeldDoor: ev.auteur || 'Community lid',
              projectFotoUrl: ev.afbeeldingen?.[0] || undefined,
              verificatieStatus: 'gemeld',
            };

            snap.projects = [recoveredProject, ...snap.projects];
            existingProjectPlates.add(ck);
            syncProjectToSupabase(recoveredProject).catch(() => {});

            // Koppel de melder van een herstelde projectmelding direct als huidige eigenaar
            if (snap.owners !== null && !snap.owners.some((o) => cleanKenteken(o.carKenteken) === ck && o.isHuidig)) {
              const suggestedPeriod = matchedCar?.rdwGegevens.datumTenaamstelling
                ? `${matchedCar.rdwGegevens.datumTenaamstelling} - heden`
                : `${ev.jaar} - heden`;
              const autoOwnerRecord: EigenaarRecord = {
                id: `owner-${recoveredProject.id}`,
                carKenteken: formatKenteken(ck),
                userId: undefined,
                userEmail: undefined,
                naam: recoveredProject.gemeldDoor,
                periode: suggestedPeriod,
                isHuidig: true,
                slotType: 'huidig',
                verificatieNiveau: 1,
                verificatieLabel: 'Niet bevestigd',
                bijdragenAantal: 1,
                opmerking: 'Geregistreerd als eigenaar bij projectmelding',
              };
              snap.owners = [autoOwnerRecord, ...snap.owners];
              syncOwnerToSupabase(autoOwnerRecord).catch(() => {});
            }
          }
        }

        // Zorg dat elke geüploade projectfoto ook altijd als volwaardig item in de fotocollectie (photos) staat
        if (snap.photos !== null && snap.projects !== null) {
          const knownPhotoUrls = new Set(snap.photos.map((p) => p.url));
          for (const pr of snap.projects) {
            if (pr.projectFotoUrl && !knownPhotoUrls.has(pr.projectFotoUrl)) {
              const projectPhotoItem: FotoItem = {
                id: `photo-${pr.id}`,
                carKenteken: pr.kenteken,
                userId: pr.userId,
                userEmail: pr.userEmail,
                jaar: pr.jaar,
                datum: pr.datum,
                titel: `Project in herstel: ${pr.fase}`,
                omschrijving: pr.toelichting || `Projectfoto van ${pr.gemeldDoor}`,
                url: pr.projectFotoUrl,
                toegevoegdDoor: pr.gemeldDoor,
                tijdperk: `${pr.jaar} - Projectfoto`,
              };
              snap.photos = [projectPhotoItem, ...snap.photos];
              knownPhotoUrls.add(pr.projectFotoUrl);
              syncPhotoToSupabase(projectPhotoItem).catch(() => {});
            }
          }
        }

        // Laat losse foto-toevoegingen weg uit de tijdlijn en waarborg dat namen en omschrijvingen strak zijn
        if (snap.timeline !== null) {
          snap.timeline = snap.timeline
            .filter((ev) => ev.type !== 'foto')
            .map((ev) => ({
              ...ev,
              titel: formatPublicTimelineTitle(ev.titel),
              omschrijving: formatPublicTimelineDescription(ev.omschrijving, ev.type),
              auteur: formatPublicAuthorName(ev.auteur),
            }));
        }

        // 5. Schrijf de gezaghebbende cloud-data naar de snelle browser-cache,
        //    activeer automatisch elke auto met een project/eigenaar/bijdrage,
        //    en houd tellers exact gelijk aan de daadwerkelijke archiefrecords
        if (snap.cars !== null) {
          const reconciledCars = snap.cars.map((car) => {
            if (
              snap.photos === null ||
              snap.owners === null ||
              snap.maintenance === null ||
              snap.mods === null ||
              snap.stories === null
            ) {
              return car;
            }
            const ck = car.cleanKenteken;
            const carPhotos = snap.photos.filter((p) => cleanKenteken(p.carKenteken) === ck);
            const photoCount = carPhotos.length;
            const ownerCount = snap.owners.filter((o) => cleanKenteken(o.carKenteken) === ck).length;
            const maintList = snap.maintenance.filter((m) => cleanKenteken(m.carKenteken) === ck);
            const modCount = snap.mods.filter((m) => cleanKenteken(m.carKenteken) === ck).length;
            const storyCount = snap.stories.filter((s) => cleanKenteken(s.carKenteken) === ck).length;
            const damageCount = (snap.damages || []).filter(
              (d) => cleanKenteken(d.carKenteken) === ck
            ).length;
            const projectRecord = (snap.projects || []).find((p) => p.cleanKenteken === ck);
            const scrappedRecord = (snap.scrapped || []).find((s) => s.cleanKenteken === ck);

            const hasCommunityActivity =
              ownerCount > 0 ||
              photoCount > 0 ||
              maintList.length > 0 ||
              modCount > 0 ||
              storyCount > 0 ||
              damageCount > 0 ||
              Boolean(projectRecord) ||
              Boolean(scrappedRecord);

            const nextStats = {
              bekendeEigenaren: Math.max(1, ownerCount),
              aantalFotos: photoCount,
              aantalOnderhoud: maintList.length,
              aantalModificaties: modCount,
              aantalVerhalen: storyCount,
              aantalDocumenten: 1 + maintList.filter((m) => m.heeftFactuur).length,
            };

            const nextIsRdwOnly = hasCommunityActivity ? false : Boolean(car.isRdwRegisterOnly);
            const nextHeroImage =
              car.heroImage ||
              carPhotos[0]?.url ||
              projectRecord?.projectFotoUrl ||
              scrappedRecord?.bewijsFotoUrl ||
              '';

            const updatedCar: VolvoCar = {
              ...car,
              isRdwRegisterOnly: nextIsRdwOnly,
              heroImage: nextHeroImage,
              statistieken: nextStats,
              historieScore: calculateHistorieScore(nextStats, car.apkIsGeldig),
            };

            if (
              car.isRdwRegisterOnly !== nextIsRdwOnly ||
              (!car.heroImage && Boolean(nextHeroImage))
            ) {
              syncCarToSupabase(updatedCar).catch(() => {});
            }

            return updatedCar;
          });

          // Behoud eventuele net opgezochte lokale RDW-auto's (bijv. wanneer een bezoeker op /auto/[kenteken]
          // inlogt via de AuthModal popup!) zodat hun voertuiggegevens klaarstaan bij het claimen.
          const currentLocalCars = safeGet<VolvoCar[]>(STORAGE_KEYS.CARS, []);
          const reconciledPlateSet = new Set(reconciledCars.map((c) => c.cleanKenteken));
          const preservedLocalRdwCars = currentLocalCars.filter(
            (c) => !reconciledPlateSet.has(c.cleanKenteken) && isStoredVolvoCarP80(c)
          );

          if (
            safeSetSilent(STORAGE_KEYS.CARS, [...reconciledCars, ...preservedLocalRdwCars])
          ) {
            anyChanged = true;
          }
        }
        if (snap.owners !== null) {
          const nowTs = Date.now();
          const currentLocalOwners = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, []);
          const cloudOwnerIds = new Set(snap.owners.map((o) => o.id));
          const preservedRecentOwners = currentLocalOwners.filter((o) => {
            if (cloudOwnerIds.has(o.id)) return false;
            const writtenAt = recentLocalOwnerWrites.get(o.id);
            return Boolean(writtenAt && nowTs - writtenAt < RECENT_OWNER_TTL_MS);
          });
          const mergedOwners =
            preservedRecentOwners.length > 0
              ? [...preservedRecentOwners, ...snap.owners]
              : snap.owners;
          if (safeSetSilent(STORAGE_KEYS.OWNERS, mergedOwners)) {
            anyChanged = true;
          }
        }
        if (snap.timeline !== null && safeSetSilent(STORAGE_KEYS.TIMELINE, snap.timeline)) {
          anyChanged = true;
        }
        if (snap.photos !== null && safeSetSilent(STORAGE_KEYS.PHOTOS, snap.photos)) {
          anyChanged = true;
        }
        if (
          snap.maintenance !== null &&
          safeSetSilent(STORAGE_KEYS.MAINTENANCE, snap.maintenance)
        ) {
          anyChanged = true;
        }
        if (snap.mods !== null && safeSetSilent(STORAGE_KEYS.MODS, snap.mods)) anyChanged = true;
        if (snap.damages !== null && safeSetSilent(STORAGE_KEYS.DAMAGES, snap.damages)) {
          anyChanged = true;
        }
        if (snap.stories !== null && safeSetSilent(STORAGE_KEYS.STORIES, snap.stories)) {
          anyChanged = true;
        }
        if (snap.scrapped !== null && safeSetSilent(STORAGE_KEYS.SCRAPPED, snap.scrapped)) {
          anyChanged = true;
        }
        if (snap.projects !== null && safeSetSilent(STORAGE_KEYS.PROJECTS, snap.projects)) {
          anyChanged = true;
        }

        if (snap.notifications !== null) {
          const readSet = new Set(safeGet<string[]>(STORAGE_KEYS.READ_NOTIF_IDS, []));
          const hydratedNotifs = snap.notifications
            .filter((n) => n.type !== 'foto')
            .map((n) => ({
              ...n,
              gelezen: readSet.has(n.id),
            }));
          if (safeSetSilent(STORAGE_KEYS.NOTIFICATIONS, hydratedNotifs)) {
            anyChanged = true;
          }
        }

        if (anyChanged) {
          window.dispatchEvent(new Event('p80legacy_storage_updated'));
        }
      } finally {
        inFlightCloudSync = null;
      }
    })();

    return inFlightCloudSync;
  },

  getCars(): VolvoCar[] {
    return safeGet<VolvoCar[]>(STORAGE_KEYS.CARS, INITIAL_CARS)
      .filter((c) => isStoredVolvoCarP80(c))
      .map((c) => ({
        ...c,
        kleur: formatVerifiedColorDisplay(
          c.kleur,
          c.p80KleurCode,
          c.specsGeverifieerdDoorEigenaar
        ),
      }));
  },

  getCar(kenteken: string): VolvoCar | null {
    const clean = cleanKenteken(kenteken);
    const cars = this.getCars();
    return cars.find((c) => c.cleanKenteken === clean) || null;
  },

  saveCar(car: VolvoCar): void {
    if (!isStoredVolvoCarP80(car)) {
      return;
    }
    const cars = this.getCars();
    const existingIdx = cars.findIndex((c) => c.cleanKenteken === car.cleanKenteken);
    let carToPersist = car;
    let updated: VolvoCar[];

    if (existingIdx >= 0) {
      const existing = cars[existingIdx];
      if (
        car.isRdwRegisterOnly &&
        (!existing.isRdwRegisterOnly || existing.specsGeverifieerdDoorEigenaar)
      ) {
        carToPersist = {
          ...existing,
          apkStatus: car.apkStatus,
          apkGeldigTot: car.apkGeldigTot,
          apkIsGeldig: car.apkIsGeldig,
        };
      }
      updated = [...cars];
      updated[existingIdx] = carToPersist;
    } else {
      updated = [carToPersist, ...cars];
    }
    safeSet(STORAGE_KEYS.CARS, updated);
    syncCarToSupabase(carToPersist).catch(() => {});
  },

  getTimeline(kenteken: string): TimelineEvent[] {
    const clean = cleanKenteken(kenteken);
    const all = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    return all
      .filter((e) => cleanKenteken(e.carKenteken) === clean && e.type !== 'foto')
      .map((e) => ({
        ...e,
        titel: formatPublicTimelineTitle(e.titel),
        omschrijving: formatPublicTimelineDescription(e.omschrijving, e.type),
        auteur: formatPublicAuthorName(e.auteur),
      }))
      .sort((a, b) => b.jaar - a.jaar);
  },

  getPhotos(kenteken: string): FotoItem[] {
    const clean = cleanKenteken(kenteken);
    const all = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
    return all.filter((p) => cleanKenteken(p.carKenteken) === clean);
  },

  setCarCoverPhoto(kenteken: string, photoUrl: string): boolean {
    const clean = cleanKenteken(kenteken);
    const existing = this.getCar(clean);
    if (!existing || !photoUrl) return false;
    this.saveCar({
      ...existing,
      heroImage: photoUrl,
      isRdwRegisterOnly: false,
      laatstBijgewerkt: 'Zojuist',
    });
    return true;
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

  getNotificationPreferences(): MeldingVoorkeuren {
    const current = this.getCurrentUser();
    return normalizeMeldingVoorkeuren(current?.meldingVoorkeuren || DEFAULT_MELDING_VOORKEUREN);
  },

  updateNotificationPreferences(patch: Partial<MeldingVoorkeuren>): MeldingVoorkeuren {
    const currentPrefs = this.getNotificationPreferences();
    const nextPrefs = normalizeMeldingVoorkeuren({
      ...currentPrefs,
      ...patch,
      updatedAt: Date.now(),
    });
    this.updateUserProfile({ meldingVoorkeuren: nextPrefs });
    return nextPrefs;
  },

  getNotifications(): Melding[] {
    const raw = safeGet<Melding[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    const readIds = new Set(safeGet<string[]>(STORAGE_KEYS.READ_NOTIF_IDS, []));
    const currentUser = this.getCurrentUser();
    const prefs = normalizeMeldingVoorkeuren(currentUser?.meldingVoorkeuren);

    let allowedPlates: Set<string> | null = null;
    if (currentUser && prefs.bereik === 'gevolgd') {
      allowedPlates = new Set<string>();
      for (const k of currentUser.gevolgdeKentekens) {
        const ck = cleanKenteken(k);
        if (ck) allowedPlates.add(ck);
      }
      const allOwners = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);
      for (const o of allOwners) {
        if (matchesUserIdentity(o.userId, o.userEmail, o.naam, currentUser)) {
          const ck = cleanKenteken(o.carKenteken);
          if (ck) allowedPlates.add(ck);
        }
      }
    }

    const personalInboxNotifs: Melding[] = (currentUser?.persoonlijkeBerichten || []).map((pm) => ({
      id: pm.id,
      kenteken: '',
      autoModel: 'P80 Legacy Beheer',
      titel: pm.titel || 'Persoonlijk bericht van Beheer',
      bericht: pm.bericht,
      tijd: pm.tijd || 'Recent',
      type: 'beheer',
      gelezen: readIds.has(pm.id),
    }));

    const publicNotifs = raw
      .filter((n) => {
        if (n.type === 'foto') return false;
        if (allowedPlates && !allowedPlates.has(cleanKenteken(n.kenteken))) {
          return false;
        }
        if ((n.type === 'claim' || n.type === 'eigenaar') && !prefs.claims) return false;
        if (n.type === 'bijdrage' && !prefs.bijdragen) return false;
        if (n.type === 'onderhoud' && !prefs.onderhoud) return false;
        if (n.type === 'project' && !prefs.projecten) return false;
        if (n.type === 'sloop' && !prefs.sloop) return false;
        return true;
      })
      .map((n) => (readIds.has(n.id) ? { ...n, gelezen: true } : n));

    return [...personalInboxNotifs, ...publicNotifs];
  },

  getCurrentUser(): GebruikerProfiel | null {
    const session = safeGet<ActiveUserSession | null>(STORAGE_KEYS.SESSION, null);
    if (!session) return null;

    let baseProfile: GebruikerProfiel | null = null;
    const cloudProfile = safeGet<GebruikerProfiel | null>(STORAGE_KEYS.CLOUD_PROFILE, null);
    if (
      cloudProfile &&
      (cloudProfile.id === session.accountId ||
        (cloudProfile.email &&
          session.email &&
          normalizeEmail(cloudProfile.email) === normalizeEmail(session.email)))
    ) {
      baseProfile = cloudProfile;
    }

    if (!baseProfile) {
      const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
      const found =
        accounts.find((a) => a.id === session.accountId) ||
        accounts.find((a) => normalizeEmail(a.email) === normalizeEmail(session.email));
      baseProfile = found ? found.profile : null;
    }

    if (!baseProfile) return null;

    // Bereken actuele tellers altijd live op basis van de gesynchroniseerde records
    const allOwners = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);
    const allPhotos = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
    const allStories = safeGet<VerhaalRecord[]>(STORAGE_KEYS.STORIES, INITIAL_STORIES);
    const allMaint = safeGet<OnderhoudRecord[]>(STORAGE_KEYS.MAINTENANCE, INITIAL_MAINTENANCE);

    const claimsCount = allOwners.filter((o) =>
      matchesUserIdentity(o.userId, o.userEmail, o.naam, baseProfile!)
    ).length;
    const photosCount = allPhotos.filter((p) =>
      matchesUserIdentity(p.userId, p.userEmail, p.toegevoegdDoor, baseProfile!)
    ).length;
    const storiesCount = allStories.filter((s) =>
      matchesUserIdentity(s.userId, s.userEmail, s.auteur, baseProfile!)
    ).length;
    const maintCount = allMaint.filter((m) =>
      matchesUserIdentity(m.userId, m.userEmail, m.toegevoegdDoor, baseProfile!)
    ).length;

    return {
      ...baseProfile,
      volvosGehad: claimsCount,
      fotosToegevoegd: photosCount,
      verhalenGeschreven: storiesCount,
      onderhoudsActies: maintCount,
    };
  },

  getUserProfile(): GebruikerProfiel {
    return this.getCurrentUser() || { ...INITIAL_USER_PROFILE, naam: '' };
  },

  updateUserProfile(profile: Partial<GebruikerProfiel>): GebruikerProfiel | null {
    const session = safeGet<ActiveUserSession | null>(STORAGE_KEYS.SESSION, null);
    if (!session) return null;

    const current = this.getCurrentUser();
    let updatedProfile: GebruikerProfiel | null = current ? { ...current, ...profile } : null;

    const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
    if (accounts.length > 0) {
      const nextAccounts = accounts.map((acc) => {
        if (
          acc.id === session.accountId ||
          normalizeEmail(acc.email) === normalizeEmail(session.email)
        ) {
          const merged = { ...acc.profile, ...profile };
          if (!updatedProfile) updatedProfile = merged;
          return { ...acc, profile: merged };
        }
        return acc;
      });
      safeSetSilent(STORAGE_KEYS.ACCOUNTS, nextAccounts);
    }

    if (updatedProfile) {
      safeSet(STORAGE_KEYS.CLOUD_PROFILE, updatedProfile);
      const readIds = safeGet<string[]>(STORAGE_KEYS.READ_NOTIF_IDS, []);
      syncProfileToSupabase(updatedProfile, readIds).catch(() => {});
    }
    return updatedProfile;
  },

  async registerUser(input: {
    naam: string;
    email: string;
    password: string;
  }): Promise<{ ok: boolean; error?: string; user?: GebruikerProfiel }> {
    const naam = input.naam.trim();
    const email = normalizeEmail(input.email);
    const password = input.password;

    if (!naam) return { ok: false, error: 'Vul een naam in.' };
    if (!email || !email.includes('@') || !email.includes('.')) {
      return { ok: false, error: 'Vul een geldig e-mailadres in.' };
    }
    if (!password || password.length < 6) {
      return { ok: false, error: 'Kies een wachtwoord van minimaal 6 tekens.' };
    }

    if (isSupabaseConfigured) {
      const sbRes = await signUpWithSupabase(email, password, naam);
      if (sbRes.error) {
        return { ok: false, error: sbRes.error };
      }

      const cloudProfile: GebruikerProfiel = sbRes.profile || {
        id: sbRes.userId || `usr-${Date.now()}`,
        email,
        naam,
        rol: 'Lid',
        lidSinds: String(new Date().getFullYear()),
        volvosGehad: 0,
        fotosToegevoegd: 0,
        verhalenGeschreven: 0,
        onderhoudsActies: 0,
        gevolgdeKentekens: [],
      };

      safeSetSilent(STORAGE_KEYS.CLOUD_PROFILE, cloudProfile);
      safeSet<ActiveUserSession>(STORAGE_KEYS.SESSION, {
        accountId: cloudProfile.id,
        email,
      });

      await this.syncFromCloud().catch(() => {});
      return { ok: true, user: this.getCurrentUser() || cloudProfile };
    }

    const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
    const localRes = await registerInAccountList(accounts, input);
    if (!localRes.ok) {
      return { ok: false, error: localRes.error };
    }

    safeSetSilent(STORAGE_KEYS.ACCOUNTS, localRes.nextAccounts);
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

      const resolvedProfile: GebruikerProfiel = sbRes.profile || {
        id: sbRes.userId || `usr-${Date.now()}`,
        email,
        naam: sbRes.naam || email.split('@')[0],
        rol: 'Lid',
        lidSinds: String(new Date().getFullYear()),
        volvosGehad: 0,
        fotosToegevoegd: 0,
        verhalenGeschreven: 0,
        onderhoudsActies: 0,
        gevolgdeKentekens: [],
      };

      if (sbRes.gelezenMeldingIds) {
        safeSetSilent(STORAGE_KEYS.READ_NOTIF_IDS, sbRes.gelezenMeldingIds);
      }
      safeSetSilent(STORAGE_KEYS.CLOUD_PROFILE, resolvedProfile);
      safeSet<ActiveUserSession>(STORAGE_KEYS.SESSION, {
        accountId: resolvedProfile.id,
        email,
      });

      // Haal direct alle geclaimde auto's, foto's, verhalen en gevolgde auto's op uit Supabase
      await this.syncFromCloud().catch(() => {});
      return { ok: true, user: this.getCurrentUser() || resolvedProfile };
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
      localStorage.removeItem(STORAGE_KEYS.CLOUD_PROFILE);
      window.dispatchEvent(new Event('p80legacy_storage_updated'));
    } else {
      inMemoryNodeStore.delete(STORAGE_KEYS.SESSION);
      inMemoryNodeStore.delete(STORAGE_KEYS.CLOUD_PROFILE);
    }
  },

  async requestPasswordReset(email: string): Promise<{ ok: boolean; error?: string }> {
    const normEmail = normalizeEmail(email);
    if (!normEmail || !normEmail.includes('@')) {
      return { ok: false, error: 'Vul een geldig e-mailadres in.' };
    }

    if (isSupabaseConfigured) {
      return sendPasswordResetEmail(normEmail);
    }

    // Lokale fallback zonder Supabase
    const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
    const exists = accounts.some((a) => normalizeEmail(a.email) === normEmail);
    if (!exists) {
      return { ok: false, error: 'Geen account gevonden met dit e-mailadres.' };
    }
    return { ok: true };
  },

  async resetPasswordWithToken(newPassword: string): Promise<{ ok: boolean; error?: string }> {
    if (!newPassword || newPassword.length < 6) {
      return { ok: false, error: 'Kies een wachtwoord van minimaal 6 tekens.' };
    }

    if (isSupabaseConfigured) {
      return updateSupabasePassword(newPassword);
    }

    return { ok: true };
  },

  /**
   * AVG Art. 17 — Recht op vergetelheid: verwijder een eigen geplaatste bezitsperiode,
   * foto, verhaal, onderhoudsregel of het volledige eigen account.
   */
  deleteOwnClaim(ownerId: string): boolean {
    const current = this.getCurrentUser();
    if (!current) return false;
    const all = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);
    const target = all.find((o) => o.id === ownerId);
    if (!target || !matchesUserIdentity(target.userId, target.userEmail, target.naam, current)) {
      return false;
    }
    safeSet(
      STORAGE_KEYS.OWNERS,
      all.filter((o) => o.id !== ownerId)
    );
    deleteRecordFromSupabase('owners', 'id', ownerId, current.id).catch(() => {});
    this.syncCarStatsFromRecords(target.carKenteken);
    return true;
  },

  deleteOwnPhoto(photoId: string): boolean {
    const current = this.getCurrentUser();
    if (!current) return false;
    const all = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
    const target = all.find((p) => p.id === photoId);
    if (
      !target ||
      !matchesUserIdentity(target.userId, target.userEmail, target.toegevoegdDoor, current)
    ) {
      return false;
    }
    safeSet(
      STORAGE_KEYS.PHOTOS,
      all.filter((p) => p.id !== photoId)
    );
    deleteRecordFromSupabase('photos', 'id', photoId, current.id).catch(() => {});
    this.syncCarStatsFromRecords(target.carKenteken);
    return true;
  },

  deleteOwnStory(storyId: string): boolean {
    const current = this.getCurrentUser();
    if (!current) return false;
    const all = safeGet<VerhaalRecord[]>(STORAGE_KEYS.STORIES, INITIAL_STORIES);
    const target = all.find((s) => s.id === storyId);
    if (!target || !matchesUserIdentity(target.userId, target.userEmail, target.auteur, current)) {
      return false;
    }
    safeSet(
      STORAGE_KEYS.STORIES,
      all.filter((s) => s.id !== storyId)
    );
    deleteRecordFromSupabase('stories', 'id', storyId, current.id).catch(() => {});
    this.syncCarStatsFromRecords(target.carKenteken);
    return true;
  },

  deleteOwnMaintenance(maintId: string): boolean {
    const current = this.getCurrentUser();
    if (!current) return false;
    const all = safeGet<OnderhoudRecord[]>(STORAGE_KEYS.MAINTENANCE, INITIAL_MAINTENANCE);
    const target = all.find((m) => m.id === maintId);
    if (
      !target ||
      !matchesUserIdentity(target.userId, target.userEmail, target.toegevoegdDoor, current)
    ) {
      return false;
    }
    safeSet(
      STORAGE_KEYS.MAINTENANCE,
      all.filter((m) => m.id !== maintId)
    );
    deleteRecordFromSupabase('maintenance', 'id', maintId, current.id).catch(() => {});
    this.syncCarStatsFromRecords(target.carKenteken);
    return true;
  },

  async deleteMyAccount(removeContributions: boolean): Promise<{ ok: boolean; error?: string }> {
    const current = this.getCurrentUser();
    if (!current) return { ok: false, error: 'Niet ingelogd.' };

    if (isSupabaseConfigured) {
      const sbRes = await deleteOwnAccountInSupabase(removeContributions, current.id);
      if (!sbRes.ok) {
        return sbRes;
      }
    }

    if (removeContributions) {
      const affectedPlates = new Set<string>();
      const owners = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);
      safeSetSilent(
        STORAGE_KEYS.OWNERS,
        owners.filter((o) => {
          const mine = matchesUserIdentity(o.userId, o.userEmail, o.naam, current);
          if (mine) affectedPlates.add(cleanKenteken(o.carKenteken));
          return !mine;
        })
      );

      const photos = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
      safeSetSilent(
        STORAGE_KEYS.PHOTOS,
        photos.filter((p) => {
          const mine = matchesUserIdentity(p.userId, p.userEmail, p.toegevoegdDoor, current);
          if (mine) affectedPlates.add(cleanKenteken(p.carKenteken));
          return !mine;
        })
      );

      const stories = safeGet<VerhaalRecord[]>(STORAGE_KEYS.STORIES, INITIAL_STORIES);
      safeSetSilent(
        STORAGE_KEYS.STORIES,
        stories.filter((s) => {
          const mine = matchesUserIdentity(s.userId, s.userEmail, s.auteur, current);
          if (mine) affectedPlates.add(cleanKenteken(s.carKenteken));
          return !mine;
        })
      );

      const maint = safeGet<OnderhoudRecord[]>(STORAGE_KEYS.MAINTENANCE, INITIAL_MAINTENANCE);
      safeSetSilent(
        STORAGE_KEYS.MAINTENANCE,
        maint.filter((m) => {
          const mine = matchesUserIdentity(m.userId, m.userEmail, m.toegevoegdDoor, current);
          if (mine) affectedPlates.add(cleanKenteken(m.carKenteken));
          return !mine;
        })
      );

      const projects = safeGet<ProjectMelding[]>(STORAGE_KEYS.PROJECTS, []);
      safeSetSilent(
        STORAGE_KEYS.PROJECTS,
        projects.filter((pr) => !matchesUserIdentity(pr.userId, pr.userEmail, pr.gemeldDoor, current))
      );

      for (const plate of affectedPlates) {
        this.syncCarStatsFromRecords(plate);
      }
    }

    const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
    if (accounts.length > 0) {
      safeSetSilent(
        STORAGE_KEYS.ACCOUNTS,
        accounts.filter(
          (a) =>
            a.id !== current.id &&
            (!current.email || normalizeEmail(a.email) !== normalizeEmail(current.email))
        )
      );
    }

    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      localStorage.removeItem(STORAGE_KEYS.CLOUD_PROFILE);
      localStorage.removeItem(STORAGE_KEYS.READ_NOTIF_IDS);
      window.dispatchEvent(new Event('p80legacy_storage_updated'));
    } else {
      inMemoryNodeStore.delete(STORAGE_KEYS.SESSION);
      inMemoryNodeStore.delete(STORAGE_KEYS.CLOUD_PROFILE);
    }

    return { ok: true };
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

    const myClaims = allOwners.filter((o) =>
      matchesUserIdentity(o.userId, o.userEmail, o.naam, current)
    );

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

    const myPhotos = allPhotos.filter((p) =>
      matchesUserIdentity(p.userId, p.userEmail, p.toegevoegdDoor, current)
    );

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

    const myStories = allStories.filter((s) =>
      matchesUserIdentity(s.userId, s.userEmail, s.auteur, current)
    );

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

    const myMaint = allMaint.filter((m) =>
      matchesUserIdentity(m.userId, m.userEmail, m.toegevoegdDoor, current)
    );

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
    const readIds = safeGet<string[]>(STORAGE_KEYS.READ_NOTIF_IDS, []);
    const nextReadIds = Array.from(new Set([...readIds, id]));
    safeSetSilent(STORAGE_KEYS.READ_NOTIF_IDS, nextReadIds);

    const notifs = safeGet<Melding[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    const updated = notifs.map((n) => (n.id === id ? { ...n, gelezen: true } : n));
    safeSet(STORAGE_KEYS.NOTIFICATIONS, updated);

    const current = this.getCurrentUser();
    if (current) {
      syncProfileToSupabase(current, nextReadIds).catch(() => {});
    }
  },

  markAllNotificationsRead(): void {
    const notifs = safeGet<Melding[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    const current = this.getCurrentUser();
    const inboxIds = (current?.persoonlijkeBerichten || []).map((m) => m.id);
    const readIds = safeGet<string[]>(STORAGE_KEYS.READ_NOTIF_IDS, []);
    const nextReadIds = Array.from(
      new Set([...readIds, ...notifs.map((n) => n.id), ...inboxIds])
    );
    safeSetSilent(STORAGE_KEYS.READ_NOTIF_IDS, nextReadIds);

    const updated = notifs.map((n) => ({ ...n, gelezen: true }));
    safeSet(STORAGE_KEYS.NOTIFICATIONS, updated);

    if (current) {
      syncProfileToSupabase(current, nextReadIds).catch(() => {});
    }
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
    assertAuthenticatedInBrowser(currentUser);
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
      tijdperk: `${data.jaar} - Gebruikersfoto`,
    };
    safeSet(STORAGE_KEYS.PHOTOS, [newPhoto, ...photos]);
    syncPhotoToSupabase(newPhoto).catch(() => {});

    const existingCar = this.getCar(data.kenteken);
    if (existingCar && (!existingCar.heroImage || existingCar.isRdwRegisterOnly)) {
      this.saveCar({
        ...existingCar,
        heroImage: existingCar.heroImage || data.url,
        isRdwRegisterOnly: false,
      });
    }

    this.recalculateCarStats(data.kenteken, { foto: 1 });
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
    assertAuthenticatedInBrowser(currentUser);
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
      toegevoegdDoor: auteur,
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
      auteur,
      auteurRol: 'Geverifieerde eigenaar',
      badge: data.onderdeel,
      kilometerstand: data.kilometerstand,
    };
    safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);
    syncTimelineEventToSupabase(newEvent).catch(() => {});

    this.recalculateCarStats(data.kenteken, { onderhoud: 1, doc: data.heeftFactuur ? 1 : 0 });
    this.addNotification({
      kenteken: data.kenteken,
      titel: 'Nieuw onderhoud geregistreerd',
      bericht: `${auteur} heeft onderhoud geregistreerd aan ${data.onderdeel}.`,
      type: 'onderhoud',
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
    const currentUser = this.getCurrentUser();
    assertAuthenticatedInBrowser(currentUser);
    const auteur = currentUser?.naam || data.auteur;
    const mods = safeGet<ModificatieRecord[]>(STORAGE_KEYS.MODS, INITIAL_MODS);
    const record: ModificatieRecord = {
      id: `mod-${Date.now()}`,
      carKenteken: data.kenteken,
      userId: currentUser?.id,
      userEmail: currentUser?.email,
      datum: data.datum,
      categorie: data.categorie,
      titel: data.titel,
      omschrijving: data.omschrijving,
      toegevoegdDoor: auteur,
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
      auteur,
      badge: data.categorie,
    };
    safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);
    syncTimelineEventToSupabase(newEvent).catch(() => {});

    this.recalculateCarStats(data.kenteken, { mod: 1 });
    this.addNotification({
      kenteken: data.kenteken,
      titel: 'Modificatie toegevoegd',
      bericht: `${auteur} heeft een modificatie (${data.categorie}) toegevoegd.`,
      type: 'bijdrage',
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
    const currentUser = this.getCurrentUser();
    assertAuthenticatedInBrowser(currentUser);
    const auteur = currentUser?.naam || data.auteur;
    const damages = safeGet<SchadeRecord[]>(STORAGE_KEYS.DAMAGES, INITIAL_DAMAGES);
    const record: SchadeRecord = {
      id: `dmg-${Date.now()}`,
      carKenteken: data.kenteken,
      userId: currentUser?.id,
      userEmail: currentUser?.email,
      datum: data.datum,
      omschrijving: data.omschrijving,
      herstelstatus: data.herstelstatus,
      toegevoegdDoor: auteur,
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
      auteur,
      badge: 'Schade',
    };
    safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);
    syncTimelineEventToSupabase(newEvent).catch(() => {});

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
    assertAuthenticatedInBrowser(currentUser);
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
      auteur,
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
      auteur,
      badge: 'Herinnering',
    };
    safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);
    syncTimelineEventToSupabase(newEvent).catch(() => {});

    this.recalculateCarStats(data.kenteken, { verhaal: 1 });
    this.addNotification({
      kenteken: data.kenteken,
      titel: 'Nieuw verhaal gedeeld',
      bericht: `${auteur} heeft een persoonlijk verhaal geplaatst: "${data.titel}".`,
      type: 'bijdrage',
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
        nextKleur = formatP80ColorDisplay(chosen);
        nextKleurcode = chosen.hex;
        nextP80Code = chosen.code;
        nextRdwKleur = chosen.rdwKleur;
      }
    } else if (specs.colorMode === 'custom') {
      const rk: RdwColor =
        specs.customRdwKleur && specs.customRdwKleur in RDW_KLEUREN
          ? specs.customRdwKleur
          : (existingCar.rdwKleur as RdwColor) || 'DIVERSEN';
      nextKleur = formatVerifiedColorDisplay(
        specs.customKleurNaam?.trim() || existingCar.kleur,
        undefined,
        true
      );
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
    const nextCilinders =
      specs.aantalCilinders && specs.aantalCilinders > 0
        ? specs.aantalCilinders
        : existingCar.rdwGegevens.aantalCilinders;
    if (nextCc !== existingCar.rdwGegevens.cilinderinhoud) {
      changes.push(`Cilinderinhoud: ${nextCc}`);
    }
    if (nextCilinders !== existingCar.rdwGegevens.aantalCilinders) {
      changes.push(`Cilinders: ${nextCilinders}`);
    }
    if (nextPk !== existingCar.rdwGegevens.vermogenPk && nextPk > 0) {
      changes.push(`Vermogen: ${nextPk} pk`);
    }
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
        aantalCilinders: nextCilinders,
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
      syncTimelineEventToSupabase(ev).catch(() => {});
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
    verificatieNiveau?: VerificationLevel;
    bewijsOmschrijving?: string;
    p80KleurCode?: string;
    specsDraft?: VehicleSpecsDraft;
  }): void {
    const clean = cleanKenteken(data.kenteken);
    const owners = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);

    const resolvedLevel: VerificationLevel = data.verificatieNiveau || 3;
    const labels: Record<VerificationLevel, EigenaarRecord['verificatieLabel']> = {
      1: 'Niet bevestigd',
      2: 'Community bevestigd',
      3: 'Geverifieerd',
    };

    const resolvedSlotType: OwnerSlotType =
      data.slotType || (data.isHuidig ? 'huidig' : 'tussenliggend');

    const currentUser = this.getCurrentUser();
    assertAuthenticatedInBrowser(currentUser);
    const resolvedOwnerName = data.naam.trim() || currentUser?.naam || 'Eigenaar';

    // Voorkom dubbele claims wanneer hetzelfde lid dezelfde bezitsperiode of dezelfde startdatum
    // corrigeert van 'voormalige eigenaar' naar 'huidige eigenaar'
    const normPeriode = data.periode.trim().toLowerCase();
    const extractStartToken = (p: string) => {
      const m = p.trim().match(/^(\d{2}-\d{2}-\d{4}|\d{4})/);
      return m ? m[1] : '';
    };
    const newStartToken = extractStartToken(data.periode);

    const existingDuplicate = owners.find((o) => {
      if (cleanKenteken(o.carKenteken) !== clean) return false;
      const isSameOwner =
        (currentUser && matchesUserIdentity(o.userId, o.userEmail, o.naam, currentUser)) ||
        formatPublicAuthorName(o.naam).toLowerCase() ===
          formatPublicAuthorName(resolvedOwnerName).toLowerCase();
      if (!isSameOwner) return false;
      if (o.isHuidig && data.isHuidig) return true;
      if (o.slotType && o.slotType === resolvedSlotType && resolvedSlotType !== 'tussenliggend') {
        return true;
      }
      if (o.periode.trim().toLowerCase() === normPeriode) return true;
      const oldStartToken = extractStartToken(o.periode);
      return Boolean(newStartToken && oldStartToken && newStartToken === oldStartToken);
    });

    // Deterministisch ID op basis van kenteken + eigenaar + rol zodat gelijktijdige acties
    // (zoals snel achter elkaar Claimen + Projectauto melden) in Supabase altijd naar dezelfde rij upserten!
    const actorSlug = (
      currentUser?.id ||
      (currentUser?.email ? normalizeEmail(currentUser.email) : '') ||
      formatPublicAuthorName(resolvedOwnerName)
    )
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 24) || 'lid';

    const deterministicId =
      resolvedSlotType === 'tussenliggend'
        ? `owner-${clean}-${actorSlug}-tussen-${(newStartToken || 'p').replace(/[^a-z0-9]/gi, '')}`
        : `owner-${clean}-${actorSlug}-${resolvedSlotType}`;

    const newOwner: EigenaarRecord = {
      id: existingDuplicate ? existingDuplicate.id : deterministicId,
      carKenteken: data.kenteken,
      userId: currentUser?.id || existingDuplicate?.userId,
      userEmail: currentUser?.email
        ? normalizeEmail(currentUser.email)
        : existingDuplicate?.userEmail,
      naam: resolvedOwnerName,
      periode: data.periode,
      isHuidig: data.isHuidig,
      slotType: resolvedSlotType,
      verificatieNiveau: resolvedLevel,
      verificatieLabel: labels[resolvedLevel],
      bijdragenAantal: existingDuplicate?.bijdragenAantal || 1,
      opmerking:
        data.bewijsOmschrijving ||
        existingDuplicate?.opmerking ||
        (resolvedSlotType === 'eerste_nl'
          ? '1e Nederlandse eigenaar geregistreerd'
          : data.isHuidig
          ? 'Huidige eigenaar geregistreerd'
          : 'Voormalige eigenaar geregistreerd'),
    };

    // Als er een nieuwe huidige eigenaar geclaimd wordt, zet eerdere isHuidig van andere eigenaren op false
    const demotedOwners: EigenaarRecord[] = [];
    const remainingExisting = owners
      .filter((o) => o.id !== newOwner.id)
      .map((o) => {
        if (cleanKenteken(o.carKenteken) !== clean) return o;
        if (data.isHuidig && o.isHuidig) {
          const demoted: EigenaarRecord = {
            ...o,
            isHuidig: false,
            slotType: o.slotType === 'huidig' ? 'tussenliggend' : o.slotType,
          };
          demotedOwners.push(demoted);
          return demoted;
        }
        return o;
      });

    recentLocalOwnerWrites.set(newOwner.id, Date.now());
    safeSet(STORAGE_KEYS.OWNERS, [newOwner, ...remainingExisting]);
    syncOwnerToSupabase(newOwner).catch(() => {});
    for (const d of demotedOwners) {
      syncOwnerToSupabase(d).catch(() => {});
    }

    if (data.specsDraft) {
      this.updateCarSpecs(clean, data.specsDraft, data.naam, false);
    } else {
      const chosenP80Color = data.p80KleurCode ? getP80ColorByCode(data.p80KleurCode) : undefined;
      const existingCar = this.getCar(clean);
      if (existingCar) {
        if (chosenP80Color) {
          this.saveCar({
            ...existingCar,
            kleur: formatP80ColorDisplay(chosenP80Color),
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

    if (!existingDuplicate) {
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

      const cleanOwnerNote = data.bewijsOmschrijving?.trim();
      const newEvent: TimelineEvent = {
        id: `tl-${Date.now()}`,
        carKenteken: data.kenteken,
        jaar: eventYear,
        datum: `${data.periode}`,
        type: 'eigenaar',
        titel: `Eigenaar: ${formatPublicAuthorName(data.naam)} · ${roleLabel}`,
        omschrijving: cleanOwnerNote
          ? `Bezitsperiode: ${data.periode} · ${cleanOwnerNote}`
          : `Bezitsperiode: ${data.periode}`,
        auteur: formatPublicAuthorName(data.naam),
        badge: 'Eigendom',
      };
      safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);
      syncTimelineEventToSupabase(newEvent).catch(() => {});

      this.recalculateCarStats(data.kenteken, { eigenaar: 1 });
      this.addNotification({
        kenteken: data.kenteken,
        titel: 'Nieuwe eigendomsclaim ingediend',
        bericht: `${data.naam} heeft eigenaarschap geclaimd voor de periode ${data.periode}.`,
        type: 'claim',
      });
    }
  },

  recalculateCarStats(
    kenteken: string,
    inc: {
      foto?: number;
      onderhoud?: number;
      mod?: number;
      verhaal?: number;
      doc?: number;
      eigenaar?: number;
    }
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

    if (inc.foto || inc.onderhoud || inc.verhaal || inc.eigenaar) {
      const profile = this.getCurrentUser();
      if (profile) {
        this.updateUserProfile({
          fotosToegevoegd: profile.fotosToegevoegd,
          onderhoudsActies: profile.onderhoudsActies,
          verhalenGeschreven: profile.verhalenGeschreven,
          volvosGehad: profile.volvosGehad,
        });
      }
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

  isAdminServiceRoleConfigured(): boolean | null {
    return inMemoryAdminServiceRoleConfigured;
  },

  clearAdminMemoryCache(): void {
    inMemoryAdminMembers = null;
    inMemoryAdminIdentityMap = {};
  },

  getAllMembers(): AdminMemberRecord[] {
    const cloudMembers =
      inMemoryAdminMembers !== null
        ? inMemoryAdminMembers
        : safeGet<AdminMemberRecord[]>(STORAGE_KEYS.MEMBERS, []);
    const localAccounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);

    const byKey = new Map<string, AdminMemberRecord>();
    for (const m of cloudMembers) {
      const key = m.email ? normalizeEmail(m.email) : m.id;
      if (key) byKey.set(key, m);
    }
    for (const acc of localAccounts) {
      const key = acc.email ? normalizeEmail(acc.email) : acc.id;
      if (key && !byKey.has(key)) {
        byKey.set(key, {
          id: acc.id,
          email: normalizeEmail(acc.email),
          naam: acc.profile.naam,
          rol: acc.profile.rol,
          lidSinds: acc.profile.lidSinds,
          gevolgdeKentekens: acc.profile.gevolgdeKentekens || [],
          createdAt: '',
        });
      }
    }

    // Neem ook eventuele eerdere bijdragers met bekend e-mailadres mee
    const registerFallbackContributor = (
      userId: string | undefined,
      userEmail: string | undefined,
      naam: string
    ) => {
      if (!userEmail) return;
      const norm = normalizeEmail(userEmail);
      if (norm && !byKey.has(norm)) {
        byKey.set(norm, {
          id: userId || norm,
          email: norm,
          naam: naam || norm.split('@')[0],
          rol: 'Lid',
          lidSinds: String(new Date().getFullYear()),
          gevolgdeKentekens: [],
          createdAt: '',
        });
      }
    };

    for (const o of this.getAllOwners()) {
      registerFallbackContributor(o.userId, o.userEmail, o.naam);
    }
    for (const p of this.getAllPhotos()) {
      registerFallbackContributor(p.userId, p.userEmail, p.toegevoegdDoor);
    }
    for (const s of this.getAllStories()) {
      registerFallbackContributor(s.userId, s.userEmail, s.auteur);
    }
    for (const m of this.getAllMaintenance()) {
      registerFallbackContributor(m.userId, m.userEmail, m.toegevoegdDoor);
    }
    for (const pr of this.getAllProjects()) {
      registerFallbackContributor(pr.userId, pr.userEmail, pr.gemeldDoor);
    }

    return Array.from(byKey.values());
  },

  async refreshMembers(): Promise<void> {
    if (!isSupabaseConfigured || typeof window === 'undefined') return;

    try {
      const res = await fetch('/api/admin/data', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as {
          serviceRoleConfigured?: boolean;
          members?: AdminMemberRecord[];
          identityByRecordId?: Record<
            string,
            { userId?: string; userEmail?: string; fullName?: string }
          >;
        };
        inMemoryAdminServiceRoleConfigured = Boolean(data.serviceRoleConfigured);

        if (data.serviceRoleConfigured && Array.isArray(data.members)) {
          inMemoryAdminMembers = data.members;
          inMemoryAdminIdentityMap = data.identityByRecordId || {};
          try {
            localStorage.removeItem(STORAGE_KEYS.MEMBERS);
          } catch {
            // ignore
          }
          window.dispatchEvent(new Event('p80legacy_storage_updated'));
          return;
        }
      }
    } catch {
      // fallback naar client query zolang SUPABASE_SERVICE_ROLE_KEY nog niet ingesteld is
    }

    const members = await fetchAllMembersFromSupabase();
    if (members !== null) {
      inMemoryAdminMembers = members;
      window.dispatchEvent(new Event('p80legacy_storage_updated'));
    }
  },

  updateMemberRole(memberId: string, email: string, rol: UserRole): void {
    const normEmail = email ? normalizeEmail(email) : '';
    if (inMemoryAdminMembers) {
      inMemoryAdminMembers = inMemoryAdminMembers.map((m) =>
        (memberId && m.id === memberId) || (normEmail && normalizeEmail(m.email) === normEmail)
          ? { ...m, rol }
          : m
      );
    }
    const existing = safeGet<AdminMemberRecord[]>(STORAGE_KEYS.MEMBERS, []);
    if (existing.length > 0) {
      const next = existing.map((m) => {
        if (
          (memberId && m.id === memberId) ||
          (normEmail && normalizeEmail(m.email) === normEmail)
        ) {
          return { ...m, rol };
        }
        return m;
      });
      safeSetSilent(STORAGE_KEYS.MEMBERS, next);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('p80legacy_storage_updated'));
    }

    // Werk ook actieve sessie bij indien de beheerder zijn eigen rol aanpast
    const current = this.getCurrentUser();
    if (
      current &&
      ((memberId && current.id === memberId) ||
        (normEmail && current.email && normalizeEmail(current.email) === normEmail))
    ) {
      this.updateUserProfile({ rol });
    }

    adminServerMutate({
      action: 'update',
      table: 'profiles',
      payload: { rol },
      matchColumn: memberId && memberId.includes('-') ? 'id' : 'email',
      matchValue: memberId && memberId.includes('-') ? memberId : normEmail,
    })
      .then((handled) => {
        if (!handled) {
          return updateMemberRoleInSupabase(memberId, normEmail, rol);
        }
      })
      .catch(() => {});
  },

  async adminUpdateMemberAccount(input: {
    memberId: string;
    oldEmail: string;
    newEmail: string;
    newNaam: string;
    newPassword?: string;
  }): Promise<{ ok: boolean; error?: string; email?: string; naam?: string }> {
    const normNewEmail = normalizeEmail(input.newEmail);
    const normOldEmail = normalizeEmail(input.oldEmail || '');
    const trimmedNaam = input.newNaam.trim();

    if (!normNewEmail || !normNewEmail.includes('@') || !normNewEmail.includes('.')) {
      return { ok: false, error: 'Vul een geldig e-mailadres in.' };
    }
    if (trimmedNaam.length < 2) {
      return { ok: false, error: 'Vul een naam van minimaal 2 tekens in.' };
    }
    if (input.newPassword && input.newPassword.length < 6) {
      return { ok: false, error: 'Een nieuw wachtwoord moet minimaal 6 tekens bevatten.' };
    }

    if (isSupabaseConfigured && typeof window !== 'undefined') {
      try {
        const res = await fetch('/api/admin/data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update_member',
            memberId: input.memberId,
            oldEmail: normOldEmail,
            newEmail: normNewEmail,
            newNaam: trimmedNaam,
            newPassword: input.newPassword || undefined,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          serviceRoleConfigured?: boolean;
        };
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            error: data.error || 'Bijwerken van account mislukt.',
          };
        }
      } catch {
        return { ok: false, error: 'Netwerkfout bij communicatie met beheerserver.' };
      }
    }

    // Werk in-memory & lokale lijsten direct bij
    if (inMemoryAdminMembers) {
      inMemoryAdminMembers = inMemoryAdminMembers.map((m) =>
        (input.memberId && m.id === input.memberId) ||
        (normOldEmail && normalizeEmail(m.email) === normOldEmail)
          ? { ...m, email: normNewEmail, naam: trimmedNaam }
          : m
      );
    }

    const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
    if (accounts.length > 0) {
      const conflict = accounts.find(
        (a) =>
          a.id !== input.memberId &&
          normalizeEmail(a.email) !== normOldEmail &&
          normalizeEmail(a.email) === normNewEmail
      );
      if (conflict) {
        return { ok: false, error: 'Er bestaat al een ander account met dit e-mailadres.' };
      }
      safeSetSilent(
        STORAGE_KEYS.ACCOUNTS,
        accounts.map((a) =>
          a.id === input.memberId || normalizeEmail(a.email) === normOldEmail
            ? {
                ...a,
                email: normNewEmail,
                profile: { ...a.profile, email: normNewEmail, naam: trimmedNaam },
              }
            : a
        )
      );
    }

    const updateEmailOnRecords = <T extends { userId?: string; userEmail?: string }>(list: T[]) =>
      list.map((r) =>
        (input.memberId && r.userId === input.memberId) ||
        (normOldEmail && r.userEmail && normalizeEmail(r.userEmail) === normOldEmail)
          ? { ...r, userEmail: normNewEmail }
          : r
      );

    safeSetSilent(STORAGE_KEYS.OWNERS, updateEmailOnRecords(this.getAllOwners()));
    safeSetSilent(STORAGE_KEYS.PHOTOS, updateEmailOnRecords(this.getAllPhotos()));
    safeSetSilent(STORAGE_KEYS.STORIES, updateEmailOnRecords(this.getAllStories()));
    safeSetSilent(STORAGE_KEYS.MAINTENANCE, updateEmailOnRecords(this.getAllMaintenance()));
    safeSetSilent(STORAGE_KEYS.MODS, updateEmailOnRecords(this.getAllMods()));
    safeSetSilent(STORAGE_KEYS.DAMAGES, updateEmailOnRecords(this.getAllDamages()));

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('p80legacy_storage_updated'));
    }

    return { ok: true, email: normNewEmail, naam: trimmedNaam };
  },

  async updateMyEmail(
    newEmailInput: string,
    currentPasswordInput: string
  ): Promise<{ ok: boolean; error?: string }> {
    const current = this.getCurrentUser();
    if (!current) {
      return { ok: false, error: 'Log eerst in om je e-mailadres te wijzigen.' };
    }
    const normNewEmail = normalizeEmail(newEmailInput);
    const normOldEmail = normalizeEmail(current.email || '');

    if (!normNewEmail || !normNewEmail.includes('@') || !normNewEmail.includes('.')) {
      return { ok: false, error: 'Vul een geldig nieuw e-mailadres in.' };
    }
    if (!currentPasswordInput || !currentPasswordInput.trim()) {
      return {
        ok: false,
        error: 'Vul je huidige wachtwoord in ter bevestiging van de wijziging.',
      };
    }
    if (normNewEmail === normOldEmail) {
      return { ok: true };
    }

    if (isSupabaseConfigured && typeof window !== 'undefined') {
      const token = await getSupabaseAccessToken();
      if (!token) {
        return { ok: false, error: 'Sessie verlopen. Log opnieuw in.' };
      }
      try {
        const res = await fetch('/api/account/email', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            newEmail: normNewEmail,
            currentPassword: currentPasswordInput,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Kon e-mailadres niet bijwerken.' };
        }
        await refreshSupabaseAuthSession();
      } catch {
        return { ok: false, error: 'Netwerkfout bij het bijwerken van je e-mailadres.' };
      }
    } else {
      const accounts = safeGet<StoredAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
      const myAcc = accounts.find((a) => a.id === current.id);
      if (myAcc) {
        const { hashPasswordWithSalt } = await import('../utils/userAuth.ts');
        const candidateHash = await hashPasswordWithSalt(currentPasswordInput, myAcc.passwordSalt);
        if (candidateHash !== myAcc.passwordHash) {
          return { ok: false, error: 'Het ingevoerde huidige wachtwoord is onjuist.' };
        }
      }
      if (accounts.some((a) => a.id !== current.id && normalizeEmail(a.email) === normNewEmail)) {
        return { ok: false, error: 'Er bestaat al een ander account met dit e-mailadres.' };
      }
      safeSetSilent(
        STORAGE_KEYS.ACCOUNTS,
        accounts.map((a) =>
          a.id === current.id || normalizeEmail(a.email) === normOldEmail
            ? { ...a, email: normNewEmail, profile: { ...a.profile, email: normNewEmail } }
            : a
        )
      );
    }

    safeSetSilent<ActiveUserSession>(STORAGE_KEYS.SESSION, {
      accountId: current.id,
      email: normNewEmail,
    });
    this.updateUserProfile({ email: normNewEmail });
    return { ok: true };
  },

  linkContributionToAccount(
    kind: 'foto' | 'verhaal' | 'onderhoud' | 'modificatie' | 'schade',
    id: string,
    emailInput: string,
    naamInput?: string
  ): { ok: boolean; error?: string; linkedEmail?: string } {
    const normEmail = normalizeEmail(emailInput);
    if (!normEmail || !normEmail.includes('@') || !normEmail.includes('.')) {
      return { ok: false, error: 'Vul een geldig e-mailadres in.' };
    }

    const matchedMember = this.getAllMembers().find(
      (m) => m.email && normalizeEmail(m.email) === normEmail
    );
    const resolvedName = (naamInput && naamInput.trim()) || matchedMember?.naam || normEmail.split('@')[0];

    if (kind === 'foto') {
      const all = this.getAllPhotos();
      const target = all.find((p) => p.id === id);
      if (!target) return { ok: false, error: 'Foto niet gevonden.' };
      const updated: FotoItem = {
        ...target,
        userId: matchedMember?.id || undefined,
        userEmail: normEmail,
        toegevoegdDoor: resolvedName,
      };
      safeSet(
        STORAGE_KEYS.PHOTOS,
        all.map((p) => (p.id === id ? updated : p))
      );
      syncPhotoToSupabase(updated).catch(() => {});
      return { ok: true, linkedEmail: normEmail };
    }

    if (kind === 'verhaal') {
      const all = this.getAllStories();
      const target = all.find((s) => s.id === id);
      if (!target) return { ok: false, error: 'Verhaal niet gevonden.' };
      const updated: VerhaalRecord = {
        ...target,
        userId: matchedMember?.id || undefined,
        userEmail: normEmail,
        auteur: resolvedName,
      };
      safeSet(
        STORAGE_KEYS.STORIES,
        all.map((s) => (s.id === id ? updated : s))
      );
      syncStoryToSupabase(updated).catch(() => {});
      return { ok: true, linkedEmail: normEmail };
    }

    if (kind === 'onderhoud') {
      const all = this.getAllMaintenance();
      const target = all.find((m) => m.id === id);
      if (!target) return { ok: false, error: 'Onderhoud niet gevonden.' };
      const updated: OnderhoudRecord = {
        ...target,
        userId: matchedMember?.id || undefined,
        userEmail: normEmail,
        toegevoegdDoor: resolvedName,
      };
      safeSet(
        STORAGE_KEYS.MAINTENANCE,
        all.map((m) => (m.id === id ? updated : m))
      );
      syncMaintenanceToSupabase(updated).catch(() => {});
      return { ok: true, linkedEmail: normEmail };
    }

    if (kind === 'modificatie') {
      const all = this.getAllMods();
      const target = all.find((m) => m.id === id);
      if (!target) return { ok: false, error: 'Modificatie niet gevonden.' };
      const updated: ModificatieRecord = {
        ...target,
        userId: matchedMember?.id || undefined,
        userEmail: normEmail,
        toegevoegdDoor: resolvedName,
      };
      safeSet(
        STORAGE_KEYS.MODS,
        all.map((m) => (m.id === id ? updated : m))
      );
      syncModToSupabase(updated).catch(() => {});
      return { ok: true, linkedEmail: normEmail };
    }

    if (kind === 'schade') {
      const all = this.getAllDamages();
      const target = all.find((d) => d.id === id);
      if (!target) return { ok: false, error: 'Schaderegistratie niet gevonden.' };
      const updated: SchadeRecord = {
        ...target,
        userId: matchedMember?.id || undefined,
        userEmail: normEmail,
        toegevoegdDoor: resolvedName,
      };
      safeSet(
        STORAGE_KEYS.DAMAGES,
        all.map((d) => (d.id === id ? updated : d))
      );
      syncDamageToSupabase(updated).catch(() => {});
      return { ok: true, linkedEmail: normEmail };
    }

    return { ok: false, error: 'Onbekend type bijdrage.' };
  },

  getAllOwners(): EigenaarRecord[] {
    const raw = safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS);
    return raw.map((o) => {
      const idInfo = inMemoryAdminIdentityMap[o.id];
      if (!idInfo) return o;
      return {
        ...o,
        userId: o.userId || idInfo.userId,
        userEmail: o.userEmail || idInfo.userEmail,
        naam: idInfo.fullName || o.naam,
      };
    });
  },

  getAllPhotos(): FotoItem[] {
    const raw = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
    return raw.map((p) => {
      const idInfo = inMemoryAdminIdentityMap[p.id];
      if (!idInfo) return p;
      return {
        ...p,
        userId: p.userId || idInfo.userId,
        userEmail: p.userEmail || idInfo.userEmail,
        toegevoegdDoor: idInfo.fullName || p.toegevoegdDoor,
      };
    });
  },

  getAllMaintenance(): OnderhoudRecord[] {
    const raw = safeGet<OnderhoudRecord[]>(STORAGE_KEYS.MAINTENANCE, INITIAL_MAINTENANCE);
    return raw.map((m) => {
      const idInfo = inMemoryAdminIdentityMap[m.id];
      if (!idInfo) return m;
      return {
        ...m,
        userId: m.userId || idInfo.userId,
        userEmail: m.userEmail || idInfo.userEmail,
        toegevoegdDoor: idInfo.fullName || m.toegevoegdDoor,
      };
    });
  },

  getAllMods(): ModificatieRecord[] {
    const raw = safeGet<ModificatieRecord[]>(STORAGE_KEYS.MODS, INITIAL_MODS);
    return raw.map((m) => {
      const idInfo = inMemoryAdminIdentityMap[m.id];
      if (!idInfo) return m;
      return {
        ...m,
        userId: m.userId || idInfo.userId,
        userEmail: m.userEmail || idInfo.userEmail,
        toegevoegdDoor: idInfo.fullName || m.toegevoegdDoor,
      };
    });
  },

  getAllDamages(): SchadeRecord[] {
    const raw = safeGet<SchadeRecord[]>(STORAGE_KEYS.DAMAGES, INITIAL_DAMAGES);
    return raw.map((d) => {
      const idInfo = inMemoryAdminIdentityMap[d.id];
      if (!idInfo) return d;
      return {
        ...d,
        userId: d.userId || idInfo.userId,
        userEmail: d.userEmail || idInfo.userEmail,
        toegevoegdDoor: idInfo.fullName || d.toegevoegdDoor,
      };
    });
  },

  getAllStories(): VerhaalRecord[] {
    const raw = safeGet<VerhaalRecord[]>(STORAGE_KEYS.STORIES, INITIAL_STORIES);
    return raw.map((s) => {
      const idInfo = inMemoryAdminIdentityMap[s.id];
      if (!idInfo) return s;
      return {
        ...s,
        userId: s.userId || idInfo.userId,
        userEmail: s.userEmail || idInfo.userEmail,
        auteur: idInfo.fullName || s.auteur,
      };
    });
  },

  getAllTimeline(): TimelineEvent[] {
    return safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS).filter(
      (e) => e.type !== 'foto'
    );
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

  linkOwnerToAccount(
    ownerId: string,
    emailInput: string,
    naamInput?: string
  ): { ok: boolean; error?: string; linkedEmail?: string } {
    const normEmail = normalizeEmail(emailInput);
    if (!normEmail || !normEmail.includes('@') || !normEmail.includes('.')) {
      return { ok: false, error: 'Vul een geldig e-mailadres in.' };
    }

    const all = this.getAllOwners();
    const target = all.find((o) => o.id === ownerId);
    if (!target) {
      return { ok: false, error: 'Claim niet gevonden.' };
    }

    const matchedMember = this.getAllMembers().find(
      (m) => m.email && normalizeEmail(m.email) === normEmail
    );

    const updatedRecord: EigenaarRecord = {
      ...target,
      userId: matchedMember?.id || undefined,
      userEmail: normEmail,
      naam: naamInput && naamInput.trim() ? naamInput.trim() : target.naam,
    };

    const next = all.map((o) => (o.id === ownerId ? updatedRecord : o));
    safeSet(STORAGE_KEYS.OWNERS, next);
    syncOwnerToSupabase(updatedRecord).catch(() => {});

    return { ok: true, linkedEmail: normEmail };
  },

  assignCarOwnerByAdmin(data: {
    kenteken: string;
    email: string;
    naam: string;
    periode: string;
    isHuidig: boolean;
    slotType?: OwnerSlotType;
    verificatieNiveau?: VerificationLevel;
    opmerking?: string;
  }): { ok: boolean; error?: string; owner?: EigenaarRecord } {
    const clean = cleanKenteken(data.kenteken);
    const existingCar = this.getCar(clean);
    if (!existingCar) {
      return { ok: false, error: 'Auto niet gevonden in archief.' };
    }

    const normEmail = normalizeEmail(data.email);
    if (!normEmail || !normEmail.includes('@') || !normEmail.includes('.')) {
      return { ok: false, error: 'Vul een geldig e-mailadres in.' };
    }

    const matchedMember = this.getAllMembers().find(
      (m) => m.email && normalizeEmail(m.email) === normEmail
    );
    const resolvedName = data.naam.trim() || matchedMember?.naam || normEmail.split('@')[0];
    const niveau: VerificationLevel = data.verificatieNiveau || 3; // Standaard geverifieerd door admin
    const resolvedSlotType: OwnerSlotType =
      data.slotType || (data.isHuidig ? 'huidig' : 'tussenliggend');

    const labels: Record<VerificationLevel, EigenaarRecord['verificatieLabel']> = {
      1: 'Niet bevestigd',
      2: 'Community bevestigd',
      3: 'Geverifieerd',
    };

    const owners = this.getAllOwners();
    const demotedOwners: EigenaarRecord[] = [];
    const updatedExisting = owners.map((o) => {
      if (cleanKenteken(o.carKenteken) !== clean) return o;
      if (data.isHuidig && o.isHuidig) {
        const demoted: EigenaarRecord = {
          ...o,
          isHuidig: false,
          slotType: o.slotType === 'huidig' ? 'tussenliggend' : o.slotType,
        };
        demotedOwners.push(demoted);
        return demoted;
      }
      return o;
    });

    const newOwner: EigenaarRecord = {
      id: `owner-${Date.now()}`,
      carKenteken: existingCar.kenteken,
      userId: matchedMember?.id || undefined,
      userEmail: normEmail,
      naam: resolvedName,
      periode: data.periode.trim() || `${existingCar.bouwjaar} - heden`,
      isHuidig: data.isHuidig,
      slotType: resolvedSlotType,
      verificatieNiveau: niveau,
      verificatieLabel: labels[niveau],
      bijdragenAantal: 1,
      opmerking: data.opmerking?.trim() || 'Toegewezen door beheerder',
    };

    safeSet(STORAGE_KEYS.OWNERS, [newOwner, ...updatedExisting]);
    syncOwnerToSupabase(newOwner).catch(() => {});
    for (const d of demotedOwners) {
      syncOwnerToSupabase(d).catch(() => {});
    }

    // Activeer direct de autopagina en herbereken historie
    if (existingCar.isRdwRegisterOnly) {
      this.saveCar({ ...existingCar, isRdwRegisterOnly: false });
    }
    this.syncCarStatsFromRecords(clean);

    // Voeg toe aan tijdlijn
    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    const eventYear = parseInt(newOwner.periode.match(/\b(19\d{2}|20\d{2})\b/)?.[1] || '', 10) || existingCar.bouwjaar;
    const newEvent: TimelineEvent = {
      id: `tl-${Date.now()}`,
      carKenteken: existingCar.kenteken,
      jaar: eventYear,
      datum: newOwner.periode,
      type: 'eigenaar',
      titel: `Eigenaar: ${formatPublicAuthorName(newOwner.naam)}`,
      omschrijving: `Bezitsperiode: ${newOwner.periode}`,
      auteur: 'Beheerder',
      badge: 'Geverifieerd',
    };
    safeSet(STORAGE_KEYS.TIMELINE, [newEvent, ...timeline]);
    syncTimelineEventToSupabase(newEvent).catch(() => {});

    return { ok: true, owner: newOwner };
  },

  updateOwner(
    ownerId: string,
    patch: Partial<Pick<EigenaarRecord, 'naam' | 'periode' | 'isHuidig' | 'slotType' | 'opmerking'>>
  ): void {
    const all = this.getAllOwners();
    let updatedItem: EigenaarRecord | null = null;
    const next = all.map((o) => {
      if (o.id !== ownerId) return o;
      updatedItem = {
        ...o,
        ...patch,
      };
      return updatedItem;
    });
    safeSet(STORAGE_KEYS.OWNERS, next);
    if (updatedItem) {
      syncOwnerToSupabase(updatedItem).catch(() => {});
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
    let updatedItem: FotoItem | null = null;
    const next = all.map((p) => {
      if (p.id !== photoId) return p;
      updatedItem = {
        ...p,
        ...patch,
        tijdperk: patch.jaar ? `${patch.jaar} - Archiefbeeld` : p.tijdperk,
      };
      return updatedItem;
    });
    safeSet(STORAGE_KEYS.PHOTOS, next);
    if (updatedItem) {
      syncPhotoToSupabase(updatedItem).catch(() => {});
    }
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
    let updatedItem: VerhaalRecord | null = null;
    const next = all.map((s) => {
      if (s.id !== storyId) return s;
      updatedItem = { ...s, ...patch };
      return updatedItem;
    });
    safeSet(STORAGE_KEYS.STORIES, next);
    if (updatedItem) {
      syncStoryToSupabase(updatedItem).catch(() => {});
    }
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

  updateMaintenance(
    maintId: string,
    patch: Partial<
      Pick<
        OnderhoudRecord,
        'onderdeel' | 'datum' | 'kilometerstand' | 'omschrijving' | 'factuurReferentie'
      >
    >
  ): void {
    const all = this.getAllMaintenance();
    let updatedItem: OnderhoudRecord | null = null;
    const next = all.map((m) => {
      if (m.id !== maintId) return m;
      updatedItem = { ...m, ...patch };
      return updatedItem;
    });
    safeSet(STORAGE_KEYS.MAINTENANCE, next);
    if (updatedItem) {
      syncMaintenanceToSupabase(updatedItem).catch(() => {});
    }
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

  updateMod(
    modId: string,
    patch: Partial<Pick<ModificatieRecord, 'categorie' | 'titel' | 'datum' | 'omschrijving'>>
  ): void {
    const all = this.getAllMods();
    let updatedItem: ModificatieRecord | null = null;
    const next = all.map((m) => {
      if (m.id !== modId) return m;
      updatedItem = { ...m, ...patch };
      return updatedItem;
    });
    safeSet(STORAGE_KEYS.MODS, next);
    if (updatedItem) {
      syncModToSupabase(updatedItem).catch(() => {});
    }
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

  updateDamage(
    damageId: string,
    patch: Partial<Pick<SchadeRecord, 'herstelstatus' | 'datum' | 'omschrijving'>>
  ): void {
    const all = this.getAllDamages();
    let updatedItem: SchadeRecord | null = null;
    const next = all.map((d) => {
      if (d.id !== damageId) return d;
      updatedItem = { ...d, ...patch };
      return updatedItem;
    });
    safeSet(STORAGE_KEYS.DAMAGES, next);
    if (updatedItem) {
      syncDamageToSupabase(updatedItem).catch(() => {});
    }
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
    deleteRecordFromSupabase('timeline_events', 'id', eventId).catch(() => {});
  },

  deleteNotification(notificationId: string): void {
    const all = safeGet<Melding[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    safeSet(
      STORAGE_KEYS.NOTIFICATIONS,
      all.filter((n) => n.id !== notificationId)
    );
    deleteRecordFromSupabase('notifications', 'id', notificationId).catch(() => {});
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
    const registerPlates = new Set(getCompleteSurvivalRegister().map((c) => c.cleanKenteken));
    const allCars = this.getCars();

    let updatedCars: VolvoCar[];
    if (registerPlates.has(clean)) {
      updatedCars = allCars.map((c) => {
        if (c.cleanKenteken !== clean) return c;
        const archived = { ...c, isRdwRegisterOnly: true };
        syncCarToSupabase(archived).catch(() => {});
        return archived;
      });
    } else {
      updatedCars = allCars.filter((c) => c.cleanKenteken !== clean);
      deleteRecordFromSupabase('cars', 'clean_kenteken', clean).catch(() => {});
    }
    safeSet(STORAGE_KEYS.CARS, updatedCars);
  },

  /**
   * Verwijdert een auto én alle gekoppelde claims, foto's, verhalen, onderhoud,
   * modificaties, schades, tijdlijn-events en meldingen volledig uit de cloud en lokale opslag.
   */
  purgeCarCompletely(kenteken: string): void {
    const clean = cleanKenteken(kenteken);
    if (!clean) return;
    const matchPlate = (p?: string) => cleanKenteken(p || '') !== clean;

    safeSetSilent(
      STORAGE_KEYS.PHOTOS,
      safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS).filter((x) =>
        matchPlate(x.carKenteken)
      )
    );
    safeSetSilent(
      STORAGE_KEYS.OWNERS,
      safeGet<EigenaarRecord[]>(STORAGE_KEYS.OWNERS, INITIAL_OWNERS).filter((x) =>
        matchPlate(x.carKenteken)
      )
    );
    safeSetSilent(
      STORAGE_KEYS.TIMELINE,
      safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS).filter((x) =>
        matchPlate(x.carKenteken)
      )
    );
    safeSetSilent(
      STORAGE_KEYS.MAINTENANCE,
      safeGet<OnderhoudRecord[]>(STORAGE_KEYS.MAINTENANCE, INITIAL_MAINTENANCE).filter((x) =>
        matchPlate(x.carKenteken)
      )
    );
    safeSetSilent(
      STORAGE_KEYS.MODS,
      safeGet<ModificatieRecord[]>(STORAGE_KEYS.MODS, INITIAL_MODS).filter((x) =>
        matchPlate(x.carKenteken)
      )
    );
    safeSetSilent(
      STORAGE_KEYS.DAMAGES,
      safeGet<SchadeRecord[]>(STORAGE_KEYS.DAMAGES, INITIAL_DAMAGES).filter((x) =>
        matchPlate(x.carKenteken)
      )
    );
    safeSetSilent(
      STORAGE_KEYS.STORIES,
      safeGet<VerhaalRecord[]>(STORAGE_KEYS.STORIES, INITIAL_STORIES).filter((x) =>
        matchPlate(x.carKenteken)
      )
    );
    safeSetSilent(
      STORAGE_KEYS.SCRAPPED,
      safeGet<SloopMelding[]>(STORAGE_KEYS.SCRAPPED, []).filter((x) => matchPlate(x.cleanKenteken))
    );
    safeSetSilent(
      STORAGE_KEYS.PROJECTS,
      safeGet<ProjectMelding[]>(STORAGE_KEYS.PROJECTS, []).filter((x) =>
        matchPlate(x.cleanKenteken)
      )
    );
    safeSetSilent(
      STORAGE_KEYS.NOTIFICATIONS,
      safeGet<Melding[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS).filter((x) =>
        matchPlate(x.kenteken)
      )
    );
    safeSet(
      STORAGE_KEYS.CARS,
      safeGet<VolvoCar[]>(STORAGE_KEYS.CARS, INITIAL_CARS).filter((x) => x.cleanKenteken !== clean)
    );

    purgeCarFromSupabaseByAdmin(clean).catch(() => {});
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
    for (const c of payload.cars) syncCarToSupabase(c).catch(() => {});

    if (Array.isArray(payload.timeline)) {
      safeSet(STORAGE_KEYS.TIMELINE, payload.timeline);
      for (const e of payload.timeline) syncTimelineEventToSupabase(e).catch(() => {});
    }
    if (Array.isArray(payload.photos)) {
      safeSet(STORAGE_KEYS.PHOTOS, payload.photos);
      for (const p of payload.photos) syncPhotoToSupabase(p).catch(() => {});
    }
    if (Array.isArray(payload.owners)) {
      safeSet(STORAGE_KEYS.OWNERS, payload.owners);
      for (const o of payload.owners) syncOwnerToSupabase(o).catch(() => {});
    }
    if (Array.isArray(payload.maintenance)) {
      safeSet(STORAGE_KEYS.MAINTENANCE, payload.maintenance);
      for (const m of payload.maintenance) syncMaintenanceToSupabase(m).catch(() => {});
    }
    if (Array.isArray(payload.mods)) {
      safeSet(STORAGE_KEYS.MODS, payload.mods);
      for (const m of payload.mods) syncModToSupabase(m).catch(() => {});
    }
    if (Array.isArray(payload.damages)) {
      safeSet(STORAGE_KEYS.DAMAGES, payload.damages);
      for (const d of payload.damages) syncDamageToSupabase(d).catch(() => {});
    }
    if (Array.isArray(payload.stories)) {
      safeSet(STORAGE_KEYS.STORIES, payload.stories);
      for (const s of payload.stories) syncStoryToSupabase(s).catch(() => {});
    }
    if (Array.isArray(payload.scrapped)) {
      safeSet(STORAGE_KEYS.SCRAPPED, payload.scrapped);
      for (const s of payload.scrapped) syncScrappedToSupabase(s).catch(() => {});
    }
    if (Array.isArray(payload.projects)) {
      safeSet(STORAGE_KEYS.PROJECTS, payload.projects);
      for (const p of payload.projects) syncProjectToSupabase(p).catch(() => {});
    }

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
    const currentUser = this.getCurrentUser();
    assertAuthenticatedInBrowser(currentUser);
    const clean = cleanKenteken(data.kenteken);

    const scrapCheck = this.canReportScrapped(clean, data.wasApkGeldig);
    if (!scrapCheck.allowed) {
      if (scrapCheck.reason === 'project' && scrapCheck.project) {
        throw new Error(
          `Deze Volvo (${data.kenteken}) staat geregistreerd als actief project door ${scrapCheck.project.gemeldDoor}. Alleen de eigenaar van het project kan deze auto als gesloopt melden.`
        );
      }
      throw new Error(
        `Deze Volvo (${data.kenteken}) heeft volgens de RDW een geldige APK. Alleen de geregistreerde huidige eigenaar kan een auto met geldige APK als gesloopt of gedemonteerd afmelden.`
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
      verificatieStatus: 'geverifieerd',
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
      deleteRecordFromSupabase('project_vehicles', 'clean_kenteken', clean).catch(() => {});
    }

    // Voeg laatste hoofdstuk toe aan de tijdlijn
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
    deleteTimelineEventsByTypeFromSupabase(clean, 'sloop')
      .then(() => syncTimelineEventToSupabase(scrapEvent))
      .catch(() => {});

    this.addNotification({
      kenteken: formatted,
      titel: 'Sloopmelding geregistreerd',
      bericht: `${formatted} (Volvo ${data.model}) is gemeld als gesloopt (${data.reden}) en afgestreept uit het Overlevingsregister.`,
      type: 'sloop',
    });

    // Maak of activeer direct de autopagina in het archief
    const existingCar = this.getCar(clean);
    if (!existingCar) {
      const isEstate = data.model === '850' || data.model === 'V70';
      const isCoupe = data.model === 'C70';
      const inrichting = isEstate ? 'Stationwagen' : isCoupe ? 'Coupé' : 'Sedan';
      const cleanUitvoering = data.handelsbenaming
        ? data.handelsbenaming
            .replace(new RegExp(`^Volvo\\s+${data.model}\\s*`, 'i'), '')
            .trim() || data.model
        : `${data.model} (Historisch)`;

      const historicalCar: VolvoCar = {
        kenteken: formatted,
        cleanKenteken: clean,
        model: data.model,
        generatie: 'P80',
        uitvoering: cleanUitvoering,
        bouwjaar: data.bouwjaar || 1999,
        kleur: 'Onbekend · Historisch',
        kleurcode: '#6B7280',
        motor: 'P80 5-cilinder',
        motorType: 'Atmosferisch',
        aandrijving: 'FWD',
        brandstof: 'Benzine',
        transmissie: 'Niet geregistreerd',
        apkStatus: 'Gesloopt / Gedemonteerd',
        apkGeldigTot: `${data.jaar}0101`,
        apkIsGeldig: false,
        tellerstandOordeel: 'Geen oordeel',
        historieScore: 20,
        heroImage: data.bewijsFotoUrl || '',
        isRdwRegisterOnly: false,
        specsGeverifieerdDoorEigenaar: false,
        laatstBijgewerkt: 'Zojuist',
        statistieken: {
          bekendeEigenaren: 0,
          aantalFotos: data.bewijsFotoUrl ? 1 : 0,
          aantalOnderhoud: 0,
          aantalModificaties: 0,
          aantalVerhalen: 0,
          aantalDocumenten: 0,
        },
        volgersAantal: 0,
        rdwGegevens: {
          datumEersteToelating: `${data.bouwjaar || 1999}-01-01`,
          datumEersteTenaamstellingInNL: `${data.bouwjaar || 1999}-01-01`,
          aantalCilinders: 5,
          cilinderinhoud: '2435 cc',
          massaRijklaar: 1550,
          vermogenKw: 0,
          vermogenPk: 0,
          wielbasis: 266,
          inrichting,
          handelsbenaming: data.handelsbenaming || `VOLVO ${data.model}`,
          aantalDeuren: isCoupe ? 2 : 4,
        },
      };
      this.saveCar(historicalCar);
    } else {
      this.saveCar({
        ...existingCar,
        apkStatus: 'Gesloopt / Gedemonteerd',
        apkIsGeldig: false,
        isRdwRegisterOnly: false,
        heroImage: existingCar.heroImage || data.bewijsFotoUrl || '',
        laatstBijgewerkt: 'Zojuist',
      });
    }

    // Neem eventuele bewijsfoto automatisch op in de fotos-collectie
    if (data.bewijsFotoUrl) {
      const photos = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
      const photoItem: FotoItem = {
        id: `photo-scrap-${record.id}`,
        carKenteken: formatted,
        userId: currentUser?.id,
        userEmail: currentUser?.email,
        jaar: data.jaar,
        datum: data.datum,
        titel: `Sloop / Demontage: ${data.reden}`,
        omschrijving: data.toelichting || `Foto bij sloopmelding door ${record.gemeldDoor}`,
        url: data.bewijsFotoUrl,
        toegevoegdDoor: record.gemeldDoor,
        tijdperk: `${data.jaar} - Sloop / Demontage`,
      };
      safeSet(
        STORAGE_KEYS.PHOTOS,
        [photoItem, ...photos.filter((p) => p.url !== data.bewijsFotoUrl)]
      );
      syncPhotoToSupabase(photoItem).catch(() => {});
    }

    return record;
  },

  updateScrapped(
    scrappedId: string,
    patch: Partial<Pick<SloopMelding, 'reden' | 'jaar' | 'toelichting' | 'gemeldDoor'>>
  ): void {
    const all = this.getAllScrapped();
    let updatedItem: SloopMelding | null = null;
    const next = all.map((s) => {
      if (s.id !== scrappedId) return s;
      updatedItem = { ...s, ...patch, verificatieStatus: 'geverifieerd' };
      return updatedItem;
    });
    safeSet(STORAGE_KEYS.SCRAPPED, next);
    if (updatedItem) {
      syncScrappedToSupabase(updatedItem).catch(() => {});
    }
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
    const target = all.find((s) => s.id === idOrKenteken || s.cleanKenteken === cleanInput);
    if (!target) return;

    safeSet(
      STORAGE_KEYS.SCRAPPED,
      all.filter((s) => s.id !== target.id)
    );
    deleteRecordFromSupabase('scrapped_vehicles', 'clean_kenteken', target.cleanKenteken).catch(
      () => {}
    );

    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    safeSet(
      STORAGE_KEYS.TIMELINE,
      timeline.filter(
        (e) => !(cleanKenteken(e.carKenteken) === target.cleanKenteken && e.type === 'sloop')
      )
    );
    deleteTimelineEventsByTypeFromSupabase(target.cleanKenteken, 'sloop').catch(() => {});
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

  isCurrentCarOwner(kenteken: string): boolean {
    const clean = cleanKenteken(kenteken);
    const current = this.getCurrentUser();
    if (!current) return false;

    const owners = this.getOwners(clean);
    const curOwner = owners.find((o) => o.isHuidig);
    if (!curOwner) return false;

    return matchesUserIdentity(curOwner.userId, curOwner.userEmail, curOwner.naam, current);
  },

  isProjectOwner(kenteken: string): boolean {
    const project = this.getProjectRecord(kenteken);
    if (!project) return false;
    const current = this.getCurrentUser();
    if (!current) return false;

    return matchesUserIdentity(project.userId, project.userEmail, project.gemeldDoor, current);
  },

  canReportProject(kenteken: string): { allowed: boolean; ownerName?: string } {
    const clean = cleanKenteken(kenteken);
    const current = this.getCurrentUser();
    if (!current) return { allowed: false };

    const owners = this.getOwners(clean);
    const curOwner = owners.find((o) => o.isHuidig);
    if (!curOwner) {
      // Auto heeft nog geen geregistreerde eigenaar -> lid mag zichzelf als eigenaar registreren en project melden
      return { allowed: true };
    }

    const isOwner = matchesUserIdentity(curOwner.userId, curOwner.userEmail, curOwner.naam, current);
    return { allowed: isOwner, ownerName: curOwner.naam };
  },

  canReportScrapped(
    kenteken: string,
    hasValidApkHint?: boolean
  ): {
    allowed: boolean;
    reason?: 'project' | 'apk_geldig';
    project?: ProjectMelding;
  } {
    const clean = cleanKenteken(kenteken);
    const project = this.getProjectRecord(clean);
    if (project) {
      const isProjOwner = this.isProjectOwner(clean);
      if (!isProjOwner) {
        return { allowed: false, reason: 'project', project };
      }
    }

    const localCar = this.getCar(clean);
    const apkIsValid =
      typeof hasValidApkHint === 'boolean' ? hasValidApkHint : Boolean(localCar?.apkIsGeldig);

    if (apkIsValid && !this.isCurrentCarOwner(clean)) {
      return { allowed: false, reason: 'apk_geldig' };
    }

    return { allowed: true };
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
    claimPeriodIfUnclaimed?: string;
  }): ProjectMelding {
    const clean = cleanKenteken(data.kenteken);
    const formatted = formatKenteken(clean);
    const existing = this.getAllProjects();
    const existingRecord = existing.find((p) => p.cleanKenteken === clean);
    const currentUser = this.getCurrentUser();
    assertAuthenticatedInBrowser(currentUser);

    const projectCheck = this.canReportProject(clean);
    if (!projectCheck.allowed && projectCheck.ownerName) {
      throw new Error(
        `Deze Volvo (${formatted}) heeft al een geregistreerde huidige eigenaar (${projectCheck.ownerName}). Alleen de eigenaar kan de projectstatus beheren.`
      );
    }

    const isCurrentOwnerBefore = this.isCurrentCarOwner(clean);

    // Als de melder nog niet als eigenaar geregistreerd staat, registreer hem direct als huidige eigenaar
    if (!isCurrentOwnerBefore && currentUser) {
      const existingCarData = this.getCar(clean);
      const suggestedPeriod =
        data.claimPeriodIfUnclaimed?.trim() ||
        (existingCarData?.rdwGegevens.datumTenaamstelling
          ? `${existingCarData.rdwGegevens.datumTenaamstelling} - heden`
          : `${data.bouwjaar || existingCarData?.bouwjaar || 1998} - heden`);

      this.claimVolvo({
        kenteken: formatted,
        naam: data.gemeldDoor.trim() || currentUser.naam,
        periode: suggestedPeriod,
        isHuidig: true,
        slotType: 'huidig',
        verificatieNiveau: 3,
        bewijsOmschrijving: 'Aangemeld als projectauto in herstel',
      });
    }

    const record: ProjectMelding = {
      id: existingRecord?.id || `proj-${Date.now()}`,
      kenteken: formatted,
      cleanKenteken: clean,
      userId: currentUser?.id || existingRecord?.userId,
      userEmail:
        (currentUser?.email ? normalizeEmail(currentUser.email) : undefined) ||
        existingRecord?.userEmail,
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
      verificatieStatus: 'geverifieerd',
    };

    const filtered = existing.filter((p) => p.cleanKenteken !== clean);
    safeSet(STORAGE_KEYS.PROJECTS, [record, ...filtered]);
    syncProjectToSupabase(record).catch(() => {});

    // Activeer direct de auto-pagina in het archief (zodat deze onder Auto-pagina's in Admin en Zoeken verschijnt)
    const existingCar = this.getCar(clean);
    if (existingCar) {
      this.saveCar({
        ...existingCar,
        isRdwRegisterOnly: false,
        heroImage: existingCar.heroImage || record.projectFotoUrl || '',
        laatstBijgewerkt: 'Zojuist',
      });
    } else if (typeof window !== 'undefined') {
      fetch(`/api/rdw/${clean}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((rdwData: { car?: VolvoCar } | null) => {
          if (rdwData?.car) {
            this.saveCar({
              ...rdwData.car,
              isRdwRegisterOnly: false,
              heroImage: record.projectFotoUrl || rdwData.car.heroImage || '',
              laatstBijgewerkt: 'Zojuist',
            });
          }
        })
        .catch(() => {});
    }

    // Voeg projectfoto automatisch ook toe aan het Beeldarchief (photos) van deze auto
    if (record.projectFotoUrl) {
      const photos = safeGet<FotoItem[]>(STORAGE_KEYS.PHOTOS, INITIAL_PHOTOS);
      const photoItem: FotoItem = {
        id: `photo-${record.id}`,
        carKenteken: formatted,
        userId: record.userId,
        userEmail: record.userEmail,
        jaar: record.jaar,
        datum: record.datum,
        titel: `Project in herstel: ${record.fase}`,
        omschrijving: record.toelichting || `Projectfoto van ${record.gemeldDoor}`,
        url: record.projectFotoUrl,
        toegevoegdDoor: record.gemeldDoor,
        tijdperk: `${record.jaar} - Projectfoto`,
      };
      safeSet(
        STORAGE_KEYS.PHOTOS,
        [photoItem, ...photos.filter((p) => p.url !== record.projectFotoUrl)]
      );
      syncPhotoToSupabase(photoItem).catch(() => {});
    }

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
    deleteTimelineEventsByTypeFromSupabase(clean, 'project')
      .then(() => syncTimelineEventToSupabase(projectEvent))
      .catch(() => {});

    this.addNotification({
      kenteken: formatted,
      titel: 'Projectauto aangemeld',
      bericht: `${formatted} (Volvo ${data.model}) staat geregistreerd als projectauto in herstel (${data.fase}).`,
      type: 'project',
    });

    return record;
  },

  updateProject(
    projectId: string,
    patch: Partial<Pick<ProjectMelding, 'fase' | 'streefjaar' | 'toelichting' | 'gemeldDoor'>>
  ): void {
    const all = this.getAllProjects();
    let updatedItem: ProjectMelding | null = null;
    const next = all.map((p) => {
      if (p.id !== projectId) return p;
      updatedItem = { ...p, ...patch, verificatieStatus: 'geverifieerd' };
      return updatedItem;
    });
    safeSet(STORAGE_KEYS.PROJECTS, next);
    if (updatedItem) {
      syncProjectToSupabase(updatedItem).catch(() => {});
    }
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
    syncProjectToSupabase(updated).catch(() => {});
  },

  removeProject(idOrKenteken: string): void {
    const all = this.getAllProjects();
    const cleanInput = cleanKenteken(idOrKenteken);
    const target = all.find((p) => p.id === idOrKenteken || p.cleanKenteken === cleanInput);
    if (!target) return;

    safeSet(
      STORAGE_KEYS.PROJECTS,
      all.filter((p) => p.id !== target.id)
    );
    deleteRecordFromSupabase('project_vehicles', 'clean_kenteken', target.cleanKenteken).catch(
      () => {}
    );

    const timeline = safeGet<TimelineEvent[]>(STORAGE_KEYS.TIMELINE, INITIAL_TIMELINE_EVENTS);
    safeSet(
      STORAGE_KEYS.TIMELINE,
      timeline.filter(
        (e) => !(cleanKenteken(e.carKenteken) === target.cleanKenteken && e.type === 'project')
      )
    );
    deleteTimelineEventsByTypeFromSupabase(target.cleanKenteken, 'project').catch(() => {});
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
    this.syncFromCloud().catch(() => {});
  },

  addNotification(data: {
    kenteken: string;
    titel: string;
    bericht: string;
    type: Melding['type'];
  }): void {
    const notifs = safeGet<Melding[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    const car = this.getCar(data.kenteken);
    const newNotif: Melding = {
      id: `notif-${Date.now()}`,
      kenteken: data.kenteken,
      autoModel: car ? `Volvo ${car.model} ${car.uitvoering}` : 'Volvo Classic',
      titel: sanitizeNotificationMessage(data.titel),
      bericht: sanitizeNotificationMessage(data.bericht),
      tijd: new Date().toLocaleDateString('nl-NL'),
      type: data.type,
      gelezen: false,
    };
    safeSet(STORAGE_KEYS.NOTIFICATIONS, [newNotif, ...notifs]);
    syncNotificationToSupabase(newNotif).catch(() => {});
  },
};
