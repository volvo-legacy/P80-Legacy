import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  VolvoCar,
  VolvoModel,
  MotorType,
  Aandrijving,
  SpecialeEditie,
  TransmissieType,
  TimelineEvent,
  FotoItem,
  OnderhoudRecord,
  ModificatieRecord,
  SchadeRecord,
  VerhaalRecord,
  EigenaarRecord,
  OwnerSlotType,
  VerificationLevel,
  SloopMelding,
  SloopReden,
  ProjectMelding,
  ProjectFase,
  Melding,
  MeldingVoorkeuren,
  PersoonlijkBerichtItem,
  GebruikerProfiel,
  UserRole,
} from '../types/volvo.ts';
import { normalizeMeldingVoorkeuren } from '../types/volvo.ts';
import { cleanKenteken } from '../utils/kenteken.ts';
import { isStoredVolvoCarP80 } from '../utils/rdwRegister.ts';
import {
  formatVerifiedColorDisplay,
  normalizeColorDisplayLabel,
} from '../data/p80Colors.ts';
import {
  formatPublicAuthorName,
  formatPublicTimelineDescription,
  formatPublicTimelineTitle,
} from '../utils/privacy.ts';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('placeholder')
);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value?: string | null): boolean {
  return Boolean(value && UUID_REGEX.test(value));
}

let cachedClient: SupabaseClient | null = null;

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) {
    return null;
  }
  if (cachedClient) {
    return cachedClient;
  }
  const { createClient } = await import('@supabase/supabase-js');
  cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return cachedClient;
}

export interface CloudProfilePayload {
  profile: GebruikerProfiel;
  gelezenMeldingIds: string[];
}

export interface AdminMemberRecord {
  id: string;
  email: string;
  naam: string;
  rol: UserRole;
  lidSinds: string;
  gevolgdeKentekens: string[];
  createdAt: string;
}

export async function fetchAllMembersFromSupabase(): Promise<AdminMemberRecord[] | null> {
  const client = await getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data) {
      console.warn('Supabase fetchAllMembers error:', error?.message);
      return null;
    }

    return data.map((row: Record<string, unknown>) => ({
      id: String(row.id || ''),
      email: row.email ? String(row.email).toLowerCase().trim() : '',
      naam: String(row.naam || 'Volvo liefhebber'),
      rol: (row.rol as UserRole) || 'Lid',
      lidSinds: String(row.lid_sinds || new Date().getFullYear()),
      gevolgdeKentekens: Array.isArray(row.gevolgde_kentekens)
        ? (row.gevolgde_kentekens as string[])
        : [],
      createdAt: row.created_at ? String(row.created_at) : '',
    }));
  } catch (err) {
    console.warn('Supabase fetchAllMembers exception:', err);
    return null;
  }
}

export async function updateMemberRoleInSupabase(
  memberId: string,
  email: string,
  rol: UserRole
): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;

  try {
    if (isUuid(memberId)) {
      await client.from('profiles').update({ rol }).eq('id', memberId);
    } else if (email) {
      await client.from('profiles').update({ rol }).eq('email', email.trim().toLowerCase());
    }
  } catch (err) {
    console.warn('Supabase updateMemberRole error:', err);
  }
}

export const NOTIF_PREFS_PREFIX = '__notif_prefs_v1:';
export const INBOX_MSG_PREFIX = '__inbox_msg_v1:';

export function extractNotifPrefsFromReadIds(rawIds: unknown): {
  gelezenMeldingIds: string[];
  meldingVoorkeuren?: MeldingVoorkeuren;
  persoonlijkeBerichten: PersoonlijkBerichtItem[];
} {
  if (!Array.isArray(rawIds)) {
    return { gelezenMeldingIds: [], persoonlijkeBerichten: [] };
  }
  const cleanReadIds: string[] = [];
  let parsedPrefs: MeldingVoorkeuren | undefined;
  const inboxMap = new Map<string, PersoonlijkBerichtItem>();

  for (const item of rawIds) {
    if (typeof item !== 'string') continue;
    if (item.startsWith(NOTIF_PREFS_PREFIX)) {
      try {
        const parsed = JSON.parse(item.slice(NOTIF_PREFS_PREFIX.length)) as Partial<MeldingVoorkeuren>;
        parsedPrefs = normalizeMeldingVoorkeuren(parsed);
      } catch {
        // negeer ongeldige JSON
      }
    } else if (item.startsWith(INBOX_MSG_PREFIX)) {
      try {
        const msg = JSON.parse(item.slice(INBOX_MSG_PREFIX.length)) as PersoonlijkBerichtItem;
        if (msg && msg.id && msg.bericht) {
          inboxMap.set(msg.id, msg);
        }
      } catch {
        // negeer ongeldige JSON
      }
    } else {
      cleanReadIds.push(item);
    }
  }

  const persoonlijkeBerichten = Array.from(inboxMap.values()).sort((a, b) =>
    String(b.createdAt || b.id).localeCompare(String(a.createdAt || a.id))
  );

  return {
    gelezenMeldingIds: cleanReadIds,
    meldingVoorkeuren: parsedPrefs,
    persoonlijkeBerichten,
  };
}

export function encodeNotifPrefsIntoReadIds(
  readIds: string[],
  prefs?: MeldingVoorkeuren,
  inboxMessages?: PersoonlijkBerichtItem[]
): string[] {
  const cleaned = readIds.filter(
    (id) =>
      typeof id === 'string' &&
      !id.startsWith(NOTIF_PREFS_PREFIX) &&
      !id.startsWith(INBOX_MSG_PREFIX)
  );
  const result = [...cleaned];
  if (prefs) {
    result.push(`${NOTIF_PREFS_PREFIX}${JSON.stringify(normalizeMeldingVoorkeuren(prefs))}`);
  }
  if (Array.isArray(inboxMessages)) {
    for (const msg of inboxMessages.slice(0, 50)) {
      if (msg && msg.id && msg.bericht) {
        result.push(`${INBOX_MSG_PREFIX}${JSON.stringify(msg)}`);
      }
    }
  }
  return result;
}

