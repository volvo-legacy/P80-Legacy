import { SupabaseClient } from '@supabase/supabase-js';
import { cleanKenteken, formatKenteken, getTodayYyyyMmDd } from '@/utils/kenteken';
import {
  mapFullRdwVehicleToVolvoCar,
  RawRdwFuelRow,
  RawRdwFullVehicleRow,
  validateP80Platform,
} from '@/utils/rdwRegister';
import { normalizeColorDisplayLabel } from '@/data/p80Colors';
import {
  formatPublicAuthorName,
  formatPublicTimelineDescription,
  formatPublicTimelineTitle,
  sanitizeNotificationMessage,
} from '@/utils/privacy';
import { calculateHistorieScore } from '@/utils/score';
import { TimelineEvent, VolvoCar, VolvoModel } from '@/types/volvo';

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

function buildCarRowPayload(car: VolvoCar) {
  return {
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
    laatst_bijgewerkt: car.laatstBijgewerkt || 'Cloud Archief',
    updated_at: new Date().toISOString(),
  };
}

export interface ArchiveHealSummary {
  purgedNonP80Plates: string[];
  restoredCarPlates: string[];
  deduplicatedOwnersCount: number;
  cleanedLegacyEventsCount: number;
  sanitizedNamesCount: number;
}

/**
 * Volledige automatische integriteitscontrole & herstel op serverniveau:
 * 1) Weert en verwijdert eventuele niet-P80 auto's (ook uit wees-claims zoals 08-PP-JS).
 * 2) Herstelt ontbrekende `cars`-rijen voor échte P80's waarvan al wel claims/foto's/bijdragen in Supabase staan.
 * 3) Ontdubbelt per ongeluk dubbel ingediende claims (+ dubbele tijdlijn/meldingen) op hetzelfde kenteken.
 * 4) Ruimt oude dag-1 `type='foto'` events op en kort eventuele volledige achternamen AVG-proof af.
 */
export async function sweepAndPurgeNonP80CarsOnServer(
  supabase: SupabaseClient
): Promise<string[]> {
  const res = await reconcileAndHealArchiveOnServer(supabase);
  return res.purgedNonP80Plates;
}

