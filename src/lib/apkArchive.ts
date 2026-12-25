import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cleanKenteken } from '../utils/kenteken.ts';
import { getCachedRdwP80Vehicles } from './rdwRegisterCache.ts';

export const APK_ARCHIVE_BUCKET = 'p80-apk-archive';
const DEFECTS_FILENAME = 'apk-defects.json';
const META_FILENAME = 'apk-meta.json';

export interface RdwApkInspectionItem {
  key: string;
  datumFormatted: string;
  datumRaw: string;
  vervaldatumFormatted: string;
  soortMelding: string;
  fromArchiveOnly?: boolean;
  aandachtspunten: {
    code: string;
    omschrijving: string;
    aantal: number;
  }[];
}

/**
 * Compacte opslagvorm per keuring (~55 bytes per keuring) zodat 15+ jaar APK-historie
 * van álle 10.585 Nederlandse P80's minder dan enkele MB's kost.
 */
export interface StoredCompactInspection {
  /** Unieke keuringssleutel: `${datumRaw}-${tijdRaw}` */
  k: string;
  /** Keuringsdatum YYYYMMDD */
  d: string;
  /** Vervaldatum keuring YYYYMMDD */
  v?: string;
  /** Afwijkend soort melding (weggelaten indien standaard 'periodieke controle') */
  s?: string;
  /** Geconstateerde aandachtspunten/gebreken: [gebrekCode, aantal][] */
  a?: [string, number][];
}

export interface ApkArchiveMeta {
  totalVehiclesWithHistory: number;
  totalInspections: number;
  syncedShards: string[];
  baselineCompletedAt?: string;
  lastSyncedAt: string;
  shardCounts: Record<string, { vehicles: number; inspections: number }>;
}

interface RawRdwKeuringRow {
  kenteken?: string;
  meld_datum_door_keuringsinstantie?: string;
  meld_tijd_door_keuringsinstantie?: string;
  soort_melding_ki_omschrijving?: string;
  vervaldatum_keuring?: string;
}

interface RawRdwGebrekConstateringRow {
  kenteken?: string;
  meld_datum_door_keuringsinstantie?: string;
  meld_tijd_door_keuringsinstantie?: string;
  gebrek_identificatie?: string;
  aantal_gebreken_geconstateerd?: string;
}

interface RawRdwGebrekDefRow {
  gebrek_identificatie?: string;
  gebrek_omschrijving?: string;
}

function getServerSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

let bucketChecked = false;
async function ensureApkArchiveBucket(supabase: SupabaseClient): Promise<void> {
  if (bucketChecked) return;
  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    const exists = (buckets || []).some((b) => b.name === APK_ARCHIVE_BUCKET);
    if (!exists) {
      await supabase.storage.createBucket(APK_ARCHIVE_BUCKET, {
        public: false,
        fileSizeLimit: 15 * 1024 * 1024,
      });
    }
    bucketChecked = true;
  } catch {
    // negeer indien al aangemaakt
  }
}

export function formatYyyyMmDd(raw?: string): string {
  if (!raw || raw.length !== 8) return raw || 'Onbekend';
  return `${raw.slice(6, 8)}-${raw.slice(4, 6)}-${raw.slice(0, 4)}`;
}

export function getShardKeyForPlate(cleanPlate: string): string {
  const first = (cleanPlate || '')[0]?.toUpperCase() || 'X';
  return /^[A-Z0-9]$/.test(first) ? first : 'X';
}

function shardFilename(shardKey: string): string {
  return `apk-shard-${shardKey}.json`;
}

/**
 * Voegt bestaande gearchiveerde APK-keuringen en nieuwe RDW-keuringen samen.
 * Oude keuringen worden NOOIT verwijderd; nieuwe keuringen worden toegevoegd!
 */