function mapProfileRowToGebruiker(row: Record<string, unknown>): CloudProfilePayload {
  const { gelezenMeldingIds, meldingVoorkeuren, persoonlijkeBerichten } =
    extractNotifPrefsFromReadIds(row.gelezen_melding_ids);
  const profile: GebruikerProfiel = {
    id: String(row.id || ''),
    email: row.email ? String(row.email).toLowerCase().trim() : undefined,
    naam: String(row.naam || 'Volvo liefhebber'),
    rol: (row.rol as UserRole) || 'Lid',
    thema: row.thema === 'light' || row.thema === 'dark' ? row.thema : undefined,
    meldingVoorkeuren,
    ...(persoonlijkeBerichten.length > 0 ? { persoonlijkeBerichten } : {}),
    lidSinds: String(row.lid_sinds || new Date().getFullYear()),
    volvosGehad: Number(row.volvos_gehad) || 0,
    fotosToegevoegd: Number(row.fotos_toegevoegd) || 0,
    verhalenGeschreven: Number(row.verhalen_geschreven) || 0,
    onderhoudsActies: Number(row.onderhouds_acties) || 0,
    gevolgdeKentekens: Array.isArray(row.gevolgde_kentekens)
      ? (row.gevolgde_kentekens as string[])
      : [],
  };
  return { profile, gelezenMeldingIds };
}

export async function fetchProfileFromSupabase(
  userId?: string,
  email?: string
): Promise<CloudProfilePayload | null> {
  const client = await getSupabaseClient();
  if (!client) return null;

  try {
    if (isUuid(userId)) {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId!)
        .maybeSingle();
      if (!error && data) {
        return mapProfileRowToGebruiker(data as Record<string, unknown>);
      }
    }

    if (email) {
      const normEmail = email.trim().toLowerCase();
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('email', normEmail)
        .maybeSingle();
      if (!error && data) {
        return mapProfileRowToGebruiker(data as Record<string, unknown>);
      }
    }
  } catch (err) {
    console.warn('Supabase profile fetch error:', err);
  }
  return null;
}

export async function getActiveSupabaseAuthProfile(): Promise<CloudProfilePayload | null> {
  const client = await getSupabaseClient();
  if (!client) return null;

  try {
    const { data } = await client.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;

    const normEmail = (user.email || '').trim().toLowerCase();
    const fallbackNaam =
      (user.user_metadata?.naam as string | undefined)?.trim() ||
      (normEmail ? normEmail.split('@')[0] : 'Lid');

    const existing = await fetchProfileFromSupabase(user.id, normEmail);
    if (existing) {
      return existing;
    }

    const lidSinds = user.created_at
      ? String(new Date(user.created_at).getFullYear())
      : String(new Date().getFullYear());

    const freshProfile: GebruikerProfiel = {
      id: user.id,
      email: normEmail || undefined,
      naam: fallbackNaam,
      rol: 'Lid',
      lidSinds,
      volvosGehad: 0,
      fotosToegevoegd: 0,
      verhalenGeschreven: 0,
      onderhoudsActies: 0,
      gevolgdeKentekens: [],
    };

    await syncProfileToSupabase(freshProfile, []);
    return { profile: freshProfile, gelezenMeldingIds: [] };
  } catch {
    return null;
  }
}

export async function syncProfileToSupabase(
  profile: GebruikerProfiel,
  gelezenMeldingIds?: string[]
): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;

  try {
    let resolvedId = isUuid(profile.id) ? profile.id : undefined;
    const normEmail = profile.email ? profile.email.trim().toLowerCase() : undefined;

    if (!resolvedId) {
      const { data: sessionData } = await client.auth.getSession();
      if (sessionData.session?.user?.id) {
        resolvedId = sessionData.session.user.id;
      } else if (normEmail) {
        const existing = await fetchProfileFromSupabase(undefined, normEmail);
        if (existing && isUuid(existing.profile.id)) {
          resolvedId = existing.profile.id;
        }
      }
    }

    const rowPayload: Record<string, unknown> = {
      naam: profile.naam,
      rol: profile.rol,
      lid_sinds: profile.lidSinds,
      volvos_gehad: profile.volvosGehad,
      fotos_toegevoegd: profile.fotosToegevoegd,
      verhalen_geschreven: profile.verhalenGeschreven,
      onderhouds_acties: profile.onderhoudsActies,
      gevolgde_kentekens: profile.gevolgdeKentekens,
    };
    if (profile.thema) rowPayload.thema = profile.thema;
    if (normEmail) rowPayload.email = normEmail;
    if (gelezenMeldingIds !== undefined) {
      rowPayload.gelezen_melding_ids = encodeNotifPrefsIntoReadIds(
        gelezenMeldingIds,
        profile.meldingVoorkeuren,
        profile.persoonlijkeBerichten
      );
    }

    if (resolvedId) {
      await client
        .from('profiles')
        .upsert({ id: resolvedId, ...rowPayload }, { onConflict: 'id' });
    } else if (normEmail) {
      await client.from('profiles').update(rowPayload).eq('email', normEmail);
    }
  } catch (err) {
    console.warn('Supabase profile sync error:', err);
  }
}

export async function signUpWithSupabase(
  email: string,
  password: string,
  naam: string
): Promise<{
  error?: string;
  userId?: string;
  sessionActive?: boolean;
  profile?: GebruikerProfiel;
}> {
  const client = await getSupabaseClient();
  if (!client) return {};

  const normEmail = email.trim().toLowerCase();
  const { data, error } = await client.auth.signUp({
    email: normEmail,
    password,
    options: { data: { naam } },
  });

  if (error) {
    if (error.message.toLowerCase().includes('already registered')) {
      return { error: 'Er bestaat al een account met dit e-mailadres. Log in op je bestaande account.' };
    }
    return { error: error.message };
  }

  const userId = data.user?.id;
  const sessionActive = Boolean(data.session);
  const lidSinds = String(new Date().getFullYear());

  const profile: GebruikerProfiel = {
    id: userId || `usr-${Date.now()}`,
    email: normEmail,
    naam: naam.trim(),
    rol: 'Lid',
    lidSinds,
    volvosGehad: 0,
    fotosToegevoegd: 0,
    verhalenGeschreven: 0,
    onderhoudsActies: 0,
    gevolgdeKentekens: [],
  };

  if (userId) {
    await syncProfileToSupabase(profile, []);
  }

  return { userId, sessionActive, profile };
}

