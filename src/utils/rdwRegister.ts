import type { RdwColor, RdwRegisterFilters, RdwRegisterVehicle, VolvoCar, VolvoModel } from '../types/volvo.ts';
import { cleanKenteken, formatKenteken, isClassicVolvoModel } from './kenteken.ts';
import { RDW_KLEUREN } from '../data/p80Colors.ts';

const VALID_RDW_COLORS = new Set<string>([
  'BLAUW',
  'ROOD',
  'ZWART',
  'GRIJS',
  'GROEN',
  'WIT',
  'GEEL',
  'ORANJE',
  'BRUIN',
  'PAARS',
  'BEIGE',
]);

const VALID_CARROSSERIE = new Set<string>(['stationwagen', 'sedan', 'coupe', 'cabriolet']);

export function sanitizeSoqlInput(raw: string): string {
  return raw
    .toUpperCase()
    .trim()
    .replace(/[^A-Z0-9 .\-]/g, '')
    .slice(0, 40);
}

export function formatRdwYyyyMmDd(raw?: string): string {
  if (!raw || raw.length !== 8) return 'Onbekend';
  return `${raw.slice(6, 8)}-${raw.slice(4, 6)}-${raw.slice(0, 4)}`;
}

export function normalizeCarrosserieLabel(raw?: string): string {
  const lower = (raw || '').toLowerCase().trim();
  if (lower.includes('station')) return 'Stationwagen';
  if (lower.includes('sedan')) return 'Sedan';
  if (lower.includes('cabrio') || lower.includes('convert')) return 'Cabriolet';
  if (lower.includes('coup')) return 'Coupé';
  if (!lower || lower === 'niet geregistreerd') return 'Personenauto';
  return raw!.charAt(0).toUpperCase() + raw!.slice(1).toLowerCase();
}

export function buildRdwRegisterWhereClause(
  filters: RdwRegisterFilters,
  todayYyyyMmDd: string
): string {
  const todayInt = parseInt(todayYyyyMmDd, 10) || 20260101;
  const clauses: string[] = ["merk='VOLVO'", "voertuigsoort='Personenauto'"];

  // 1. P80 Model filter
  const model = (filters.model || 'ALL').toUpperCase();
  const c850 = "handelsbenaming like '%850%'";
  const cS70 = "handelsbenaming like '%S70%' and datum_eerste_toelating <= 20011231";
  const cV70 =
    "handelsbenaming like '%V70%' and datum_eerste_toelating <= 20010601 and wielbasis between 264 and 268";
  const cC70 =
    "handelsbenaming like '%C70%' and handelsbenaming not like '%XC70%' and datum_eerste_toelating <= 20051231";

  if (model === '850') {
    clauses.push(`(${c850})`);
  } else if (model === 'S70') {
    clauses.push(`(${cS70})`);
  } else if (model === 'V70') {
    clauses.push(`(${cV70})`);
  } else if (model === 'C70') {
    clauses.push(`(${cC70})`);
  } else {
    clauses.push(`((${c850}) or (${cS70}) or (${cV70}) or (${cC70}))`);
  }

  // 2. Carrosserie (inrichting)
  const carrosserie = (filters.carrosserie || 'ALL').toLowerCase();
  if (VALID_CARROSSERIE.has(carrosserie)) {
    clauses.push(`inrichting='${carrosserie}'`);
  }

  // 3. APK status
  const apk = (filters.apk || 'ALL').toUpperCase();
  if (apk === 'MET_APK') {
    clauses.push(`vervaldatum_apk >= ${todayInt}`);
  } else if (apk === 'ZONDER_APK') {
    clauses.push(`(vervaldatum_apk < ${todayInt} or vervaldatum_apk is null)`);
  }

  // 4. RDW Kleur
  const kleur = (filters.kleur || 'ALL').toUpperCase();
  if (VALID_RDW_COLORS.has(kleur)) {
    clauses.push(`eerste_kleur='${kleur}'`);
  }

  // 5. Motor / Cilinderinhoud
  const motor = (filters.motor || 'ALL').toUpperCase();
  if (motor === '2.3') {
    clauses.push(
      "(cilinderinhoud between 2300 and 2360 or handelsbenaming like '%2.3%' or handelsbenaming like '%T5%' or handelsbenaming like '%T-5%')"
    );
  } else if (motor === '2.5') {
    clauses.push('(cilinderinhoud between 2400 and 2454)');
  } else if (motor === '2.0') {
    clauses.push('(cilinderinhoud between 1950 and 2050)');
  } else if (motor === 'TDI') {
    clauses.push(
      "(cilinderinhoud between 2455 and 2500 or handelsbenaming like '%TDI%' or handelsbenaming like '%DIESEL%')"
    );
  }

  // 6. Bouwjaar bereik
  if (filters.bouwjaarVan && /^\d{4}$/.test(filters.bouwjaarVan)) {
    const yFrom = parseInt(filters.bouwjaarVan, 10);
    if (yFrom >= 1990 && yFrom <= 2006) {
      clauses.push(`datum_eerste_toelating >= ${yFrom}0101`);
    }
  }
  if (filters.bouwjaarTot && /^\d{4}$/.test(filters.bouwjaarTot)) {
    const yTo = parseInt(filters.bouwjaarTot, 10);
    if (yTo >= 1990 && yTo <= 2006) {
      clauses.push(`datum_eerste_toelating <= ${yTo}1231`);
    }
  }

  // 7. Herkomst (Origineel NL vs Import)
  const herkomst = (filters.herkomst || 'ALL').toUpperCase();
  if (herkomst === 'NL') {
    clauses.push('datum_eerste_toelating = datum_eerste_tenaamstelling_in_nederland');
  } else if (herkomst === 'IMPORT') {
    clauses.push('datum_eerste_toelating != datum_eerste_tenaamstelling_in_nederland');
  }

  // 8. Vrije zoekterm (kenteken of uitvoering)
  if (filters.q && filters.q.trim()) {
    const rawQ = filters.q.trim();
    const cleanQ = cleanKenteken(rawQ);
    const safeText = sanitizeSoqlInput(rawQ);

    if (cleanQ === 'T5R') {
      clauses.push(
        "(handelsbenaming like '%T-5R%' or handelsbenaming like '%T5 R%' or handelsbenaming like '%T5-R%' or kenteken like '%T5R%')"
      );
    } else if (cleanQ && safeText && cleanQ !== safeText) {
      clauses.push(`(kenteken like '%${cleanQ}%' or handelsbenaming like '%${safeText}%')`);
    } else if (cleanQ) {
      clauses.push(`(kenteken like '%${cleanQ}%' or handelsbenaming like '%${cleanQ}%')`);
    }
  }

  return clauses.join(' and ');
}