export function mergeCompactInspections(
  existing: StoredCompactInspection[],
  incoming: StoredCompactInspection[]
): { merged: StoredCompactInspection[]; changed: boolean } {
  const byKey = new Map<string, StoredCompactInspection>();
  for (const item of existing) {
    if (item && item.k && item.d) {
      byKey.set(item.k, item);
    }
  }

  let changed = false;

  for (const inc of incoming) {
    if (!inc || !inc.k || !inc.d) continue;
    const prev = byKey.get(inc.k);
    if (!prev) {
      byKey.set(inc.k, inc);
      changed = true;
    } else {
      const prevDefCount = prev.a?.length || 0;
      const incDefCount = inc.a?.length || 0;
      if ((!prev.v && inc.v) || incDefCount > prevDefCount) {
        byKey.set(inc.k, {
          ...prev,
          v: inc.v || prev.v,
          s: inc.s || prev.s,
          a: incDefCount >= prevDefCount ? inc.a : prev.a,
        });
        changed = true;
      }
    }
  }

  const merged = Array.from(byKey.values()).sort((a, b) => {
    const cmpD = b.d.localeCompare(a.d);
    if (cmpD !== 0) return cmpD;
    return b.k.localeCompare(a.k);
  });

  return { merged, changed };
}

export function expandCompactInspections(
  compactList: StoredCompactInspection[],
  defectsDict: Record<string, string>,
  liveKeysSet?: Set<string>
): RdwApkInspectionItem[] {
  return compactList.map((item) => ({
    key: item.k,
    datumRaw: item.d,
    datumFormatted: formatYyyyMmDd(item.d),
    vervaldatumFormatted: item.v ? formatYyyyMmDd(item.v) : '',
    soortMelding: item.s || 'periodieke controle',
    fromArchiveOnly: liveKeysSet ? !liveKeysSet.has(item.k) : false,
    aandachtspunten: (item.a || []).map(([code, aantal]) => ({
      code,
      omschrijving: defectsDict[code] || `Aandachtspunt code ${code}`,
      aantal,
    })),
  }));
}

function buildCompactFromRawRows(
  keuringRows: RawRdwKeuringRow[],
  gebrekRows: RawRdwGebrekConstateringRow[]
): StoredCompactInspection[] {
  const grouped = new Map<string, StoredCompactInspection>();

  for (const k of keuringRows) {
    const dRaw = (k.meld_datum_door_keuringsinstantie || '').trim();
    const tRaw = (k.meld_tijd_door_keuringsinstantie || '').trim();
    if (!dRaw) continue;
    const key = tRaw ? `${dRaw}-${tRaw}` : dRaw;
    if (grouped.has(key)) continue;

    const matchedDefects = gebrekRows.filter(
      (g) =>
        (g.meld_datum_door_keuringsinstantie || '').trim() === dRaw &&
        (!tRaw || (g.meld_tijd_door_keuringsinstantie || '').trim() === tRaw)
    );

    const soortRaw = (k.soort_melding_ki_omschrijving || '').trim();
    const soortNormalized =
      soortRaw && soortRaw.toLowerCase() !== 'periodieke controle' ? soortRaw : undefined;
    const vervalRaw = (k.vervaldatum_keuring || '').trim() || undefined;

    const defectsCompact: [string, number][] = matchedDefects
      .map((m) => {
        const code = (m.gebrek_identificatie || '').trim();
        const cnt = parseInt(m.aantal_gebreken_geconstateerd || '1', 10) || 1;
        return [code, cnt] as [string, number];
      })
      .filter(([code]) => Boolean(code));

    grouped.set(key, {
      k: key,
      d: dRaw,
      ...(vervalRaw ? { v: vervalRaw } : {}),
      ...(soortNormalized ? { s: soortNormalized } : {}),
      ...(defectsCompact.length > 0 ? { a: defectsCompact } : {}),
    });
  }

  return Array.from(grouped.values()).sort((a, b) => b.d.localeCompare(a.d));
}

// In-memory server caches om Supabase Storage egress minimaal te houden
let memDefectsCache: { dict: Record<string, string>; loadedAt: number } | null = null;
const memShardCache = new Map<
  string,
  { data: Record<string, StoredCompactInspection[]>; loadedAt: number }