export async function signInWithSupabase(
  email: string,
  password: string
): Promise<{
  ok: boolean;
  userId?: string;
  naam?: string;
  profile?: GebruikerProfiel;
  gelezenMeldingIds?: string[];
  error?: string;
}> {
  const client = await getSupabaseClient();
  if (!client) return { ok: false };

  const normEmail = email.trim().toLowerCase();
  const { data, error } = await client.auth.signInWithPassword({
    email: normEmail,
    password,
  });

  if (error || !data.user) {
    const rawMsg = (error?.message || '').toLowerCase();
    if (rawMsg.includes('email not confirmed')) {
      return {
        ok: false,
        error: 'Bevestig eerst je e-mailadres via de bevestigingslink in je mailbox.',
      };
    }
    return { ok: false, error: 'Onjuist e-mailadres of wachtwoord.' };
  }

  const naam =
    (data.user.user_metadata?.naam as string | undefined)?.trim() || normEmail.split('@')[0];

  const existing = await fetchProfileFromSupabase(data.user.id, normEmail);
  if (existing) {
    return {
      ok: true,
      userId: data.user.id,
      naam: existing.profile.naam,
      profile: existing.profile,
      gelezenMeldingIds: existing.gelezenMeldingIds,
    };
  }

  const freshProfile: GebruikerProfiel = {
    id: data.user.id,
    email: normEmail,
    naam,
    rol: 'Lid',
    lidSinds: data.user.created_at
      ? String(new Date(data.user.created_at).getFullYear())
      : String(new Date().getFullYear()),
    volvosGehad: 0,
    fotosToegevoegd: 0,
    verhalenGeschreven: 0,
    onderhoudsActies: 0,
    gevolgdeKentekens: [],
  };

  await syncProfileToSupabase(freshProfile, []);
  return {
    ok: true,
    userId: data.user.id,
    naam,
    profile: freshProfile,
    gelezenMeldingIds: [],
  };
}

export async function sendPasswordResetEmail(
  email: string
): Promise<{ ok: boolean; error?: string }> {
  const client = await getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Database niet geconfigureerd.' };
  }

  const normEmail = email.trim().toLowerCase();
  const redirectTo =
    typeof window !== 'undefined'
      ? `${window.location.origin}/wachtwoord-herstel`
      : 'https://p80legacy.nl/wachtwoord-herstel';

  const { error } = await client.auth.resetPasswordForEmail(normEmail, {
    redirectTo,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function updateSupabasePassword(
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const client = await getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Database niet geconfigureerd.' };
  }

  const { error } = await client.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function signOutFromSupabase(): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  await client.auth.signOut().catch(() => {});
}

export async function deleteOwnAccountInSupabase(
  removeContributions: boolean,
  userId?: string
): Promise<{ ok: boolean; error?: string }> {
  const client = await getSupabaseClient();
  if (!client) return { ok: true };

  try {
    const { error: rpcError } = await client.rpc('delete_my_account', {
      remove_contributions: removeContributions,
    });

    if (rpcError) {
      // Fallback indien SQL-upgrade nog niet is gedraaid: wis direct profiel & eigen items
      if (userId) {
        if (removeContributions) {
          await Promise.allSettled([
            client.from('owners').delete().eq('user_id', userId),
            client.from('photos').delete().eq('user_id', userId),
            client.from('stories').delete().eq('user_id', userId),
            client.from('maintenance').delete().eq('user_id', userId),
            client.from('modifications').delete().eq('user_id', userId),
            client.from('damages').delete().eq('user_id', userId),
            client.from('project_vehicles').delete().eq('user_id', userId),
          ]);
        }
        if (isUuid(userId)) {
          await client.from('profiles').delete().eq('id', userId);
        }
      }
    }

    await client.auth.signOut().catch(() => {});
    return { ok: true };
  } catch (err) {
    console.warn('Supabase deleteOwnAccount error:', err);
    return { ok: false, error: 'Kon account niet volledig verwijderen in de cloud.' };
  }
}

/**
 * Verwijdert alle verborgen EXIF- en GPS-locatiemetadata uit afbeeldingsbestanden
 * in de browser via een schoon HTML5 Canvas en schaalt extreem grote foto's terug naar max 2048px.
 */
export async function stripExifFromImageFile(file: File): Promise<File> {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !file.type.startsWith('image/')
  ) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();

    img.onload = () => {
      try {
        const maxDim = 1920;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width <= 0 || height <= 0) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(objectUrl);

        const baseName = file.name.replace(/\.[^.]+$/, '') || 'volvo-p80';
        const keepPng = file.type === 'image/png' && file.size <= 1_000_000;
        if (keepPng) {
          canvas.toBlob((blob) => {
            if (!blob) return resolve(file);
            resolve(new File([blob], `${baseName}.png`, { type: 'image/png' }));
          }, 'image/png');
          return;
        }

        // Probeer eerst moderne WebP-compressie (~250-350 KB, haarscherp) met automatische JPEG-fallback
        canvas.toBlob(
          (webpBlob) => {
            if (webpBlob && webpBlob.type === 'image/webp') {
              resolve(new File([webpBlob], `${baseName}.webp`, { type: 'image/webp' }));
              return;
            }
            canvas.toBlob(
              (jpgBlob) => {
                if (!jpgBlob) return resolve(file);
                resolve(new File([jpgBlob], `${baseName}.jpg`, { type: 'image/jpeg' }));
              },
              'image/jpeg',
              0.86
            );
          },
          'image/webp',
          0.84
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

/**
 * Uploadt een mediabestand naar Supabase Storage (bucket: p80-legacy-media)
 * nadat automatisch alle EXIF/GPS-locatiemetadata zijn verwijderd.
 * Indien Supabase niet is geconfigureerd, converteert de functie het bestand
 * automatisch naar een direct bruikbare data-URL (Base64).
 */
export async function getSupabaseAccessToken(): Promise<string | null> {
  const client = await getSupabaseClient();
  if (!client) return null;
  try {
    const { data } = await client.auth.getSession();
    return data.session?.access_token || null;
  } catch {
    return null;
  }
}

export async function refreshSupabaseAuthSession(): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.auth.refreshSession();
  } catch {
    // ignore
  }
}

export async function uploadVehicleMedia(
  rawFile: File,
  cleanKentekenStr: string
): Promise<{ url: string; error?: string }> {
  const file = await stripExifFromImageFile(rawFile);

  // 1. In de browser: upload veilig via de server-API naar de bucket 'p80-legacy-media'
  if (typeof window !== 'undefined') {
    try {
      const accessToken = await getSupabaseAccessToken();
      const formData = new FormData();
      formData.append('file', file);
      formData.append('kenteken', cleanKentekenStr);

      const headers: HeadersInit = {};
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const serverRes = await fetch('/api/archive/upload', {
        method: 'POST',
        headers,
        body: formData,
      });

      if (serverRes.ok) {
        const serverData = (await serverRes.json()) as { ok?: boolean; url?: string };
        if (serverData.url) {
          return { url: serverData.url };
        }
      }
    } catch {
      // val terug op directe client-upload
    }
  }

  // 2. Directe Supabase client-upload fallback
  const client = await getSupabaseClient();
  if (client) {
    try {
      const fileExt = file.name.split('.').pop() || 'jpg';
      const fileName = `${cleanKentekenStr.toLowerCase()}/${Date.now()}-${Math.random()
        .toString(36)
        .substring(2, 9)}.${fileExt}`;

      const { data, error } = await client.storage
        .from('p80-legacy-media')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (!error && data?.path) {
        const { data: publicUrlData } = client.storage
          .from('p80-legacy-media')
          .getPublicUrl(data.path);

        return { url: publicUrlData.publicUrl };
      }
      if (error) {
        console.warn('Supabase storage upload policy/error:', error.message);
      }
    } catch (err) {
      console.warn('Fout bij Supabase storage upload:', err);
    }
  }

  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve({ url: reader.result as string });
      };
      reader.onerror = () => {
        resolve({
          url: '',
          error: 'Kon bestand niet lokaal inlezen',
        });
      };
      reader.readAsDataURL(file);
    });
  }

  if (typeof file.arrayBuffer === 'function') {
    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const mime = file.type || 'image/jpeg';
    return { url: `data:${mime};base64,${base64}` };
  }

  return {
    url: '',
    error: 'Geen ondersteunde bestandslezer beschikbaar',
  };
}

