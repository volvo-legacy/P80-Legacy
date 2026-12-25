import { getTodayYyyyMmDd, isClassicVolvoModel } from '../utils/kenteken.ts';
import {
  buildRdwRegisterWhereClause,
  isStoredVolvoCarP80,
  mapLocalCarToRegisterVehicle,
  mapRdwRowToRegisterVehicle,
  type RawSocrataVehicleRow,
  validateP80Platform,
} from '../utils/rdwRegister.ts';
import { mapRowToCar } from './supabase.ts';
import type { RdwRegisterVehicle } from '../types/volvo.ts';

const RDW_ENDPOINT = 'https://opendata.rdw.nl/resource/m9d7-ebf2.json';
const RDW_FUEL_ENDPOINT = 'https://opendata.rdw.nl/resource/8ys7-d773.json';

const SELECT_FIELDS = [
  'kenteken',
  'merk',
  'handelsbenaming',
  'variant',
  'uitvoering',
  'inrichting',
  'eerste_kleur',
  'tweede_kleur',
  'cilinderinhoud',
  'aantal_cilinders',
  'wielbasis',
  'lengte',
  'typegoedkeuringsnummer',
  'bruto_bpm',
  'toegestane_maximum_massa_voertuig',
  'datum_eerste_toelating',
  'datum_eerste_tenaamstelling_in_nederland',
  'vervaldatum_apk',
].join(',');

// RDW Open Data wordt één keer per etmaal ververst; 1 uur TTL met stale-while-revalidate op de achtergrond
const CACHE_TTL_MS = 60 * 60 * 1000;

interface RdwP80CacheState {
  vehicles: RdwRegisterVehicle[] | null;
  fetchedAt: number;
  todayStr: string;
  inFlight: Promise<RdwRegisterVehicle[]> | null;
}

const globalForRdw = globalThis as unknown as {
  __p80RdwRegisterCacheV15?: RdwP80CacheState;
};

if (!globalForRdw.__p80RdwRegisterCacheV15) {
  globalForRdw.__p80RdwRegisterCacheV15 = {
    vehicles: null,
    fetchedAt: 0,
    todayStr: '',
    inFlight: null,
  };
}

/**
 * Verrijkt variantloze importauto's (bijv. kale handelsbenaming "850", "V70", "S70", "C70"
 * of "850 TURBO"/"850 T5") met `nettomaximumvermogen` uit de RDW-brandstoftabel (8ys7-d773),
 * zodat ook verborgen 850 R (184 kW), V70 R AWD (184 / 195 kW) en Italiaanse 2.0 T-5R/R imports
 * direct in het Overlevingsregister herkend worden.
 */
async function enrichAmbiguousNoVariantRowsWithPower(
  rawRows: RawSocrataVehicleRow[],
  headers: Record<string, string>
): Promise<void> {
  const candidates = rawRows.filter((r) => {
    if (r.variant && r.variant.trim()) return false;
    const hb = (r.handelsbenaming || '').trim().toUpperCase();
    const isBareModel =
      hb === '850' ||
      hb === 'VOLVO 850' ||
      hb === 'S70' ||
      hb === 'VOLVO S70' ||
      hb === 'V70' ||
      hb === 'VOLVO V70' ||
      hb === 'C70' ||
      hb === 'VOLVO C70';
    const isPotentialSpecialImport =
      isBareModel ||
      r.eerste_kleur === 'GEEL' ||
      /\b(TURBO|T5|T-5|R|AWD)\b/.test(hb);
    return Boolean(r.kenteken && isPotentialSpecialImport);
  });

  if (candidates.length === 0) return;

  const plates = candidates.map((c) => c.kenteken as string);
  const chunkSize = 180;
  const chunks: string[][] = [];
  for (let i = 0; i < plates.length; i += chunkSize) {
    chunks.push(plates.slice(i, i + chunkSize));
  }

  const kwByPlate = new Map<string, string>();

  await Promise.allSettled(
    chunks.map(async (chunk) => {
      const where = `kenteken in (${chunk.map((p) => `'${p}'`).join(',')})`;
      const fuelUrl = `${RDW_FUEL_ENDPOINT}?$select=kenteken,nettomaximumvermogen&$where=${encodeURIComponent(
        where
      )}&$limit=1000`;
      const fRes = await fetch(fuelUrl, { headers, cache: 'no-store' });
      if (!fRes.ok) return;
      const fRows = (await fRes.json()) as {
        kenteken?: string;
        nettomaximumvermogen?: string;
      }[];
      for (const f of fRows) {
        if (!f.kenteken || !f.nettomaximumvermogen) continue;
        const prev = parseFloat(kwByPlate.get(f.kenteken) || '0');
        const curr = parseFloat(f.nettomaximumvermogen);
        if (!Number.isNaN(curr) && curr > prev) {
          kwByPlate.set(f.kenteken, f.nettomaximumvermogen);
        }
      }
    })
  );

  for (const row of candidates) {
    const kw = row.kenteken ? kwByPlate.get(row.kenteken) : undefined;
    if (kw) {
      row.nettomaximumvermogen = kw;
    }
  }
}