>();
const shardWriteLocks = new Map<string, Promise<void>>();
const SHARD_MEM_TTL_MS = 5 * 60 * 1000;
const DEFECTS_MEM_TTL_MS = 6 * 60 * 60 * 1000;

async function getOrSyncDefectsDictionary(
  supabase: SupabaseClient | null,
  forceRefreshFromRdw = false
): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefreshFromRdw && memDefectsCache && now - memDefectsCache.loadedAt < DEFECTS_MEM_TTL_MS) {
    return memDefectsCache.dict;
  }

  if (!forceRefreshFromRdw && supabase) {
    await ensureApkArchiveBucket(supabase);
    const { data } = await supabase.storage.from(APK_ARCHIVE_BUCKET).download(DEFECTS_FILENAME);
    if (data) {
      try {
        const parsed = JSON.parse(await data.text()) as Record<string, string>;
        if (parsed && Object.keys(parsed).length > 100) {
          memDefectsCache = { dict: parsed, loadedAt: now };
          return parsed;
        }
      } catch {
        // haal opnieuw op bij RDW
      }
    }
  }

  // Haal het volledige RDW-gebrekenwoordenboek (~1.000 codes) in één keer op
  const headers: HeadersInit = process.env.RDW_APP_TOKEN
    ? { 'X-App-Token': process.env.RDW_APP_TOKEN }
    : {};
  try {
    const res = await fetch(
      'https://opendata.rdw.nl/resource/hx2c-gt7k.json?$select=gebrek_identificatie,gebrek_omschrijving&$order=ingangsdatum_gebrek%20DESC&$limit=2500',
      { headers, cache: 'no-store' }
    );
    if (res.ok) {
      const rows = (await res.json()) as RawRdwGebrekDefRow[];
      const dict: Record<string, string> = { ...(memDefectsCache?.dict || {}) };
      for (const r of rows) {
        const code = (r.gebrek_identificatie || '').trim();
        const desc = (r.gebrek_omschrijving || '').trim();
        if (code && desc && !dict[code]) {
          dict[code] = desc;
        }
      }
      memDefectsCache = { dict, loadedAt: now };
      if (supabase && Object.keys(dict).length > 0) {
        await ensureApkArchiveBucket(supabase);
        const bytes = new TextEncoder().encode(JSON.stringify(dict));
        await supabase.storage.from(APK_ARCHIVE_BUCKET).upload(DEFECTS_FILENAME, bytes, {
          contentType: 'application/json',
          upsert: true,
        });
      }
      return dict;
    }
  } catch {
    // ignore
  }

  return memDefectsCache?.dict || {};
}

async function loadShard(
  supabase: SupabaseClient | null,
  shardKey: string,
  bypassMemCache = false
): Promise<Record<string, StoredCompactInspection[]>> {
  const now = Date.now();
  const cached = memShardCache.get(shardKey);
  if (!bypassMemCache && cached && now - cached.loadedAt < SHARD_MEM_TTL_MS) {
    return cached.data;
  }

  if (!supabase) return cached?.data || {};
  await ensureApkArchiveBucket(supabase);
  const { data } = await supabase.storage.from(APK_ARCHIVE_BUCKET).download(shardFilename(shardKey));
  if (!data) {
    const empty: Record<string, StoredCompactInspection[]> = {};
    memShardCache.set(shardKey, { data: empty, loadedAt: now });
    return empty;
  }

  try {
    const parsed = JSON.parse(await data.text()) as Record<string, StoredCompactInspection[]>;
    const valid = parsed && typeof parsed === 'object' ? parsed : {};
    memShardCache.set(shardKey, { data: valid, loadedAt: now });
    return valid;
  } catch {
    return {};
  }
}

async function saveShard(
  supabase: SupabaseClient,
  shardKey: string,
  shardData: Record<string, StoredCompactInspection[]>
): Promise<void> {
  await ensureApkArchiveBucket(supabase);
  memShardCache.set(shardKey, { data: shardData, loadedAt: Date.now() });
  const bytes = new TextEncoder().encode(JSON.stringify(shardData));
  await supabase.storage.from(APK_ARCHIVE_BUCKET).upload(shardFilename(shardKey), bytes, {
    contentType: 'application/json',
    upsert: true,
  });
}