// ============================================================================
// MAPPERS (Postgres Row -> TypeScript Domeinmodel)
// ============================================================================

export function mapRowToCar(r: Record<string, unknown>): VolvoCar {
  const rdwRaw = (r.rdw_gegevens || r.rdw_data || {}) as Record<string, unknown>;
  const statsRaw = (r.statistieken || {}) as Record<string, unknown>;

  return {
    kenteken: String(r.kenteken || ''),
    cleanKenteken: String(r.clean_kenteken || cleanKenteken(String(r.kenteken || ''))),
    model: (r.model as VolvoModel) || '850',
    generatie: String(r.generatie || 'P80'),
    uitvoering: String(r.uitvoering || ''),
    bouwjaar: Number(r.bouwjaar) || 1996,
    kleur: formatVerifiedColorDisplay(
      String(r.kleur || 'Onbekend'),
      r.p80_kleur_code ? String(r.p80_kleur_code) : undefined,
      Boolean(r.specs_geverifieerd_door_eigenaar)
    ),
    kleurcode: r.kleurcode ? String(r.kleurcode) : undefined,
    rdwKleur: r.rdw_kleur ? String(r.rdw_kleur) : undefined,
    p80KleurCode: r.p80_kleur_code ? String(r.p80_kleur_code) : undefined,
    isRdwRegisterOnly: Boolean(r.is_rdw_register_only),
    specsGeverifieerdDoorEigenaar: Boolean(r.specs_geverifieerd_door_eigenaar),
    motor: String(r.motor || ''),
    motorcode: r.motorcode ? String(r.motorcode) : undefined,
    motorType: (r.motor_type as MotorType) || 'Atmosferisch',
    aandrijving: (r.aandrijving as Aandrijving) || 'FWD',
    specialeEditie: (r.speciale_editie as SpecialeEditie) || 'Classic',
    brandstof: String(r.brandstof || 'Benzine'),
    transmissie: (r.transmissie as TransmissieType) || 'Niet geregistreerd',
    apkStatus: String(r.apk_status || 'Onbekend'),
    apkGeldigTot: String(r.apk_geldig_tot || ''),
    apkIsGeldig: Boolean(r.apk_is_geldig),
    tellerstandOordeel:
      (r.tellerstand_oordeel as VolvoCar['tellerstandOordeel']) || 'Geen oordeel',
    historieScore: Number(r.historie_score) || 30,
    heroImage: String(r.hero_image || ''),
    rdwGegevens: {
      datumEersteToelating: String(rdwRaw.datumEersteToelating || 'Onbekend'),
      datumEersteTenaamstellingInNL: String(rdwRaw.datumEersteTenaamstellingInNL || 'Onbekend'),
      datumTenaamstelling: rdwRaw.datumTenaamstelling
        ? String(rdwRaw.datumTenaamstelling)
        : undefined,
      aantalCilinders: Number(rdwRaw.aantalCilinders) || 5,
      cilinderinhoud: String(rdwRaw.cilinderinhoud || ''),
      massaRijklaar: Number(rdwRaw.massaRijklaar) || 0,
      vermogenKw: Number(rdwRaw.vermogenKw) || 0,
      vermogenPk: Number(rdwRaw.vermogenPk) || 0,
      wielbasis: Number(rdwRaw.wielbasis) || 266,
      inrichting: String(rdwRaw.inrichting || 'Personenauto'),
      handelsbenaming: String(rdwRaw.handelsbenaming || ''),
      aantalDeuren: Number(rdwRaw.aantalDeuren) || 4,
    },
    statistieken: {
      bekendeEigenaren: Number(statsRaw.bekendeEigenaren) || 1,
      aantalFotos: Number(statsRaw.aantalFotos) || 0,
      aantalOnderhoud: Number(statsRaw.aantalOnderhoud) || 0,
      aantalModificaties: Number(statsRaw.aantalModificaties) || 0,
      aantalVerhalen: Number(statsRaw.aantalVerhalen) || 0,
      aantalDocumenten: Number(statsRaw.aantalDocumenten) || 1,
    },
    volgersAantal: Number(r.volgers_aantal) || 0,
    laatstBijgewerkt: String(r.laatst_bijgewerkt || 'Cloud Archief'),
  };
}

function mapRowToOwner(r: Record<string, unknown>): EigenaarRecord {
  const numLevel = Number(r.verificatie_niveau);
  const niveau: VerificationLevel = numLevel === 3 ? 3 : numLevel === 2 ? 2 : 1;
  const labels: Record<VerificationLevel, EigenaarRecord['verificatieLabel']> = {
    1: 'Niet bevestigd',
    2: 'Community bevestigd',
    3: 'Geverifieerd',
  };

  return {
    id: String(r.id),
    carKenteken: String(r.car_kenteken || r.clean_kenteken || ''),
    userId: r.user_id ? String(r.user_id) : undefined,
    userEmail: r.user_email ? String(r.user_email).toLowerCase().trim() : undefined,
    naam: String(r.naam || ''),
    periode: String(r.periode || ''),
    isHuidig: Boolean(r.is_huidig),
    slotType: (r.slot_type as OwnerSlotType) || undefined,
    verificatieNiveau: niveau,
    verificatieLabel:
      (r.verificatie_label as EigenaarRecord['verificatieLabel']) || labels[niveau],
    bijdragenAantal: Number(r.bijdragen_aantal) || 1,
    opmerking: r.opmerking ? String(r.opmerking) : undefined,
  };
}