async function fetchFullRdwP80Dataset(todayStr: string): Promise<RdwRegisterVehicle[]> {
  const headers: Record<string, string> = {};
  if (process.env.RDW_APP_TOKEN) {
    headers['X-App-Token'] = process.env.RDW_APP_TOKEN;
  }

  const baseWhere = buildRdwRegisterWhereClause({}, todayStr);
  const url = `${RDW_ENDPOINT}?$select=${encodeURIComponent(
    SELECT_FIELDS
  )}&$where=${encodeURIComponent(
    baseWhere
  )}&$order=datum_eerste_toelating ASC, kenteken ASC&$limit=50000`;

  const res = await fetch(url, { headers, cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`RDW Socrata foutstatus ${res.status}`);
  }

  const rawRows = (await res.json()) as (RawSocrataVehicleRow & {
    lengte?: string;
    typegoedkeuringsnummer?: string;
  })[];
  const p80Rows = rawRows.filter((row) => {
    const chk = isClassicVolvoModel(row.handelsbenaming, row.merk || 'VOLVO');
    if (!chk.isSupportedModel || !chk.detectedModel) return false;
    return validateP80Platform({
      cleanKenteken: row.kenteken || '',
      model: chk.detectedModel,
      datumEersteToelating: row.datum_eerste_toelating,
      wielbasis: row.wielbasis,
      lengte: row.lengte,
      variant: row.variant,
      uitvoering: row.uitvoering,
      typegoedkeuringsnummer: row.typegoedkeuringsnummer,
    }).valid;
  });
  await enrichAmbiguousNoVariantRowsWithPower(p80Rows, headers);
  return p80Rows.map((row) => mapRdwRowToRegisterVehicle(row, todayStr));
}

function triggerRefresh(state: RdwP80CacheState, todayStr: string): Promise<RdwRegisterVehicle[]> {
  if (state.inFlight) return state.inFlight;

  const p = fetchFullRdwP80Dataset(todayStr)
    .then((vehicles) => {
      state.vehicles = vehicles;
      state.fetchedAt = Date.now();
      state.todayStr = todayStr;
      state.inFlight = null;
      return vehicles;
    })
    .catch((err) => {
      state.inFlight = null;
      throw err;
    });

  state.inFlight = p;
  return p;
}

export async function getCachedRdwP80Vehicles(): Promise<RdwRegisterVehicle[]> {
  const state = globalForRdw.__p80RdwRegisterCacheV15!;
  const todayStr = getTodayYyyyMmDd();
  const now = Date.now();

  let baseVehicles: RdwRegisterVehicle[];
  if (state.vehicles && state.vehicles.length > 0) {
    const isExpired = now - state.fetchedAt >= CACHE_TTL_MS || state.todayStr !== todayStr;
    if (isExpired && !state.inFlight) {
      triggerRefresh(state, todayStr).catch(() => {});
    }
    baseVehicles = state.vehicles;
  } else {
    baseVehicles = await triggerRefresh(state, todayStr);
  }

  return mergeVerifiedSupabaseOverrides(baseVehicles);
}

let cachedOverrides: { map: Map<string, RdwRegisterVehicle>; fetchedAt: number } | null = null;
const OVERRIDES_TTL_MS = 15 * 1000;

async function fetchSupabaseVerifiedOverrides(): Promise<Map<string, RdwRegisterVehicle>> {
  const now = Date.now();
  if (cachedOverrides && now - cachedOverrides.fetchedAt < OVERRIDES_TTL_MS) {
    return cachedOverrides.map;
  }

  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!sbUrl || !sbKey) {
    return new Map();
  }

  try {
    const res = await fetch(
      `${sbUrl}/rest/v1/cars?specs_geverifieerd_door_eigenaar=eq.true&select=*`,
      {
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
        },
        cache: 'no-store',
      }
    );
    if (!res.ok) {
      return cachedOverrides?.map || new Map();
    }
    const rows = (await res.json()) as Record<string, unknown>[];
    const map = new Map<string, RdwRegisterVehicle>();
    for (const row of rows) {
      const car = mapRowToCar(row);
      if (!car.specsGeverifieerdDoorEigenaar || !isStoredVolvoCarP80(car)) continue;
      const mapped = mapLocalCarToRegisterVehicle(car);
      map.set(mapped.cleanKenteken, mapped);
    }
    cachedOverrides = { map, fetchedAt: now };
    return map;
  } catch {
    return cachedOverrides?.map || new Map();
  }
}

async function mergeVerifiedSupabaseOverrides(
  baseVehicles: RdwRegisterVehicle[]
): Promise<RdwRegisterVehicle[]> {
  const overrides = await fetchSupabaseVerifiedOverrides();
  if (overrides.size === 0) return baseVehicles;

  return baseVehicles.map((rawV) => {
    const ov = overrides.get(rawV.cleanKenteken);
    if (!ov) return rawV;
    return {
      ...ov,
      // Behoud altijd de exacte RDW-toelatingsdatum, live APK-status en NL/Import-herkomst voor zuivere sortering
      datumEersteToelating:
        rawV.datumEersteToelating && rawV.datumEersteToelating !== 'Onbekend'
          ? rawV.datumEersteToelating
          : ov.datumEersteToelating,
      apkGeldigTot: rawV.apkGeldigTot,
      apkVervaldatumRaw: rawV.apkVervaldatumRaw,
      apkIsGeldig: rawV.apkIsGeldig,
      isOrigineelNL: rawV.isOrigineelNL,
    };
  });
}