/**
 * Haalt voor één kenteken zowel het permanente P80 APK-archief als de live RDW-stand op,
 * voegt ze samen zonder oude keuringen ooit weg te gooien, en slaat eventuele nieuwe keuringen direct bij!
 */
export async function getAndSyncPlateApkHistory(
  rawPlate: string
): Promise<RdwApkInspectionItem[]> {
  const clean = cleanKenteken(rawPlate);
  if (!clean || clean.length < 4 || clean.length > 8) return [];

  const supabase = getServerSupabase();
  const shardKey = getShardKeyForPlate(clean);
  const headers: HeadersInit = process.env.RDW_APP_TOKEN
    ? { 'X-App-Token': process.env.RDW_APP_TOKEN }
    : {};

  const keuringenUrl = `https://opendata.rdw.nl/resource/sgfe-77wx.json?kenteken=${encodeURIComponent(
    clean
  )}&$order=meld_datum_door_keuringsinstantie%20DESC&$limit=20`;
  const gebrekenUrl = `https://opendata.rdw.nl/resource/a34c-vvps.json?kenteken=${encodeURIComponent(
    clean
  )}&$limit=80`;

  const [shardMap, defectsDict, livePair] = await Promise.all([
    loadShard(supabase, shardKey),
    getOrSyncDefectsDictionary(supabase),
    Promise.all([
      fetch(keuringenUrl, { headers, next: { revalidate: 3600 } }).catch(() => null),
      fetch(gebrekenUrl, { headers, next: { revalidate: 3600 } }).catch(() => null),
    ]),
  ]);

  const archivedForPlate = shardMap[clean] || [];
  let liveCompact: StoredCompactInspection[] = [];

  const [kRes, gRes] = livePair;
  if (kRes && kRes.ok) {
    try {
      const kRows = (await kRes.json()) as RawRdwKeuringRow[];
      const gRows: RawRdwGebrekConstateringRow[] =
        gRes && gRes.ok ? ((await gRes.json()) as RawRdwGebrekConstateringRow[]) : [];
      if (Array.isArray(kRows) && kRows.length > 0) {
        liveCompact = buildCompactFromRawRows(kRows, gRows);
      }
    } catch {
      // val terug op archief
    }
  }

  // Controleer of er een glansnieuwe gebrekcode bij zat die nog niet in het woordenboek stond
  const missingCodes: string[] = [];
  for (const item of liveCompact) {
    for (const [code] of item.a || []) {
      if (code && !defectsDict[code]) missingCodes.push(code);
    }
  }
  if (missingCodes.length > 0) {
    await getOrSyncDefectsDictionary(supabase, true);
  }

  const { merged, changed } = mergeCompactInspections(archivedForPlate, liveCompact);

  // Als er vanuit RDW een nieuwe APK-keuring bij is gekomen, schrijf die veilig bij in de shard!
  if (changed && supabase && merged.length > 0) {
    const prevLock = shardWriteLocks.get(shardKey) || Promise.resolve();
    const nextLock = prevLock
      .then(async () => {
        const freshShard = await loadShard(supabase, shardKey, true);
        const remerged = mergeCompactInspections(freshShard[clean] || [], merged);
        if (remerged.changed) {
          freshShard[clean] = remerged.merged;
          await saveShard(supabase, shardKey, freshShard);
        }
      })
      .catch((err) => {
        console.error(`APK shard ${shardKey} write error:`, err);
      });
    shardWriteLocks.set(shardKey, nextLock);
    await nextLock;
  }

  const liveKeysSet = new Set(liveCompact.map((l) => l.k));
  const activeDict = memDefectsCache?.dict || defectsDict;
  return expandCompactInspections(merged, activeDict, liveCompact.length > 0 ? liveKeysSet : new Set());
}