function mapRowToTimeline(r: Record<string, unknown>): TimelineEvent {
  return {
    id: String(r.id),
    carKenteken: String(r.car_kenteken || r.clean_kenteken || ''),
    jaar: Number(r.jaar) || new Date().getFullYear(),
    datum: String(r.datum || ''),
    type: (r.type as TimelineEvent['type']) || 'eigenaar',
    titel: formatPublicTimelineTitle(String(r.titel || '')),
    omschrijving: formatPublicTimelineDescription(
      String(r.omschrijving || ''),
      String(r.type || '')
    ),
    auteur: formatPublicAuthorName(String(r.auteur || '')),
    auteurRol: r.auteur_rol ? String(r.auteur_rol) : undefined,
    badge: r.badge ? String(r.badge) : undefined,
    kilometerstand:
      r.kilometerstand !== null && r.kilometerstand !== undefined
        ? Number(r.kilometerstand)
        : undefined,
    afbeeldingen: Array.isArray(r.afbeeldingen) ? (r.afbeeldingen as string[]) : undefined,
  };
}

function mapRowToPhoto(r: Record<string, unknown>): FotoItem {
  return {
    id: String(r.id),
    carKenteken: String(r.car_kenteken || r.clean_kenteken || ''),
    userId: r.user_id ? String(r.user_id) : undefined,
    userEmail: r.user_email ? String(r.user_email).toLowerCase().trim() : undefined,
    jaar: Number(r.jaar) || new Date().getFullYear(),
    datum: String(r.datum || ''),
    titel: String(r.titel || ''),
    omschrijving: String(r.omschrijving || ''),
    url: String(r.url || ''),
    toegevoegdDoor: String(r.toegevoegd_door || ''),
    tijdperk: String(r.tijdperk || ''),
  };
}

function mapRowToMaintenance(r: Record<string, unknown>): OnderhoudRecord {
  return {
    id: String(r.id),
    carKenteken: String(r.car_kenteken || r.clean_kenteken || ''),
    userId: r.user_id ? String(r.user_id) : undefined,
    userEmail: r.user_email ? String(r.user_email).toLowerCase().trim() : undefined,
    datum: String(r.datum || ''),
    kilometerstand: Number(r.kilometerstand) || 0,
    onderdeel: (r.onderdeel as OnderhoudRecord['onderdeel']) || 'Overig',
    omschrijving: String(r.omschrijving || ''),
    heeftFactuur: Boolean(r.heeft_factuur),
    factuurReferentie: r.factuur_referentie ? String(r.factuur_referentie) : undefined,
    afbeeldingen: Array.isArray(r.afbeeldingen) ? (r.afbeeldingen as string[]) : undefined,
    toegevoegdDoor: String(r.toegevoegd_door || ''),
  };
}

function mapRowToMod(r: Record<string, unknown>): ModificatieRecord {
  return {
    id: String(r.id),
    carKenteken: String(r.car_kenteken || r.clean_kenteken || ''),
    userId: r.user_id ? String(r.user_id) : undefined,
    userEmail: r.user_email ? String(r.user_email).toLowerCase().trim() : undefined,
    datum: String(r.datum || ''),
    categorie: (r.categorie as ModificatieRecord['categorie']) || 'Exterieur',
    titel: String(r.titel || ''),
    omschrijving: String(r.omschrijving || ''),
    afbeeldingen: Array.isArray(r.afbeeldingen) ? (r.afbeeldingen as string[]) : undefined,
    toegevoegdDoor: String(r.toegevoegd_door || ''),
  };
}

function mapRowToDamage(r: Record<string, unknown>): SchadeRecord {
  return {
    id: String(r.id),
    carKenteken: String(r.car_kenteken || r.clean_kenteken || ''),
    userId: r.user_id ? String(r.user_id) : undefined,
    userEmail: r.user_email ? String(r.user_email).toLowerCase().trim() : undefined,
    datum: String(r.datum || ''),
    omschrijving: String(r.omschrijving || ''),
    herstelstatus: (r.herstelstatus as SchadeRecord['herstelstatus']) || 'Volledig hersteld',
    afbeeldingen: Array.isArray(r.afbeeldingen) ? (r.afbeeldingen as string[]) : undefined,
    toegevoegdDoor: String(r.toegevoegd_door || ''),
  };
}

function mapRowToStory(r: Record<string, unknown>): VerhaalRecord {
  return {
    id: String(r.id),
    carKenteken: String(r.car_kenteken || r.clean_kenteken || ''),
    userId: r.user_id ? String(r.user_id) : undefined,
    userEmail: r.user_email ? String(r.user_email).toLowerCase().trim() : undefined,
    datum: String(r.datum || ''),
    titel: String(r.titel || ''),
    tekst: String(r.tekst || r.verhaal || ''),
    auteur: String(r.auteur || ''),
    periode: r.periode ? String(r.periode) : undefined,
    afbeeldingen: Array.isArray(r.afbeeldingen) ? (r.afbeeldingen as string[]) : undefined,
  };
}

function mapRowToScrapped(r: Record<string, unknown>): SloopMelding {
  return {
    id: String(r.id),
    kenteken: String(r.kenteken || ''),
    cleanKenteken: String(r.clean_kenteken || cleanKenteken(String(r.kenteken || ''))),
    model: (r.model as VolvoModel) || '850',
    handelsbenaming: r.handelsbenaming ? String(r.handelsbenaming) : undefined,
    bouwjaar: r.bouwjaar ? Number(r.bouwjaar) : undefined,
    wasApkGeldig: Boolean(r.was_apk_geldig),
    reden: (r.reden as SloopReden) || 'Overig',
    toelichting: r.toelichting ? String(r.toelichting) : undefined,
    jaar: Number(r.jaar) || new Date().getFullYear(),
    datum: String(r.datum || ''),
    gemeldDoor: String(r.gemeld_door || ''),
    bewijsFotoUrl: r.bewijs_foto_url ? String(r.bewijs_foto_url) : undefined,
    verificatieStatus: r.verificatie_status === 'geverifieerd' ? 'geverifieerd' : 'gemeld',
  };
}

function mapRowToProject(r: Record<string, unknown>): ProjectMelding {
  return {
    id: String(r.id),
    kenteken: String(r.kenteken || ''),
    cleanKenteken: String(r.clean_kenteken || cleanKenteken(String(r.kenteken || ''))),
    userId: r.user_id ? String(r.user_id) : undefined,
    userEmail: r.user_email ? String(r.user_email).toLowerCase().trim() : undefined,
    model: (r.model as VolvoModel) || '850',
    handelsbenaming: r.handelsbenaming ? String(r.handelsbenaming) : undefined,
    bouwjaar: r.bouwjaar ? Number(r.bouwjaar) : undefined,
    fase: (r.fase as ProjectFase) || 'Demontage & inspectie',
    streefjaar: r.streefjaar ? Number(r.streefjaar) : undefined,
    toelichting: r.toelichting ? String(r.toelichting) : undefined,
    jaar: Number(r.jaar) || new Date().getFullYear(),
    datum: String(r.datum || ''),
    gemeldDoor: String(r.gemeld_door || ''),
    projectFotoUrl: r.project_foto_url ? String(r.project_foto_url) : undefined,
    verificatieStatus: r.verificatie_status === 'geverifieerd' ? 'geverifieerd' : 'gemeld',
  };
}