export function buildRdwRegisterOrderClause(sort?: string): string {
  switch (sort) {
    case 'bouwjaar_desc':
      return 'datum_eerste_toelating DESC, kenteken ASC';
    case 'apk_desc':
      return 'vervaldatum_apk DESC, kenteken ASC';
    case 'kenteken_asc':
      return 'kenteken ASC';
    case 'bouwjaar_asc':
    default:
      return 'datum_eerste_toelating ASC, kenteken ASC';
  }
}

export interface RawSocrataVehicleRow {
  kenteken?: string;
  merk?: string;
  handelsbenaming?: string;
  inrichting?: string;
  eerste_kleur?: string;
  cilinderinhoud?: string;
  aantal_cilinders?: string;
  datum_eerste_toelating?: string;
  datum_eerste_tenaamstelling_in_nederland?: string;
  vervaldatum_apk?: string;
}

export function mapRdwRowToRegisterVehicle(
  row: RawSocrataVehicleRow,
  todayYyyyMmDd: string
): RdwRegisterVehicle {
  const clean = cleanKenteken(row.kenteken || '');
  const check = isClassicVolvoModel(row.handelsbenaming, row.merk || 'VOLVO');
  const model: VolvoModel = check.detectedModel || '850';

  const toelatingRaw = String(row.datum_eerste_toelating || '');
  const tenaamstellingNlRaw = String(row.datum_eerste_tenaamstelling_in_nederland || '');
  const bouwjaar = toelatingRaw.length >= 4 ? parseInt(toelatingRaw.slice(0, 4), 10) || 1996 : 1996;

  const apkRaw = String(row.vervaldatum_apk || '');
  const apkIsGeldig = Boolean(apkRaw.length === 8 && apkRaw >= todayYyyyMmDd);
  const apkGeldigTot = apkRaw.length === 8 ? formatRdwYyyyMmDd(apkRaw) : 'Geen APK';

  const upperKleur = (row.eerste_kleur || '').toUpperCase().trim();
  const rdwDef = RDW_KLEUREN[upperKleur as RdwColor] || RDW_KLEUREN.DIVERSEN;

  const cilinderinhoud = row.cilinderinhoud ? parseInt(row.cilinderinhoud, 10) || null : null;
  const aantalCilinders = row.aantal_cilinders ? parseInt(row.aantal_cilinders, 10) || null : null;

  return {
    kenteken: formatKenteken(clean),
    cleanKenteken: clean,
    model,
    handelsbenaming: (row.handelsbenaming || `VOLVO ${model}`).trim(),
    carrosserie: normalizeCarrosserieLabel(row.inrichting),
    bouwjaar,
    datumEersteToelating: formatRdwYyyyMmDd(toelatingRaw),
    eersteKleur: upperKleur || 'ONBEKEND',
    kleurLabel: upperKleur in RDW_KLEUREN ? rdwDef.label.split(' ')[0] : row.eerste_kleur || 'Onbekend',
    kleurHex: rdwDef.dotColor,
    cilinderinhoud,
    aantalCilinders,
    apkGeldigTot,
    apkVervaldatumRaw: apkRaw,
    apkIsGeldig,
    isOrigineelNL: Boolean(toelatingRaw && tenaamstellingNlRaw && toelatingRaw === tenaamstellingNlRaw),
  };
}