export async function getApkArchiveMeta(): Promise<ApkArchiveMeta | null> {
  const supabase = getServerSupabase();
  if (!supabase) return null;
  await ensureApkArchiveBucket(supabase);
  const { data } = await supabase.storage.from(APK_ARCHIVE_BUCKET).download(META_FILENAME);
  if (!data) return null;
  try {
    return JSON.parse(await data.text()) as ApkArchiveMeta;
  } catch {
    return null;
  }
}

/**
 * Bulksynchronisatie van APK-keuringen voor Nederlandse P80's (nulmeting én wekelijkse aanvulling).
 * Ondersteunt zowel een subset van shards als incrementeel ophalen vanaf `sinceDateYyyyMmDd`.
 */
export async function syncApkArchiveBatch(options?: {
  shards?: string[];
  sinceDateYyyyMmDd?: string;
}): Promise<{
  ok: boolean;
  processedShards: string[];
  allAvailableShards: string[];
  newlyAddedInspections: number;
  meta: ApkArchiveMeta | null;
}> {
  const supabase = getServerSupabase();
  if (!supabase) {
    return {
      ok: false,
      processedShards: [],
      allAvailableShards: [],
      newlyAddedInspections: 0,
      meta: null,
    };
  }

  await ensureApkArchiveBucket(supabase);
  await getOrSyncDefectsDictionary(supabase);

  const allP80 = await getCachedRdwP80Vehicles();
  const platesByShard = new Map<string, string[]>();
  for (const v of allP80) {
    const sk = getShardKeyForPlate(v.cleanKenteken);
    let arr = platesByShard.get(sk);
    if (!arr) {
      arr = [];
      platesByShard.set(sk, arr);
    }
    arr.push(v.cleanKenteken);
  }

  const allAvailableShards = Array.from(platesByShard.keys()).sort();
  const targetShards =
    options?.shards && options.shards.length > 0
      ? options.shards.map((s) => s.toUpperCase()).filter((s) => platesByShard.has(s))
      : allAvailableShards;

  const headers: HeadersInit = process.env.RDW_APP_TOKEN
    ? { 'X-App-Token': process.env.RDW_APP_TOKEN }
    : {};
  const sinceDate =
    options?.sinceDateYyyyMmDd && /^\d{8}$/.test(options.sinceDateYyyyMmDd)
      ? options.sinceDateYyyyMmDd
      : undefined;

  let newlyAddedInspections = 0;

  // Verwerk shards met gecontroleerde parallellie (4 tegelijk) zodat RDW Socrata soepel en razendsnel blijft
  const shardConcurrency = 4;
  const updatedShardCounts: Record<string, { vehicles: number; inspections: number }> = {};

  for (let i = 0; i < targetShards.length; i += shardConcurrency) {
    const slice = targetShards.slice(i, i + shardConcurrency);
    await Promise.all(
      slice.map(async (sk) => {
        const plates = platesByShard.get(sk) || [];
        const existingShard = await loadShard(supabase, sk, true);

        const chunkSize = 150;
        const keuringByPlate = new Map<string, RawRdwKeuringRow[]>();
        const gebrekByPlate = new Map<string, RawRdwGebrekConstateringRow[]>();

        for (let c = 0; c < plates.length; c += chunkSize) {
          const chunk = plates.slice(c, c + chunkSize);
          const inClause = `kenteken in (${chunk.map((p) => `'${p}'`).join(',')})`;
          const whereClause = sinceDate
            ? `${inClause} and meld_datum_door_keuringsinstantie >= '${sinceDate}'`
            : inClause;

          const kUrl = `https://opendata.rdw.nl/resource/sgfe-77wx.json?$select=kenteken,meld_datum_door_keuringsinstantie,meld_tijd_door_keuringsinstantie,soort_melding_ki_omschrijving,vervaldatum_keuring&$where=${encodeURIComponent(
            whereClause
          )}&$limit=5000`;
          const gUrl = `https://opendata.rdw.nl/resource/a34c-vvps.json?$select=kenteken,meld_datum_door_keuringsinstantie,meld_tijd_door_keuringsinstantie,gebrek_identificatie,aantal_gebreken_geconstateerd&$where=${encodeURIComponent(
            whereClause
          )}&$limit=10000`;

          const [kRes, gRes] = await Promise.all([
            fetch(kUrl, { headers, cache: 'no-store' }).catch(() => null),
            fetch(gUrl, { headers, cache: 'no-store' }).catch(() => null),
          ]);

          if (kRes && kRes.ok) {
            const kRows = (await kRes.json()) as RawRdwKeuringRow[];
            for (const kr of kRows) {
              const p = cleanKenteken(kr.kenteken || '');
              if (!p) continue;
              let list = keuringByPlate.get(p);
              if (!list) {
                list = [];
                keuringByPlate.set(p, list);
              }
              list.push(kr);
            }
          }

          if (gRes && gRes.ok) {
            const gRows = (await gRes.json()) as RawRdwGebrekConstateringRow[];
            for (const gr of gRows) {
              const p = cleanKenteken(gr.kenteken || '');
              if (!p) continue;
              let list = gebrekByPlate.get(p);
              if (!list) {
                list = [];
                gebrekByPlate.set(p, list);
              }
              list.push(gr);
            }
          }
        }

        let shardChanged = false;
        for (const [plate, kRows] of keuringByPlate.entries()) {
          const gRows = gebrekByPlate.get(plate) || [];
          const incoming = buildCompactFromRawRows(kRows, gRows);
          const beforeLen = (existingShard[plate] || []).length;
          const { merged, changed } = mergeCompactInspections(existingShard[plate] || [], incoming);
          if (changed) {
            existingShard[plate] = merged;
            shardChanged = true;
            newlyAddedInspections += Math.max(0, merged.length - beforeLen);
          }
        }

        if (shardChanged || Object.keys(existingShard).length > 0) {
          if (shardChanged) {
            await saveShard(supabase, sk, existingShard);
          }
        }

        let shardVehicles = 0;
        let shardInsps = 0;
        for (const list of Object.values(existingShard)) {
          if (Array.isArray(list) && list.length > 0) {
            shardVehicles += 1;
            shardInsps += list.length;
          }
        }
        updatedShardCounts[sk] = { vehicles: shardVehicles, inspections: shardInsps };
      })
    );
  }

  const prevMeta = (await getApkArchiveMeta()) || {
    totalVehiclesWithHistory: 0,
    totalInspections: 0,
    syncedShards: [],
    lastSyncedAt: new Date().toISOString(),
    shardCounts: {},
  };

  const mergedShardCounts = {
    ...(prevMeta.shardCounts || {}),
    ...updatedShardCounts,
  };
  const syncedShards = Array.from(
    new Set([...(prevMeta.syncedShards || []), ...targetShards])
  ).sort();

  let totalVehiclesWithHistory = 0;
  let totalInspections = 0;
  for (const stat of Object.values(mergedShardCounts)) {
    totalVehiclesWithHistory += stat.vehicles || 0;
    totalInspections += stat.inspections || 0;
  }

  const allShardsDone = allAvailableShards.every((s) => syncedShards.includes(s));
  const nowIso = new Date().toISOString();

  const nextMeta: ApkArchiveMeta = {
    totalVehiclesWithHistory,
    totalInspections,
    syncedShards,
    baselineCompletedAt:
      prevMeta.baselineCompletedAt || (allShardsDone ? nowIso : undefined),
    lastSyncedAt: nowIso,
    shardCounts: mergedShardCounts,
  };

  const metaBytes = new TextEncoder().encode(JSON.stringify(nextMeta, null, 2));
  await supabase.storage.from(APK_ARCHIVE_BUCKET).upload(META_FILENAME, metaBytes, {
    contentType: 'application/json',
    upsert: true,
  });

  return {
    ok: true,
    processedShards: targetShards,
    allAvailableShards,
    newlyAddedInspections,
    meta: nextMeta,
  };
}