function mapRowToNotification(r: Record<string, unknown>): Melding {
  return {
    id: String(r.id),
    kenteken: String(r.kenteken || ''),
    autoModel: String(r.auto_model || 'Volvo P80'),
    titel: String(r.titel || ''),
    bericht: String(r.bericht || ''),
    tijd: String(r.tijd || ''),
    type: (r.type as Melding['type']) || 'bijdrage',
    gelezen: false,
  };
}

// ============================================================================
// VOLLEDIGE CLOUD READ (HYDRATIE VANUIT SUPABASE)
// ============================================================================

export interface CloudArchiveSnapshot {
  schemaReady: boolean;
  cars: VolvoCar[] | null;
  owners: EigenaarRecord[] | null;
  timeline: TimelineEvent[] | null;
  photos: FotoItem[] | null;
  maintenance: OnderhoudRecord[] | null;
  mods: ModificatieRecord[] | null;
  damages: SchadeRecord[] | null;
  stories: VerhaalRecord[] | null;
  scrapped: SloopMelding[] | null;
  projects: ProjectMelding[] | null;
  notifications: Melding[] | null;
}

export async function fetchFullArchiveFromSupabase(): Promise<CloudArchiveSnapshot | null> {
  const client = await getSupabaseClient();
  if (!client) return null;

  try {
    const [
      carsRes,
      ownersRes,
      timelineRes,
      photosRes,
      maintRes,
      modsRes,
      damagesRes,
      storiesRes,
      scrappedRes,
      projectsRes,
      notifsRes,
    ] = await Promise.all([
      client.from('cars').select('*').order('updated_at', { ascending: false }),
      client
        .from('owners')
        .select(
          'id,car_kenteken,clean_kenteken,user_id,naam,periode,is_huidig,slot_type,verificatie_niveau,verificatie_label,bijdragen_aantal,opmerking,created_at'
        )
        .order('created_at', { ascending: false }),
      client.from('timeline_events').select('*').order('created_at', { ascending: false }),
      client
        .from('photos')
        .select(
          'id,car_kenteken,clean_kenteken,user_id,jaar,datum,titel,omschrijving,url,toegevoegd_door,tijdperk,created_at'
        )
        .order('created_at', { ascending: false }),
      client
        .from('maintenance')
        .select(
          'id,car_kenteken,clean_kenteken,user_id,datum,kilometerstand,onderdeel,omschrijving,heeft_factuur,factuur_referentie,afbeeldingen,toegevoegd_door,created_at'
        )
        .order('created_at', { ascending: false }),
      client
        .from('modifications')
        .select(
          'id,car_kenteken,clean_kenteken,user_id,datum,categorie,titel,omschrijving,afbeeldingen,toegevoegd_door,created_at'
        )
        .order('created_at', { ascending: false }),
      client
        .from('damages')
        .select(
          'id,car_kenteken,clean_kenteken,user_id,datum,omschrijving,herstelstatus,afbeeldingen,toegevoegd_door,created_at'
        )
        .order('created_at', { ascending: false }),
      client
        .from('stories')
        .select(
          'id,car_kenteken,clean_kenteken,user_id,datum,titel,tekst,auteur,periode,afbeeldingen,created_at'
        )
        .order('created_at', { ascending: false }),
      client.from('scrapped_vehicles').select('*').order('created_at', { ascending: false }),
      client
        .from('project_vehicles')
        .select(
          'id,kenteken,clean_kenteken,user_id,model,handelsbenaming,bouwjaar,fase,streefjaar,toelichting,jaar,datum,gemeld_door,project_foto_url,verificatie_status,created_at'
        )
        .order('created_at', { ascending: false }),
      client.from('notifications').select('*').order('created_at', { ascending: false }).limit(200),
    ]);

    const schemaReady = Boolean(
      !carsRes.error &&
        !ownersRes.error &&
        !timelineRes.error &&
        !photosRes.error &&
        !maintRes.error &&
        !modsRes.error &&
        !damagesRes.error &&
        !storiesRes.error &&
        !scrappedRes.error &&
        !projectsRes.error &&
        !notifsRes.error
    );

    if (!schemaReady) {
      console.warn('Supabase schema v2 check:', {
        cars: carsRes.error?.message,
        owners: ownersRes.error?.message,
        projects: projectsRes.error?.message,
      });
    }

    const allMappedCars =
      !carsRes.error && carsRes.data ? carsRes.data.map((r) => mapRowToCar(r)) : null;

    // Filter niet-P80 auto's (zoals C70 II P1 of V70N P2) direct uit alle gekoppelde weergaves
    const blockedNonP80Plates = new Set<string>();
    const validP80Cars = allMappedCars
      ? allMappedCars.filter((c) => {
          const ok = isStoredVolvoCarP80(c);
          if (!ok) blockedNonP80Plates.add(c.cleanKenteken);
          return ok;
        })
      : null;

    const keepByPlate = (plate?: string) =>
      !plate || blockedNonP80Plates.size === 0 || !blockedNonP80Plates.has(cleanKenteken(plate));

    return {
      schemaReady,
      cars: validP80Cars,
      owners:
        !ownersRes.error && ownersRes.data
          ? ownersRes.data.map((r) => mapRowToOwner(r)).filter((o) => keepByPlate(o.carKenteken))
          : null,
      timeline:
        !timelineRes.error && timelineRes.data
          ? timelineRes.data
              .map((r) => mapRowToTimeline(r))
              .filter((t) => keepByPlate(t.carKenteken))
          : null,
      photos:
        !photosRes.error && photosRes.data
          ? photosRes.data.map((r) => mapRowToPhoto(r)).filter((p) => keepByPlate(p.carKenteken))
          : null,
      maintenance:
        !maintRes.error && maintRes.data
          ? maintRes.data
              .map((r) => mapRowToMaintenance(r))
              .filter((m) => keepByPlate(m.carKenteken))
          : null,
      mods:
        !modsRes.error && modsRes.data
          ? modsRes.data.map((r) => mapRowToMod(r)).filter((m) => keepByPlate(m.carKenteken))
          : null,
      damages:
        !damagesRes.error && damagesRes.data
          ? damagesRes.data.map((r) => mapRowToDamage(r)).filter((d) => keepByPlate(d.carKenteken))
          : null,
      stories:
        !storiesRes.error && storiesRes.data
          ? storiesRes.data.map((r) => mapRowToStory(r)).filter((s) => keepByPlate(s.carKenteken))
          : null,
      scrapped:
        !scrappedRes.error && scrappedRes.data
          ? scrappedRes.data
              .map((r) => mapRowToScrapped(r))
              .filter((s) => keepByPlate(s.cleanKenteken))
          : null,
      projects:
        !projectsRes.error && projectsRes.data
          ? projectsRes.data
              .map((r) => mapRowToProject(r))
              .filter((p) => keepByPlate(p.cleanKenteken))
          : null,
      notifications:
        !notifsRes.error && notifsRes.data
          ? notifsRes.data
              .map((r) => mapRowToNotification(r))
              .filter((n) => keepByPlate(n.kenteken))
          : null,
    };
  } catch (err) {
    console.warn('Supabase archive fetch error:', err);
    return null;
  }
}

