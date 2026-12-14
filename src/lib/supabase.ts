import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  VolvoCar,
  FotoItem,
  OnderhoudRecord,
  ModificatieRecord,
  SchadeRecord,
  VerhaalRecord,
  EigenaarRecord,
  SloopMelding,
} from '../types/volvo.ts';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('placeholder')
);

let cachedClient: SupabaseClient | null = null;

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) {
    return null;
  }
  if (cachedClient) {
    return cachedClient;
  }
  const { createClient } = await import('@supabase/supabase-js');
  cachedClient = createClient(supabaseUrl, supabaseAnonKey);
  return cachedClient;
}

export async function signUpWithSupabase(
  email: string,
  password: string,
  naam: string
): Promise<{ error?: string }> {
  const client = await getSupabaseClient();
  if (!client) return {};
  const { error } = await client.auth.signUp({
    email,
    password,
    options: { data: { naam } },
  });
  return error ? { error: error.message } : {};
}

export async function signInWithSupabase(
  email: string,
  password: string
): Promise<{ ok: boolean; naam?: string; error?: string }> {
  const client = await getSupabaseClient();
  if (!client) return { ok: false };
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return { ok: false, error: 'Onjuist e-mailadres of wachtwoord.' };
  }
  const naam = (data.user.user_metadata?.naam as string | undefined) || email.split('@')[0];
  return { ok: true, naam };
}

export async function signOutFromSupabase(): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  await client.auth.signOut().catch(() => {});
}

/**
 * Uploadt een mediabestand naar Supabase Storage (bucket: p80-legacy-media).
 * Indien Supabase niet is geconfigureerd, converteert de functie het bestand
 * automatisch naar een direct bruikbare data-URL (Base64).
 */
export async function uploadVehicleMedia(
  file: File,
  cleanKenteken: string
): Promise<{ url: string; error?: string }> {
  const client = await getSupabaseClient();
  if (client) {
    try {
      const fileExt = file.name.split('.').pop() || 'jpg';
      const fileName = `${cleanKenteken.toLowerCase()}/${Date.now()}-${Math.random()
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

export async function syncCarToSupabase(car: VolvoCar): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.from('cars').upsert(
      {
        kenteken: car.kenteken,
        clean_kenteken: car.cleanKenteken,
        model: car.model,
        generatie: car.generatie,
        uitvoering: car.uitvoering,
        bouwjaar: car.bouwjaar,
        kleur: car.kleur,
        kleurcode: car.kleurcode,
        motor: car.motor,
        motorcode: car.motorcode,
        motor_type: car.motorType,
        aandrijving: car.aandrijving,
        speciale_editie: car.specialeEditie,
        brandstof: car.brandstof,
        transmissie: car.transmissie,
        apk_status: car.apkStatus,
        apk_geldig_tot: car.apkGeldigTot,
        apk_is_geldig: car.apkIsGeldig,
        tellerstand_oordeel: car.tellerstandOordeel,
        historie_score: car.historieScore,
        hero_image: car.heroImage,
        rdw_gegevens: car.rdwGegevens,
        statistieken: car.statistieken,
        volgers_aantal: car.volgersAantal,
        laatst_bijgewerkt: new Date().toISOString(),
      },
      { onConflict: 'clean_kenteken' }
    );
  } catch (err) {
    console.warn('Supabase car sync error:', err);
  }
}

export async function syncPhotoToSupabase(photo: FotoItem): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.from('photos').insert({
      id: photo.id,
      car_kenteken: photo.carKenteken,
      url: photo.url,
      titel: photo.titel,
      omschrijving: photo.omschrijving,
      jaar: photo.jaar,
      toegevoegd_door: photo.toegevoegdDoor,
    });
  } catch (err) {
    console.warn('Supabase photo sync error:', err);
  }
}

export async function syncMaintenanceToSupabase(item: OnderhoudRecord): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.from('maintenance').insert({
      id: item.id,
      car_kenteken: item.carKenteken,
      datum: item.datum,
      kilometerstand: item.kilometerstand,
      onderdeel: item.onderdeel,
      omschrijving: item.omschrijving,
      uitgevoerd_door: item.toegevoegdDoor,
      heeft_factuur: item.heeftFactuur,
      factuur_referentie: item.factuurReferentie,
    });
  } catch (err) {
    console.warn('Supabase maintenance sync error:', err);
  }
}

export async function syncModToSupabase(item: ModificatieRecord): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.from('modifications').insert({
      id: item.id,
      car_kenteken: item.carKenteken,
      datum: item.datum,
      titel: item.titel,
      categorie: item.categorie,
      omschrijving: item.omschrijving,
      toegevoegd_door: item.toegevoegdDoor,
    });
  } catch (err) {
    console.warn('Supabase mod sync error:', err);
  }
}

export async function syncDamageToSupabase(item: SchadeRecord): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.from('damages').insert({
      id: item.id,
      car_kenteken: item.carKenteken,
      datum: item.datum,
      omschrijving: item.omschrijving,
      herstelstatus: item.herstelstatus,
      gemeld_door: item.toegevoegdDoor,
    });
  } catch (err) {
    console.warn('Supabase damage sync error:', err);
  }
}

export async function syncStoryToSupabase(item: VerhaalRecord): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.from('stories').insert({
      id: item.id,
      car_kenteken: item.carKenteken,
      datum: item.datum,
      titel: item.titel,
      verhaal: item.tekst,
      auteur: item.auteur,
      periode: item.periode,
    });
  } catch (err) {
    console.warn('Supabase story sync error:', err);
  }
}

export async function syncOwnerToSupabase(item: EigenaarRecord): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.from('owners').upsert(
      {
        id: item.id,
        car_kenteken: item.carKenteken,
        naam: item.naam,
        periode: item.periode,
        is_huidig: item.isHuidig,
        verificatie_niveau: item.verificatieNiveau.toString(),
        bewijs_omschrijving: item.opmerking,
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('Supabase owner sync error:', err);
  }
}

export async function syncScrappedToSupabase(item: SloopMelding): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.from('scrapped_vehicles').upsert(
      {
        id: item.id,
        kenteken: item.kenteken,
        clean_kenteken: item.cleanKenteken,
        model: item.model,
        handelsbenaming: item.handelsbenaming,
        bouwjaar: item.bouwjaar,
        was_apk_geldig: item.wasApkGeldig,
        reden: item.reden,
        toelichting: item.toelichting,
        jaar: item.jaar,
        datum: item.datum,
        gemeld_door: item.gemeldDoor,
        bewijs_foto_url: item.bewijsFotoUrl,
        verificatie_status: item.verificatieStatus,
      },
      { onConflict: 'clean_kenteken' }
    );
  } catch (err) {
    console.warn('Supabase scrapped sync error:', err);
  }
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
    | 'scrapped_vehicles',
  column: string,
  value: string
): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;
  try {
    await client.from(table).delete().eq(column, value);
  } catch (err) {
    console.warn(`Supabase delete error (${table}):`, err);
  }
}
