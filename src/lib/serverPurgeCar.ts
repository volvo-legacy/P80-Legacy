import { SupabaseClient } from '@supabase/supabase-js';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';
import { validateP80Platform } from '@/utils/rdwRegister';
import { VolvoModel } from '@/types/volvo';

const MEDIA_BUCKET = 'p80-legacy-media';

const CLEAN_KENTEKEN_TABLES = [
  'photos',
  'owners',
  'timeline_events',
  'maintenance',
  'modifications',
  'damages',
  'stories',
  'scrapped_vehicles',
  'project_vehicles',
  'cars',
] as const;

/**
 * Verwijdert een auto inclusief álle gekoppelde claims, foto's, verhalen,
 * onderhoudsregels, tijdlijn-events, meldingen en geüploade media uit Supabase.
 */
export async function purgeCarCompletelyOnServer(
  supabase: SupabaseClient,
  rawPlate: string
): Promise<{ ok: boolean; cleanPlate: string }> {
  const cleanPlate = cleanKenteken(rawPlate);
  if (!cleanPlate || cleanPlate.length < 4) {
    return { ok: false, cleanPlate };
  }

  const formattedPlate = formatKenteken(cleanPlate);

  // 1. Verwijder geüploade foto's in p80-legacy-media/<cleanPlate.toLowerCase()>/
  try {
    const folder = cleanPlate.toLowerCase();
    const { data: files } = await supabase.storage.from(MEDIA_BUCKET).list(folder, {
      limit: 200,
    });
    if (files && files.length > 0) {
      const paths = files.map((f) => `${folder}/${f.name}`);
      await supabase.storage.from(MEDIA_BUCKET).remove(paths);
    }
  } catch {
    // negeer indien map niet bestaat
  }

  // 2. Verwijder alle gekoppelde tabelrijen op clean_kenteken
  await Promise.allSettled(
    CLEAN_KENTEKEN_TABLES.map((tbl) =>
      supabase.from(tbl).delete().eq('clean_kenteken', cleanPlate)
    )
  );

  // 3. Verwijder meldingen (notifications heeft kolom `kenteken`, geen `clean_kenteken`)
  await Promise.allSettled([
    supabase.from('notifications').delete().eq('kenteken', formattedPlate),
    supabase.from('notifications').delete().eq('kenteken', cleanPlate),
  ]);

  return { ok: true, cleanPlate };
}

/**
 * Controleert alle opgeslagen auto's in Supabase op geldige P80-onderstelkenmerken
 * en verwijdert direct eventuele ingeslopen niet-P80 auto's (zoals C70 II P1 of V70N P2).
 */
export async function sweepAndPurgeNonP80CarsOnServer(
  supabase: SupabaseClient
): Promise<string[]> {
  try {
    const { data: rows, error } = await supabase
      .from('cars')
      .select('clean_kenteken,kenteken,model,bouwjaar,rdw_gegevens');

    if (error || !rows || rows.length === 0) return [];

    const nonP80Plates: string[] = [];

    for (const row of rows as Record<string, unknown>[]) {
      const ck = cleanKenteken(String(row.clean_kenteken || row.kenteken || ''));
      if (!ck) continue;
      const model = (String(row.model || '850') as VolvoModel) || '850';
      const bouwjaar = Number(row.bouwjaar) || 0;
      const rdw = (row.rdw_gegevens || {}) as Record<string, unknown>;

      const check = validateP80Platform({
        cleanKenteken: ck,
        model,
        bouwjaar,
        datumEersteToelating: rdw.datumEersteToelating ? String(rdw.datumEersteToelating) : undefined,
        wielbasis: rdw.wielbasis as number | string | undefined,
      });

      if (!check.valid) {
        nonP80Plates.push(ck);
      }
    }

    if (nonP80Plates.length === 0) return [];

    for (const ck of nonP80Plates) {
      await purgeCarCompletelyOnServer(supabase, ck);
    }

    return nonP80Plates;
  } catch (err) {
    console.error('Non-P80 sweep error:', err);
    return [];
  }
}