// ============================================================================
// VOLLEDIGE CLOUD WRITES (UPSERT & DELETE NAAR SUPABASE)
// ============================================================================

async function isOnAdminPageAndTryServerMutate(body: {
  action: 'upsert' | 'delete';
  table: string;
  payload?: Record<string, unknown>;
  onConflict?: string;
  matchColumn?: string;
  matchValue?: string;
  matchColumn2?: string;
  matchValue2?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !window.location.pathname.startsWith('/admin')) {
    return false;
  }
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

async function tryServerArchiveWrite(body: {
  action: 'upsert' | 'delete';
  table: string;
  payload?: Record<string, unknown>;
  onConflict?: string;
  matchColumn?: string;
  matchValue?: string;
  matchColumn2?: string;
  matchValue2?: string;
  actorUserId?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const accessToken = await getSupabaseAccessToken();
    const onAdminPage = window.location.pathname.startsWith('/admin');
    if (!accessToken && !onAdminPage) {
      return false;
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const res = await fetch('/api/archive/write', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean; serviceRoleConfigured?: boolean };
    return Boolean(data.ok && data.serviceRoleConfigured);
  } catch {
    return false;
  }
}

async function upsertRow(
  table: string,
  payload: Record<string, unknown>,
  onConflict: string
): Promise<void> {
  if (await isOnAdminPageAndTryServerMutate({ action: 'upsert', table, payload, onConflict })) {
    return;
  }
  if (await tryServerArchiveWrite({ action: 'upsert', table, payload, onConflict })) {
    return;
  }
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.from(table).upsert(payload, { onConflict });
  } catch (err) {
    console.warn(`Supabase ${table} sync error:`, err);
  }
}

export async function purgeCarFromSupabaseByAdmin(cleanPlate: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const res = await fetch('/api/admin/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'purge_car',
        cleanKenteken: cleanPlate,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncCarToSupabase(car: VolvoCar): Promise<void> {
  // Sla pure, ongeclaimde RDW-registerweergaves van gasten én niet-P80 modellen niet op
  if ((car.isRdwRegisterOnly && !car.specsGeverifieerdDoorEigenaar) || !isStoredVolvoCarP80(car)) {
    return;
  }

  await upsertRow(
    'cars',
    {
      kenteken: car.kenteken,
      clean_kenteken: car.cleanKenteken,
      model: car.model,
      generatie: car.generatie,
      uitvoering: car.uitvoering,
      bouwjaar: car.bouwjaar,
      kleur: normalizeColorDisplayLabel(car.kleur, car.p80KleurCode),
      kleurcode: car.kleurcode || null,
      rdw_kleur: car.rdwKleur || null,
      p80_kleur_code: car.p80KleurCode || null,
      is_rdw_register_only: Boolean(car.isRdwRegisterOnly),
      specs_geverifieerd_door_eigenaar: Boolean(car.specsGeverifieerdDoorEigenaar),
      motor: car.motor,
      motorcode: car.motorcode || null,
      motor_type: car.motorType,
      aandrijving: car.aandrijving,
      speciale_editie: car.specialeEditie || 'Classic',
      brandstof: car.brandstof,
      transmissie: car.transmissie,
      apk_status: car.apkStatus,
      apk_geldig_tot: car.apkGeldigTot || '',
      apk_is_geldig: Boolean(car.apkIsGeldig),
      tellerstand_oordeel: car.tellerstandOordeel,
      historie_score: car.historieScore,
      hero_image: car.heroImage || '',
      rdw_gegevens: car.rdwGegevens,
      statistieken: car.statistieken,
      volgers_aantal: car.volgersAantal,
      laatst_bijgewerkt: car.laatstBijgewerkt || 'Zojuist',
      updated_at: new Date().toISOString(),
    },
    'clean_kenteken'
  );
}

export async function syncTimelineEventToSupabase(event: TimelineEvent): Promise<void> {
  await upsertRow(
    'timeline_events',
    {
      id: event.id,
      car_kenteken: event.carKenteken,
      clean_kenteken: cleanKenteken(event.carKenteken),
      jaar: event.jaar,
      datum: event.datum,
      type: event.type,
      titel: formatPublicTimelineTitle(event.titel),
      omschrijving: formatPublicTimelineDescription(event.omschrijving, event.type),
      auteur: formatPublicAuthorName(event.auteur),
      auteur_rol: event.auteurRol || null,
      badge: event.badge || null,
      kilometerstand: event.kilometerstand ?? null,
      afbeeldingen: event.afbeeldingen || [],
    },
    'id'
  );
}

export async function deleteTimelineEventsByTypeFromSupabase(
  kenteken: string,
  type: TimelineEvent['type']
): Promise<void> {
  const clean = cleanKenteken(kenteken);
  if (
    await isOnAdminPageAndTryServerMutate({
      action: 'delete',
      table: 'timeline_events',
      matchColumn: 'clean_kenteken',
      matchValue: clean,
      matchColumn2: 'type',
      matchValue2: type,
    })
  ) {
    return;
  }
  if (
    await tryServerArchiveWrite({
      action: 'delete',
      table: 'timeline_events',
      matchColumn: 'clean_kenteken',
      matchValue: clean,
      matchColumn2: 'type',
      matchValue2: type,
    })
  ) {
    return;
  }
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client
      .from('timeline_events')
      .delete()
      .eq('clean_kenteken', clean)
      .eq('type', type);
  } catch (err) {
    console.warn('Supabase timeline delete by type error:', err);
  }
}

export async function syncPhotoToSupabase(photo: FotoItem): Promise<void> {
  await upsertRow(
    'photos',
    {
      id: photo.id,
      car_kenteken: photo.carKenteken,
      clean_kenteken: cleanKenteken(photo.carKenteken),
      user_id: photo.userId || null,
      user_email: photo.userEmail ? photo.userEmail.trim().toLowerCase() : null,
      jaar: photo.jaar,
      datum: photo.datum,
      titel: photo.titel,
      omschrijving: photo.omschrijving || '',
      url: photo.url,
      toegevoegd_door: formatPublicAuthorName(photo.toegevoegdDoor),
      tijdperk: photo.tijdperk || '',
    },
    'id'
  );
}

export async function syncMaintenanceToSupabase(item: OnderhoudRecord): Promise<void> {
  await upsertRow(
    'maintenance',
    {
      id: item.id,
      car_kenteken: item.carKenteken,
      clean_kenteken: cleanKenteken(item.carKenteken),
      user_id: item.userId || null,
      user_email: item.userEmail ? item.userEmail.trim().toLowerCase() : null,
      datum: item.datum,
      kilometerstand: item.kilometerstand,
      onderdeel: item.onderdeel,
      omschrijving: item.omschrijving,
      heeft_factuur: Boolean(item.heeftFactuur),
      factuur_referentie: item.factuurReferentie || null,
      afbeeldingen: item.afbeeldingen || [],
      toegevoegd_door: formatPublicAuthorName(item.toegevoegdDoor),
    },
    'id'
  );
}

export async function syncModToSupabase(item: ModificatieRecord): Promise<void> {
  await upsertRow(
    'modifications',
    {
      id: item.id,
      car_kenteken: item.carKenteken,
      clean_kenteken: cleanKenteken(item.carKenteken),
      user_id: item.userId || null,
      user_email: item.userEmail ? item.userEmail.trim().toLowerCase() : null,
      datum: item.datum,
      categorie: item.categorie,
      titel: item.titel,
      omschrijving: item.omschrijving,
      afbeeldingen: item.afbeeldingen || [],
      toegevoegd_door: formatPublicAuthorName(item.toegevoegdDoor),
    },
    'id'
  );
}

export async function syncDamageToSupabase(item: SchadeRecord): Promise<void> {
  await upsertRow(
    'damages',
    {
      id: item.id,
      car_kenteken: item.carKenteken,
      clean_kenteken: cleanKenteken(item.carKenteken),
      user_id: item.userId || null,
      user_email: item.userEmail ? item.userEmail.trim().toLowerCase() : null,
      datum: item.datum,
      omschrijving: item.omschrijving,
      herstelstatus: item.herstelstatus,
      afbeeldingen: item.afbeeldingen || [],
      toegevoegd_door: formatPublicAuthorName(item.toegevoegdDoor),
    },
    'id'
  );
}

export async function syncStoryToSupabase(item: VerhaalRecord): Promise<void> {
  await upsertRow(
    'stories',
    {
      id: item.id,
      car_kenteken: item.carKenteken,
      clean_kenteken: cleanKenteken(item.carKenteken),
      user_id: item.userId || null,
      user_email: item.userEmail ? item.userEmail.trim().toLowerCase() : null,
      datum: item.datum,
      titel: item.titel,
      tekst: item.tekst,
      auteur: formatPublicAuthorName(item.auteur),
      periode: item.periode || null,
      afbeeldingen: item.afbeeldingen || [],
    },
    'id'
  );
}

export async function syncOwnerToSupabase(item: EigenaarRecord): Promise<void> {
  await upsertRow(
    'owners',
    {
      id: item.id,
      car_kenteken: item.carKenteken,
      clean_kenteken: cleanKenteken(item.carKenteken),
      user_id: item.userId || null,
      user_email: item.userEmail ? item.userEmail.trim().toLowerCase() : null,
      naam: formatPublicAuthorName(item.naam),
      periode: item.periode,
      is_huidig: Boolean(item.isHuidig),
      slot_type: item.slotType || null,
      verificatie_niveau: item.verificatieNiveau,
      verificatie_label: item.verificatieLabel,
      bijdragen_aantal: item.bijdragenAantal || 1,
      opmerking: item.opmerking || null,
    },
    'id'
  );
}

export async function syncScrappedToSupabase(item: SloopMelding): Promise<void> {
  await upsertRow(
    'scrapped_vehicles',
    {
      id: item.id,
      kenteken: item.kenteken,
      clean_kenteken: item.cleanKenteken,
      model: item.model,
      handelsbenaming: item.handelsbenaming || null,
      bouwjaar: item.bouwjaar || null,
      was_apk_geldig: Boolean(item.wasApkGeldig),
      reden: item.reden,
      toelichting: item.toelichting || null,
      jaar: item.jaar,
      datum: item.datum,
      gemeld_door: formatPublicAuthorName(item.gemeldDoor),
      bewijs_foto_url: item.bewijsFotoUrl || null,
      verificatie_status: item.verificatieStatus,
    },
    'clean_kenteken'
  );
}

export async function syncProjectToSupabase(item: ProjectMelding): Promise<void> {
  await upsertRow(
    'project_vehicles',
    {
      id: item.id,
      kenteken: item.kenteken,
      clean_kenteken: item.cleanKenteken,
      user_id: item.userId || null,
      user_email: item.userEmail ? item.userEmail.trim().toLowerCase() : null,
      model: item.model,
      handelsbenaming: item.handelsbenaming || null,
      bouwjaar: item.bouwjaar || null,
      fase: item.fase,
      streefjaar: item.streefjaar || null,
      toelichting: item.toelichting || null,
      jaar: item.jaar,
      datum: item.datum,
      gemeld_door: formatPublicAuthorName(item.gemeldDoor),
      project_foto_url: item.projectFotoUrl || null,
      verificatie_status: item.verificatieStatus,
    },
    'clean_kenteken'
  );
}

export async function syncNotificationToSupabase(notif: Melding): Promise<void> {
  await upsertRow(
    'notifications',
    {
      id: notif.id,
      kenteken: notif.kenteken,
      clean_kenteken: cleanKenteken(notif.kenteken),
      auto_model: notif.autoModel,
      titel: notif.titel,
      bericht: notif.bericht,
      tijd: notif.tijd,
      type: notif.type,
    },
    'id'
  );
}

export async function deleteRecordFromSupabase(
  table:
    | 'cars'
    | 'photos'
    | 'owners'
    | 'maintenance'
    | 'modifications'
    | 'damages'
    | 'stories'
    | 'scrapped_vehicles'
    | 'project_vehicles'
    | 'timeline_events'
    | 'notifications',
  column: string,
  value: string,
  actorUserId?: string
): Promise<void> {
  if (
    await isOnAdminPageAndTryServerMutate({
      action: 'delete',
      table,
      matchColumn: column,
      matchValue: value,
    })
  ) {
    return;
  }
  if (
    await tryServerArchiveWrite({
      action: 'delete',
      table,
      matchColumn: column,
      matchValue: value,
      actorUserId,
    })
  ) {
    return;
  }
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.from(table).delete().eq(column, value);
  } catch (err) {
    console.warn(`Supabase delete error (${table}):`, err);
  }
}