export async function reconcileAndHealArchiveOnServer(
  supabase: SupabaseClient
): Promise<ArchiveHealSummary> {
  const summary: ArchiveHealSummary = {
    purgedNonP80Plates: [],
    restoredCarPlates: [],
    deduplicatedOwnersCount: 0,
    cleanedLegacyEventsCount: 0,
    sanitizedNamesCount: 0,
  };

  try {
    const [
      carsRes,
      ownersRes,
      photosRes,
      storiesRes,
      maintRes,
      modsRes,
      damagesRes,
      projectsRes,
      scrappedRes,
      timelineRes,
      notifsRes,
    ] = await Promise.all([
      supabase.from('cars').select('*'),
      supabase.from('owners').select('*').order('created_at', { ascending: false }),
      supabase.from('photos').select('*').order('created_at', { ascending: false }),
      supabase.from('stories').select('*'),
      supabase.from('maintenance').select('*'),
      supabase.from('modifications').select('*'),
      supabase.from('damages').select('*'),
      supabase.from('project_vehicles').select('*'),
      supabase.from('scrapped_vehicles').select('*'),
      supabase.from('timeline_events').select('*').order('created_at', { ascending: false }),
      supabase.from('notifications').select('*').order('created_at', { ascending: false }),
    ]);

    const carsRows = (carsRes.data || []) as Record<string, unknown>[];
    let ownersRows = (ownersRes.data || []) as Record<string, unknown>[];
    const photosRows = (photosRes.data || []) as Record<string, unknown>[];
    const storiesRows = (storiesRes.data || []) as Record<string, unknown>[];
    const maintRows = (maintRes.data || []) as Record<string, unknown>[];
    const modsRows = (modsRes.data || []) as Record<string, unknown>[];
    const damagesRows = (damagesRes.data || []) as Record<string, unknown>[];
    const projectsRows = (projectsRes.data || []) as Record<string, unknown>[];
    const scrappedRows = (scrappedRes.data || []) as Record<string, unknown>[];
    const timelineRows = (timelineRes.data || []) as Record<string, unknown>[];
    const notifsRows = (notifsRes.data || []) as Record<string, unknown>[];

    // -------------------------------------------------------------------------
    // STAP 1: Controleer opgeslagen `cars` op P80-onderstel
    // -------------------------------------------------------------------------
    const validCarByPlate = new Map<string, Record<string, unknown>>();
    const purgedSet = new Set<string>();

    for (const row of carsRows) {
      const ck = cleanKenteken(String(row.clean_kenteken || row.kenteken || ''));
      if (!ck) continue;
      const model = (String(row.model || '850') as VolvoModel) || '850';
      const bouwjaar = Number(row.bouwjaar) || 0;
      const rdw = (row.rdw_gegevens || {}) as Record<string, unknown>;

      const check = validateP80Platform({
        cleanKenteken: ck,
        model,
        bouwjaar,
        datumEersteToelating: rdw.datumEersteToelating
          ? String(rdw.datumEersteToelating)
          : undefined,
        wielbasis: rdw.wielbasis as number | string | undefined,
      });

      if (!check.valid) {
        await purgeCarCompletelyOnServer(supabase, ck);
        purgedSet.add(ck);
        summary.purgedNonP80Plates.push(ck);
      } else {
        validCarByPlate.set(ck, row);
      }
    }

    // Herstel eventueel verkeerd overgenomen kleurnaam op 850 T-5R (groene 850 T-5R is ALTIJD 421 Dark Olive Pearl, nooit Tropic Green)
    for (const car of carsRows) {
      const ck = cleanKenteken(String(car.clean_kenteken || car.kenteken || ''));
      if (!ck || purgedSet.has(ck)) continue;
      const isT5R =
        String(car.speciale_editie || '') === 'T-5R' ||
        /(?:^|[\s0-9\-])T[\s\-]*5[\s\-]*R\b/i.test(String(car.uitvoering || ''));
      const isGreen = String(car.rdw_kleur || '').toUpperCase() === 'GROEN';
      const is850 = String(car.model || '') === '850';
      if (isT5R && is850 && isGreen && String(car.kleur || '').includes('Tropic')) {
        await supabase
          .from('cars')
          .update({
            kleur: 'Dark Olive Pearl · 421',
            p80_kleur_code: '421',
            kleurcode: '#14532D',
          })
          .eq('clean_kenteken', ck);
      }
    }

    // -------------------------------------------------------------------------
    // STAP 2: Ontdubbel per ongeluk 2× ingediende eigendomsclaims (+ tijdlijn/meldingen)
    // -------------------------------------------------------------------------
    // Sorteer zodat `is_huidig = true` altijd voorrang heeft bij ontdubbeling
    ownersRows.sort((a, b) => Number(Boolean(b.is_huidig)) - Number(Boolean(a.is_huidig)));

    const seenOwnerKeys = new Set<string>();
    const seenCurrentPlateSet = new Set<string>();
    const duplicateOwnerIds: string[] = [];
    const deduplicatedOwners: Record<string, unknown>[] = [];

    for (const o of ownersRows) {
      const ck = cleanKenteken(String(o.clean_kenteken || o.car_kenteken || ''));
      if (!ck || purgedSet.has(ck)) continue;
      const ident = String(
        o.user_id ||
          (o.user_email ? String(o.user_email).toLowerCase().trim() : '') ||
          formatPublicAuthorName(String(o.naam || '')).toLowerCase()
      );
      const per = String(o.periode || '').trim().toLowerCase();
      const startTok = (per.match(/^(\d{2}-\d{2}-\d{4}|\d{4})/) || [])[1] || per;
      const key = `${ck}::${ident}::${startTok}`;
      const isCur = Boolean(o.is_huidig) || String(o.slot_type || '') === 'huidig';
      const curPlateUserKey = `${ck}::${ident}::huidig`;

      if (
        (ident && startTok && seenOwnerKeys.has(key)) ||
        (isCur && ident && seenCurrentPlateSet.has(curPlateUserKey))
      ) {
        duplicateOwnerIds.push(String(o.id));
      } else {
        seenOwnerKeys.add(key);
        if (isCur && ident) seenCurrentPlateSet.add(curPlateUserKey);
        deduplicatedOwners.push(o);
      }
    }

    if (duplicateOwnerIds.length > 0) {
      await supabase.from('owners').delete().in('id', duplicateOwnerIds);
      ownersRows = deduplicatedOwners;
      summary.deduplicatedOwnersCount += duplicateOwnerIds.length;
    }

    // Herstel claims waarbij de eigenaar per ongeluk op '1e eigenaar'/'voormalig' klikte
    // terwijl hij expliciet '... - heden' invulde op een auto zonder andere huidige eigenaar
    const platesWithCurrentOwner = new Set<string>();
    for (const o of ownersRows) {
      if (Boolean(o.is_huidig)) {
        platesWithCurrentOwner.add(cleanKenteken(String(o.clean_kenteken || o.car_kenteken || '')));
      }
    }
    for (const o of ownersRows) {
      const ck = cleanKenteken(String(o.clean_kenteken || o.car_kenteken || ''));
      if (!ck || purgedSet.has(ck) || platesWithCurrentOwner.has(ck)) continue;
      const per = String(o.periode || '').trim();
      const startYearMatch = per.match(/\b(19\d{2}|20\d{2})\b/);
      const startYear = startYearMatch ? parseInt(startYearMatch[1], 10) : 0;
      if (/\b(heden|present)\s*$/i.test(per) && startYear >= 2006) {
        await supabase
          .from('owners')
          .update({
            is_huidig: true,
            slot_type: 'huidig',
            opmerking: 'Huidige eigenaar geregistreerd',
          })
          .eq('id', String(o.id));
        o.is_huidig = true;
        o.slot_type = 'huidig';
        platesWithCurrentOwner.add(ck);
      }
    }

    // Ontdubbel bijbehorende dubbele eigenaar-events en claim-meldingen + verwijder oude 'foto'-events
    const seenTimelineOwnerKeys = new Set<string>();
    const timelineIdsToDelete: string[] = [];

    for (const t of timelineRows) {
      const id = String(t.id || '');
      const tp = String(t.type || '');
      const ck = cleanKenteken(String(t.clean_kenteken || t.car_kenteken || ''));
      if (purgedSet.has(ck)) continue;

      if (tp === 'foto') {
        timelineIdsToDelete.push(id);
        continue;
      }
      if (tp === 'eigenaar') {
        const authNorm = formatPublicAuthorName(String(t.auteur || '')).toLowerCase();
        const datNorm = String(t.datum || '').trim().toLowerCase();
        const key = `${ck}::${authNorm}::${datNorm}`;
        if (seenTimelineOwnerKeys.has(key)) {
          timelineIdsToDelete.push(id);
        } else {
          seenTimelineOwnerKeys.add(key);
        }
      }
    }

    if (timelineIdsToDelete.length > 0) {
      await supabase.from('timeline_events').delete().in('id', timelineIdsToDelete);
      summary.cleanedLegacyEventsCount += timelineIdsToDelete.length;
    }

    const seenNotifClaimKeys = new Set<string>();
    const notifIdsToDelete: string[] = [];

    for (const n of notifsRows) {
      const id = String(n.id || '');
      const tp = String(n.type || '');
      const ck = cleanKenteken(String(n.kenteken || ''));
      if (purgedSet.has(ck)) continue;

      if (tp === 'foto') {
        notifIdsToDelete.push(id);
        continue;
      }
      if (tp === 'claim') {
        const msgNorm = sanitizeNotificationMessage(String(n.bericht || '')).toLowerCase();
        const key = `${ck}::${msgNorm}`;
        if (seenNotifClaimKeys.has(key)) {
          notifIdsToDelete.push(id);
        } else {
          seenNotifClaimKeys.add(key);
        }
      }
    }

    if (notifIdsToDelete.length > 0) {
      await supabase.from('notifications').delete().in('id', notifIdsToDelete);
      summary.cleanedLegacyEventsCount += notifIdsToDelete.length;
    }

    // -------------------------------------------------------------------------
    // STAP 3: Herstel ontbrekende `cars`-rijen (of verwijder niet-P80 wees-claims zoals 08-PP-JS)
    // -------------------------------------------------------------------------
    const referencedPlates = new Set<string>();
    const collectPlates = (rows: Record<string, unknown>[]) => {
      for (const r of rows) {
        const ck = cleanKenteken(String(r.clean_kenteken || r.car_kenteken || r.kenteken || ''));
        if (ck && !purgedSet.has(ck)) referencedPlates.add(ck);
      }
    };
    collectPlates(ownersRows);
    collectPlates(photosRows);
    collectPlates(storiesRows);
    collectPlates(maintRows);
    collectPlates(modsRows);
    collectPlates(damagesRows);
    collectPlates(projectsRows);
    collectPlates(scrappedRows);

    const missingPlates = Array.from(referencedPlates).filter((ck) => !validCarByPlate.has(ck));

    if (missingPlates.length > 0) {
      const todayStr = getTodayYyyyMmDd();
      const headers: Record<string, string> = {};
      if (process.env.RDW_APP_TOKEN) {
        headers['X-App-Token'] = process.env.RDW_APP_TOKEN;
      }

      for (const ck of missingPlates) {
        try {
          const [vRes, fRes] = await Promise.all([
            fetch(`https://opendata.rdw.nl/resource/m9d7-ebf2.json?kenteken=${ck}`, {
              headers,
              cache: 'no-store',
            }),
            fetch(`https://opendata.rdw.nl/resource/8ys7-d773.json?kenteken=${ck}`, {
              headers,
              cache: 'no-store',
            }),
          ]);

          if (!vRes.ok) continue;
          const vRows = (await vRes.json()) as RawRdwFullVehicleRow[];
          if (!vRows || vRows.length === 0) continue;
          const fRows: RawRdwFuelRow[] = fRes.ok ? await fRes.json() : [];

          const mapped = mapFullRdwVehicleToVolvoCar(vRows[0], fRows, todayStr);
          if (!mapped.ok) {
            if (mapped.status === 422) {
              await purgeCarCompletelyOnServer(supabase, ck);
              purgedSet.add(ck);
              summary.purgedNonP80Plates.push(ck);
            }
            continue;
          }

          const carPhotos = photosRows.filter(
            (p) => cleanKenteken(String(p.clean_kenteken || p.car_kenteken || '')) === ck
          );
          const ownerCount = ownersRows.filter(
            (o) => cleanKenteken(String(o.clean_kenteken || o.car_kenteken || '')) === ck
          ).length;
          const maintForCar = maintRows.filter(
            (m) => cleanKenteken(String(m.clean_kenteken || m.car_kenteken || '')) === ck
          );
          const modCount = modsRows.filter(
            (m) => cleanKenteken(String(m.clean_kenteken || m.car_kenteken || '')) === ck
          ).length;
          const storyCount = storiesRows.filter(
            (s) => cleanKenteken(String(s.clean_kenteken || s.car_kenteken || '')) === ck
          ).length;
          const projRec = projectsRows.find(
            (p) => cleanKenteken(String(p.clean_kenteken || p.kenteken || '')) === ck
          );
          const scrapRec = scrappedRows.find(
            (s) => cleanKenteken(String(s.clean_kenteken || s.kenteken || '')) === ck
          );

          const stats = {
            bekendeEigenaren: Math.max(1, ownerCount),
            aantalFotos: carPhotos.length,
            aantalOnderhoud: maintForCar.length,
            aantalModificaties: modCount,
            aantalVerhalen: storyCount,
            aantalDocumenten: 1 + maintForCar.filter((m) => Boolean(m.heeft_factuur)).length,
          };

          const firstPhotoUrl =
            (carPhotos[0]?.url ? String(carPhotos[0].url) : '') ||
            (projRec?.project_foto_url ? String(projRec.project_foto_url) : '') ||
            (scrapRec?.bewijs_foto_url ? String(scrapRec.bewijs_foto_url) : '');

          const hydratedCar: VolvoCar = {
            ...mapped.car,
            isRdwRegisterOnly: false,
            heroImage: firstPhotoUrl,
            statistieken: stats,
            historieScore: calculateHistorieScore(stats, mapped.car.apkIsGeldig),
            laatstBijgewerkt: 'Hersteld vanuit community-bijdrage',
          };

          const payload = buildCarRowPayload(hydratedCar);
          const { error: upErr } = await supabase
            .from('cars')
            .upsert(payload, { onConflict: 'clean_kenteken' });

          if (!upErr) {
            summary.restoredCarPlates.push(ck);
            validCarByPlate.set(ck, payload);
          }
        } catch {
          // ga door met volgende auto
        }
      }
    }

    // -------------------------------------------------------------------------
    // STAP 4: Synchroniseer tellers & hero_image op bestaande `cars` waar nodig
    // -------------------------------------------------------------------------
    for (const [ck, row] of validCarByPlate.entries()) {
      if (purgedSet.has(ck) || summary.restoredCarPlates.includes(ck)) continue;
      const carPhotos = photosRows.filter(
        (p) => cleanKenteken(String(p.clean_kenteken || p.car_kenteken || '')) === ck
      );
      const ownerCount = ownersRows.filter(
        (o) => cleanKenteken(String(o.clean_kenteken || o.car_kenteken || '')) === ck
      ).length;
      const maintForCar = maintRows.filter(
        (m) => cleanKenteken(String(m.clean_kenteken || m.car_kenteken || '')) === ck
      );
      const modCount = modsRows.filter(
        (m) => cleanKenteken(String(m.clean_kenteken || m.car_kenteken || '')) === ck
      ).length;
      const storyCount = storiesRows.filter(
        (s) => cleanKenteken(String(s.clean_kenteken || s.car_kenteken || '')) === ck
      ).length;
      const hasActivity =
        ownerCount > 0 ||
        carPhotos.length > 0 ||
        maintForCar.length > 0 ||
        modCount > 0 ||
        storyCount > 0;

      const curStats = (row.statistieken || {}) as Record<string, unknown>;
      const nextStats = {
        bekendeEigenaren: Math.max(1, ownerCount),
        aantalFotos: carPhotos.length,
        aantalOnderhoud: maintForCar.length,
        aantalModificaties: modCount,
        aantalVerhalen: storyCount,
        aantalDocumenten: 1 + maintForCar.filter((m) => Boolean(m.heeft_factuur)).length,
      };
      const curHero = String(row.hero_image || '');
      const nextHero = curHero || (carPhotos[0]?.url ? String(carPhotos[0].url) : '');
      const nextScore = calculateHistorieScore(nextStats, Boolean(row.apk_is_geldig));
      const nextRdwOnly = hasActivity ? false : Boolean(row.is_rdw_register_only);

      // Controleer of een groene 850 T-5R per ongeluk nog Tropic Green in zijn label had staan
      const isCarT5R =
        String(row.speciale_editie || '') === 'T-5R' ||
        /(?:^|[\s0-9\-])T[\s\-]*5[\s\-]*R\b/i.test(String(row.uitvoering || ''));
      const isCarGreen = String(row.rdw_kleur || '').toUpperCase() === 'GROEN';
      const isCar850 = String(row.model || '') === '850';
      const needsGreenT5RFix =
        isCarT5R && isCar850 && isCarGreen && String(row.kleur || '').includes('Tropic');

      const statsChanged =
        Number(curStats.bekendeEigenaren) !== nextStats.bekendeEigenaren ||
        Number(curStats.aantalFotos) !== nextStats.aantalFotos ||
        Number(curStats.aantalOnderhoud) !== nextStats.aantalOnderhoud ||
        Number(curStats.aantalModificaties) !== nextStats.aantalModificaties ||
        Number(curStats.aantalVerhalen) !== nextStats.aantalVerhalen ||
        curHero !== nextHero ||
        Boolean(row.is_rdw_register_only) !== nextRdwOnly ||
        needsGreenT5RFix;

      if (statsChanged) {
        const patch: Record<string, unknown> = {
          is_rdw_register_only: nextRdwOnly,
          hero_image: nextHero,
          statistieken: nextStats,
          historie_score: nextScore,
        };
        if (needsGreenT5RFix) {
          patch.kleur = 'Dark Olive Pearl · 421';
          patch.p80_kleur_code = '421';
          patch.kleurcode = '#14532D';
        }
        await supabase.from('cars').update(patch).eq('clean_kenteken', ck);
      }
    }

    // -------------------------------------------------------------------------
    // STAP 5: Kort resterende volledige achternamen uit dag 1 AVG-proof af
    // -------------------------------------------------------------------------
    const sanitizeCol = async (
      table: string,
      rows: Record<string, unknown>[],
      col: string
    ) => {
      for (const r of rows) {
        const id = String(r.id || '');
        const ck = cleanKenteken(String(r.clean_kenteken || r.car_kenteken || r.kenteken || ''));
        if (!id || purgedSet.has(ck)) continue;
        const orig = String(r[col] || '');
        const clean = formatPublicAuthorName(orig);
        if (orig && clean && orig !== clean) {
          await supabase.from(table).update({ [col]: clean }).eq('id', id);
          summary.sanitizedNamesCount += 1;
        }
      }
    };

    await Promise.allSettled([
      sanitizeCol('owners', ownersRows, 'naam'),
      sanitizeCol('photos', photosRows, 'toegevoegd_door'),
      sanitizeCol('stories', storiesRows, 'auteur'),
      sanitizeCol('maintenance', maintRows, 'toegevoegd_door'),
      sanitizeCol('modifications', modsRows, 'toegevoegd_door'),
      sanitizeCol('project_vehicles', projectsRows, 'gemeld_door'),
      sanitizeCol('scrapped_vehicles', scrappedRows, 'gemeld_door'),
    ]);

    for (const t of timelineRows) {
      const id = String(t.id || '');
      const ck = cleanKenteken(String(t.clean_kenteken || t.car_kenteken || ''));
      if (!id || purgedSet.has(ck) || timelineIdsToDelete.includes(id)) continue;
      const tp = (String(t.type || 'verhaal') as TimelineEvent['type']) || 'verhaal';
      const origTitel = String(t.titel || '');
      const origOmschr = String(t.omschrijving || '');
      const origAuteur = String(t.auteur || '');
      const nextTitel = formatPublicTimelineTitle(origTitel);
      const nextOmschr = formatPublicTimelineDescription(origOmschr, tp);
      const nextAuteur = formatPublicAuthorName(origAuteur);
      if (origTitel !== nextTitel || origOmschr !== nextOmschr || origAuteur !== nextAuteur) {
        await supabase
          .from('timeline_events')
          .update({ titel: nextTitel, omschrijving: nextOmschr, auteur: nextAuteur })
          .eq('id', id);
        summary.sanitizedNamesCount += 1;
      }
    }

    for (const n of notifsRows) {
      const id = String(n.id || '');
      const ck = cleanKenteken(String(n.kenteken || ''));
      if (!id || purgedSet.has(ck) || notifIdsToDelete.includes(id)) continue;
      const origTitel = String(n.titel || '');
      const origBericht = String(n.bericht || '');
      const nextTitel = sanitizeNotificationMessage(origTitel);
      const nextBericht = sanitizeNotificationMessage(origBericht);
      if (origTitel !== nextTitel || origBericht !== nextBericht) {
        await supabase
          .from('notifications')
          .update({ titel: nextTitel, bericht: nextBericht })
          .eq('id', id);
        summary.sanitizedNamesCount += 1;
      }
    }

    return summary;
  } catch (err) {
    console.error('Archive heal error:', err);
    return summary;
  }
}