export function mapLocalCarToRegisterVehicle(car: VolvoCar): RdwRegisterVehicle {
  const upperKleur = (car.rdwKleur || 'DIVERSEN').toUpperCase();
  const rdwDef = RDW_KLEUREN[upperKleur as RdwColor] || RDW_KLEUREN.DIVERSEN;
  const ccMatch = car.rdwGegevens.cilinderinhoud.match(/\d+/);
  const cc = ccMatch ? parseInt(ccMatch[0], 10) : null;
  const rawApkDigits = car.apkGeldigTot.replace(/\D/g, '');
  const apkVervaldatumRaw =
    rawApkDigits.length === 8 && car.apkGeldigTot.includes('-') && car.apkGeldigTot.indexOf('-') === 4
      ? rawApkDigits
      : `${car.bouwjaar + 30}0101`;

  const formattedApk =
    car.apkGeldigTot.includes('-') && car.apkGeldigTot.indexOf('-') === 4
      ? `${car.apkGeldigTot.slice(8, 10)}-${car.apkGeldigTot.slice(5, 7)}-${car.apkGeldigTot.slice(0, 4)}`
      : car.apkGeldigTot;

  return {
    kenteken: car.kenteken,
    cleanKenteken: car.cleanKenteken,
    model: car.model,
    handelsbenaming: car.rdwGegevens.handelsbenaming || `${car.model} ${car.uitvoering}`.toUpperCase(),
    carrosserie: normalizeCarrosserieLabel(car.rdwGegevens.inrichting),
    bouwjaar: car.bouwjaar,
    datumEersteToelating: car.rdwGegevens.datumEersteToelating,
    eersteKleur: upperKleur,
    kleurLabel: upperKleur in RDW_KLEUREN ? rdwDef.label.split(' ')[0] : car.kleur,
    kleurHex: car.kleurcode || rdwDef.dotColor,
    cilinderinhoud: cc,
    aantalCilinders: car.rdwGegevens.aantalCilinders || 5,
    apkGeldigTot: formattedApk,
    apkVervaldatumRaw,
    apkIsGeldig: car.apkIsGeldig,
    isOrigineelNL:
      car.rdwGegevens.datumEersteToelating === car.rdwGegevens.datumEersteTenaamstellingInNL,
  };
}

export function matchesRegisterFilters(
  v: RdwRegisterVehicle,
  filters: RdwRegisterFilters
): boolean {
  const model = (filters.model || 'ALL').toUpperCase();
  if (model !== 'ALL' && v.model !== model) return false;

  const carrosserie = (filters.carrosserie || 'ALL').toLowerCase();
  if (carrosserie !== 'ALL' && carrosserie !== 'all') {
    const vCarr = v.carrosserie.toLowerCase().replace('é', 'e');
    if (vCarr !== carrosserie) return false;
  }

  const apk = (filters.apk || 'ALL').toUpperCase();
  if (apk === 'MET_APK' && !v.apkIsGeldig) return false;
  if (apk === 'ZONDER_APK' && v.apkIsGeldig) return false;

  const kleur = (filters.kleur || 'ALL').toUpperCase();
  if (kleur !== 'ALL' && v.eersteKleur !== kleur) return false;

  const motor = (filters.motor || 'ALL').toUpperCase();
  if (motor !== 'ALL') {
    const cc = v.cilinderinhoud || 0;
    const hb = v.handelsbenaming.toUpperCase();
    if (motor === '2.3' && !(cc >= 2300 && cc <= 2360) && !hb.includes('2.3') && !hb.includes('T5') && !hb.includes('T-5')) {
      return false;
    }
    if (motor === '2.5' && !(cc >= 2400 && cc <= 2454)) return false;
    if (motor === '2.0' && !(cc >= 1950 && cc <= 2050)) return false;
    if (motor === 'TDI' && !(cc >= 2455 && cc <= 2500) && !hb.includes('TDI') && !hb.includes('DIESEL')) {
      return false;
    }
  }

  if (filters.bouwjaarVan && /^\d{4}$/.test(filters.bouwjaarVan)) {
    if (v.bouwjaar < parseInt(filters.bouwjaarVan, 10)) return false;
  }
  if (filters.bouwjaarTot && /^\d{4}$/.test(filters.bouwjaarTot)) {
    if (v.bouwjaar > parseInt(filters.bouwjaarTot, 10)) return false;
  }

  const herkomst = (filters.herkomst || 'ALL').toUpperCase();
  if (herkomst === 'NL' && !v.isOrigineelNL) return false;
  if (herkomst === 'IMPORT' && v.isOrigineelNL) return false;

  if (filters.q && filters.q.trim()) {
    const rawQ = filters.q.trim().toUpperCase();
    const cleanQ = cleanKenteken(rawQ);
    const hb = v.handelsbenaming.toUpperCase();
    if (cleanQ === 'T5R') {
      if (!hb.includes('T-5R') && !hb.includes('T5 R') && !hb.includes('T5-R') && !v.cleanKenteken.includes('T5R')) {
        return false;
      }
    } else if (
      !v.cleanKenteken.includes(cleanQ) &&
      !v.kenteken.toUpperCase().includes(rawQ) &&
      !hb.includes(rawQ) &&
      !(cleanQ && hb.includes(cleanQ))
    ) {
      return false;
    }
  }

  return true;
}
