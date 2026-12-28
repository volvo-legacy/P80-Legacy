import type {
  Aandrijving,
  MotorType,
  RdwColor,
  RdwP80Stats,
  RdwRegisterFilters,
  RdwRegisterVehicle,
  SloopMelding,
  SpecialeEditie,
  TransmissieType,
  VolvoCar,
  VolvoModel,
} from '../types/volvo.ts';
import { cleanKenteken, formatKenteken, isClassicVolvoModel } from './kenteken.ts';
import { RDW_KLEUREN, formatVerifiedColorDisplay, resolveVehicleColor } from '../data/p80Colors.ts';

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

  // 1. P80 Model filter (met strikte onderstel-/variantgrenzen tegen P2 V70N en P1 C70 II)
  const model = (filters.model || 'ALL').toUpperCase();
  const c850 = "handelsbenaming like '%850%' and datum_eerste_toelating <= 19991231";
  const cS70 = "handelsbenaming like '%S70%' and datum_eerste_toelating <= 20011231";
  const cV70 =
    "handelsbenaming like '%V70%' and datum_eerste_toelating <= 20010601 and wielbasis between 264 and 268 and (variant is null or (variant not like 'SW%' and variant not like 'SZ%' and variant not like 'BW%'))";
  const cC70 =
    "handelsbenaming like '%C70%' and handelsbenaming not like '%XC70%' and (datum_eerste_toelating <= 20051231 or (datum_eerste_toelating <= 20060601 and variant like 'NC%')) and (variant is null or variant not like 'MC%')";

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

  // 4. Kleur (basiskleur of specifieke 3-cijferige Volvo-lakcode via CODE:xxx)
  const kleur = (filters.kleur || 'ALL').toUpperCase();
  if (kleur.startsWith('CODE:')) {
    const code = kleur.slice(5);
    if (code === '435') {
      clauses.push("eerste_kleur in ('ORANJE','GEEL','BRUIN')");
    } else if (code === '607' || code === '451') {
      clauses.push("eerste_kleur='GEEL'");
    } else if (code === '423') {
      clauses.push("eerste_kleur in ('BRUIN','ORANJE')");
    } else if (code === '436' || code === '420') {
      clauses.push("eerste_kleur='PAARS'");
    }
  } else if (kleur === 'SAFFRAAN') {
    clauses.push("eerste_kleur in ('ORANJE','GEEL','BRUIN')");
  } else if (VALID_RDW_COLORS.has(kleur)) {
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

  // 9. Afgestreepte / gesloopte voertuigen uitsluiten uit het Overlevingsregister
  if (filters.excludePlates && filters.excludePlates.length > 0) {
    const safePlates = Array.from(
      new Set(
        filters.excludePlates
          .map((p) => cleanKenteken(p))
          .filter((p) => /^[A-Z0-9]{4,8}$/.test(p))
      )
    ).slice(0, 200);

    if (safePlates.length > 0) {
      clauses.push(`kenteken not in (${safePlates.map((p) => `'${p}'`).join(',')})`);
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
  variant?: string;
  uitvoering?: string;
  inrichting?: string;
  eerste_kleur?: string;
  tweede_kleur?: string;
  cilinderinhoud?: string;
  aantal_cilinders?: string;
  wielbasis?: string;
  bruto_bpm?: string;
  toegestane_maximum_massa_voertuig?: string;
  nettomaximumvermogen?: string;
  datum_eerste_toelating?: string;
  datum_eerste_tenaamstelling_in_nederland?: string;
  vervaldatum_apk?: string;
}

interface P80VariantEngineSpec {
  motorcode: string;
  cc: number;
  kw: number;
  pk: number;
  disp: string;
  trim: string;
  motorType: MotorType;
  edition: SpecialeEditie;
  awd?: boolean;
  gearbox?: TransmissieType;
}

/**
 * Officiële Volvo P80 EU-typegoedkeurings motorcodes (laatste 2 cijfers van RDW `variant`,
 * bijv. NK53 -> 53 = B5234T3 2.3 T5 240 pk, LW50 -> 50 = B5234T4 2.3 R 250 pk).
 */
const P80_VARIANT_ENGINE_MAP: Record<string, P80VariantEngineSpec> = {
  '33': { motorcode: 'B5244SG', cc: 2435, kw: 103, pk: 140, disp: '2.4', trim: '2.4 Bi-Fuel', motorType: 'Atmosferisch', edition: 'Classic' },
  '41': { motorcode: 'B5202S', cc: 1984, kw: 93, pk: 126, disp: '2.0', trim: '2.0 10V', motorType: 'Atmosferisch', edition: 'Classic' },
  '42': { motorcode: 'B5204S', cc: 1984, kw: 105, pk: 143, disp: '2.0', trim: '2.0 20V', motorType: 'Atmosferisch', edition: 'Classic' },
  '43': { motorcode: 'B5204T3', cc: 1984, kw: 166, pk: 226, disp: '2.0', trim: '2.0 T5', motorType: 'Turbo (HPT)', edition: 'T5' },
  '45': { motorcode: 'B5252S', cc: 2435, kw: 103, pk: 140, disp: '2.5', trim: '2.5 10V', motorType: 'Atmosferisch', edition: 'Classic' },
  '46': { motorcode: 'B5204T', cc: 1984, kw: 155, pk: 211, disp: '2.0', trim: '2.0 T5', motorType: 'Turbo (HPT)', edition: 'T5' },
  '47': { motorcode: 'B5204T2', cc: 1984, kw: 132, pk: 180, disp: '2.0', trim: '2.0T', motorType: 'Turbo (LPT)', edition: 'Classic' },
  '48': { motorcode: 'B5204T4', cc: 1984, kw: 120, pk: 163, disp: '2.0', trim: '2.0T', motorType: 'Turbo (LPT)', edition: 'Classic' },
  '50': { motorcode: 'B5234T4', cc: 2319, kw: 184, pk: 250, disp: '2.3', trim: '2.3 R', motorType: 'Turbo (HPT)', edition: 'R' },
  '51': { motorcode: 'B5252S', cc: 2435, kw: 106, pk: 144, disp: '2.5', trim: '2.5 10V', motorType: 'Atmosferisch', edition: 'Classic' },
  '52': { motorcode: 'B5234T6', cc: 2319, kw: 176, pk: 240, disp: '2.3', trim: '2.3 R AWD', motorType: 'Turbo (HPT)', edition: 'R', awd: true },
  '53': { motorcode: 'B5234T3', cc: 2319, kw: 176, pk: 240, disp: '2.3', trim: '2.3 T5', motorType: 'Turbo (HPT)', edition: 'T5' },
  '54': { motorcode: 'B5234T6', cc: 2319, kw: 176, pk: 240, disp: '2.3', trim: '2.3 R AWD', motorType: 'Turbo (HPT)', edition: 'R', awd: true },
  '55': { motorcode: 'B5254S', cc: 2435, kw: 125, pk: 170, disp: '2.5', trim: '2.5 20V', motorType: 'Atmosferisch', edition: 'Classic' },
  '56': { motorcode: 'B5254T', cc: 2435, kw: 142, pk: 193, disp: '2.5', trim: '2.5T', motorType: 'Turbo (LPT)', edition: 'Classic' },
  '57': { motorcode: 'B5234T', cc: 2319, kw: 166, pk: 226, disp: '2.3', trim: '2.3 T-5', motorType: 'Turbo (HPT)', edition: 'T5' },
  '58': { motorcode: 'B5234T5', cc: 2319, kw: 177, pk: 240, disp: '2.3', trim: '2.3 T-5R', motorType: 'Turbo (HPT)', edition: 'T-5R' },
  '59': { motorcode: 'B5234T4', cc: 2319, kw: 184, pk: 250, disp: '2.3', trim: '2.3 R', motorType: 'Turbo (HPT)', edition: 'R' },
  '60': { motorcode: 'B5244T2', cc: 2435, kw: 195, pk: 265, disp: '2.4', trim: '2.4 R AWD', motorType: 'Turbo (HPT)', edition: 'R', awd: true },
  '61': { motorcode: 'B5244S', cc: 2435, kw: 125, pk: 170, disp: '2.4', trim: '2.4 20V', motorType: 'Atmosferisch', edition: 'Classic' },
  '62': { motorcode: 'B5234T9', cc: 2319, kw: 180, pk: 245, disp: '2.3', trim: '2.3 T5', motorType: 'Turbo (HPT)', edition: 'T5' },
  '63': { motorcode: 'B5244T7', cc: 2435, kw: 147, pk: 200, disp: '2.4', trim: '2.4T', motorType: 'Turbo (LPT)', edition: 'Classic' },
  '64': { motorcode: 'B5244SG', cc: 2435, kw: 103, pk: 140, disp: '2.4', trim: '2.4 Bi-Fuel', motorType: 'Atmosferisch', edition: 'Classic' },
  '65': { motorcode: 'B5244S2', cc: 2435, kw: 103, pk: 140, disp: '2.4', trim: '2.4 140pk', motorType: 'Atmosferisch', edition: 'Classic' },
  '72': { motorcode: 'D5252T', cc: 2461, kw: 103, pk: 140, disp: '2.5 TDI', trim: '2.5 TDI', motorType: 'Diesel (TDI)', edition: 'Classic' },
};

function hasT5RInName(text: string): boolean {
  return /(?:^|[\s0-9\-])T[\s\-]*5[\s\-]*R\b/i.test(text);
}

function hasRInName(text: string): boolean {
  if (hasT5RInName(text)) return false;
  return (
    /\b(850|S70|V70)[\s\-]*R\b/i.test(text) ||
    /\bR\s+(AWD|AUTO|AUT|AUTOMATIC|TURBO|CONCEPT|SEDAN|ESTATE)\b/i.test(text) ||
    /\b2\.[034]\s+R\b/i.test(text)
  );
}

function decodeP80VariantAndUitvoering(
  variantRaw?: string,
  uitvoeringRaw?: string,
  eersteKleurRaw?: string,
  bouwjaarHint?: number,
  modelHint?: VolvoModel,
  brutoBpmHint = 0,
  tweedeKleurRaw?: string
): {
  engineSpec?: P80VariantEngineSpec;
  gearbox?: TransmissieType;
  isAwdFromCode?: boolean;
  isXcFromCode?: boolean;
  isMe7ModelYear?: boolean;
  bodyFromVariant?: string;
} {
  const v = (variantRaw || '').toUpperCase().trim();
  const u = (uitvoeringRaw || '').toUpperCase().trim();
  const kl = (eersteKleurRaw || '').toUpperCase().trim();
  const kl2 = (tweedeKleurRaw || '').toUpperCase().trim();
  const hasSecondUtilityColor = Boolean(
    kl2 && kl2 !== 'NIET GEREGISTREERD' && kl2 !== 'N.V.T.' && kl2 !== kl
  );

  const match = v.match(/^(LS|LW|LZ|NK|NC|LJ)(\d{2})$/);
  const bodyPrefix = match ? match[1] : undefined;
  const engineCode = match ? match[2] : undefined;
  const isXcFromCode = bodyPrefix === 'LZ';

  // Positie 5 van uitvoering (bijv. LS5306 vs LW53C6):
  // '0' = MY1997–1998 Bosch Motronic 4.4 (gaskabel), 'C'/'F'/'K' = MY1999–2000 ME7 (ETM)
  const emissionsChar = v.length === 4 && u.startsWith(v) && u.length >= 5 ? u[4] : '';
  const transChar = v.length === 4 && u.startsWith(v) && u.length >= 6 ? u[5] : '';
  const isAwdTrans = transChar === '3' || transChar === '7' || transChar === '8';

  const isMe7ModelYear =
    emissionsChar === 'C' ||
    emissionsChar === 'F' ||
    emissionsChar === 'K' ||
    (!emissionsChar && Boolean(bouwjaarHint && bouwjaarHint >= 1999));
  const isMotronic9798 =
    emissionsChar === '0' || (!isMe7ModelYear && (!bouwjaarHint || bouwjaarHint <= 1998));

  let engineSpec = engineCode ? P80_VARIANT_ENGINE_MAP[engineCode] : undefined;

  if (bodyPrefix === 'LW' && engineCode === '62') {
    // MY1999 V70 R AWD 4-traps automaat (250 pk)
    engineSpec = {
      motorcode: 'B5234T8',
      cc: 2319,
      kw: 184,
      pk: 250,
      disp: '2.3',
      trim: '2.3 R AWD',
      motorType: 'Turbo (HPT)',
      edition: 'R',
      awd: true,
    };
  } else if ((bodyPrefix === 'LS' || bodyPrefix === 'LW') && engineCode === '58') {
    // Motorcode 58 (B5234T5 240 pk): in 1994–1995 de 850 T-5R, in 1996–1997 de 850 R Automaat!
    const is850RYearOrColor =
      (bouwjaarHint && bouwjaarHint >= 1996) ||
      kl === 'ROOD' ||
      kl === 'WIT' ||
      kl === 'GRIJS';
    engineSpec = is850RYearOrColor
      ? {
          motorcode: 'B5234T5',
          cc: 2319,
          kw: 177,
          pk: 240,
          disp: '2.3',
          trim: '2.3 R',
          motorType: 'Turbo (HPT)',
          edition: 'R',
        }
      : {
          motorcode: 'B5234T5',
          cc: 2319,
          kw: 177,
          pk: 240,
          disp: '2.3',
          trim: '2.3 T-5R',
          motorType: 'Turbo (HPT)',
          edition: 'T-5R',
        };
  } else if (bodyPrefix === 'LW' && engineCode === '50' && isAwdTrans) {
    // LW5003 = MY1998 V70 R AWD Handgeschakeld (250 pk)
    engineSpec = {
      motorcode: 'B5234T4',
      cc: 2319,
      kw: 184,
      pk: 250,
      disp: '2.3',
      trim: '2.3 R AWD',
      motorType: 'Turbo (HPT)',
      edition: 'R',
      awd: true,
    };
  } else if ((bodyPrefix === 'LW' || bodyPrefix === 'LS') && engineCode === '43') {
    if (isAwdTrans) {
      // LW4303 / LW4308 = Italiaanse 2.0 V70 R AWD / S70 R AWD (226 pk, B5204T3 + M58 AWD)
      engineSpec = {
        motorcode: 'B5204T3',
        cc: 1984,
        kw: 166,
        pk: 226,
        disp: '2.0',
        trim: '2.0 R AWD',
        motorType: 'Turbo (HPT)',
        edition: 'R',
        awd: true,
      };
    } else if (
      brutoBpmHint >= 14000 &&
      ['ZWART', 'BLAUW', 'ROOD', 'GRIJS', 'ORANJE', 'GEEL', 'BRUIN', 'GROEN', 'PAARS'].includes(kl)
    ) {
      // Italiaanse 2.0 FWD S70 R / V70 R met R-cataloguswaarde (bruto_bpm >= 14.000)
      engineSpec = {
        motorcode: 'B5204T3',
        cc: 1984,
        kw: 166,
        pk: 226,
        disp: '2.0',
        trim: '2.0 R',
        motorType: 'Turbo (HPT)',
        edition: 'R',
      };
    }
  } else if (
    (bodyPrefix === 'LS' || bodyPrefix === 'LW') &&
    engineCode === '53' &&
    isMotronic9798 &&
    !hasSecondUtilityColor &&
    (kl === 'GEEL' || kl === 'ORANJE' || kl === 'BRUIN')
  ) {
    // Op MY1998 S70 en V70 was 435 Saffron Pearl uitsluitend leverbaar op de R
    // (zowel bij R Automaat LS5306/LW5306 als bij import/handbak-registratie LS5302 zoals N-890-RN).
    engineSpec = {
      motorcode: isAwdTrans ? 'B5234T6' : 'B5234T3',
      cc: 2319,
      kw: 176,
      pk: 240,
      disp: '2.3',
      trim: isAwdTrans ? '2.3 R AWD' : '2.3 R',
      motorType: 'Turbo (HPT)',
      edition: 'R',
      awd: isAwdTrans,
    };
  } else if (isXcFromCode && engineSpec) {
    // LZ56 = V70 XC 2.5T/2.4T AWD (193 pk), LZ43 = Italiaanse V70 XC 2.0T AWD (226 pk)
    const xcDisp =
      engineCode === '43' || engineCode === '47'
        ? '2.0T'
        : (bouwjaarHint && bouwjaarHint >= 2000) || emissionsChar === 'K'
        ? '2.4T'
        : '2.5T';
    engineSpec = {
      ...engineSpec,
      trim: `${xcDisp} XC AWD`,
      edition: 'AWD / Cross Country',
      awd: true,
    };
  } else if ((bodyPrefix === 'LW' || bodyPrefix === 'LS') && engineCode === '56' && isAwdTrans) {
    // 850 AWD (LW5663), S70 AWD (LS56..3/8) en reguliere V70 AWD (LW56..3/8)
    const awdDisp =
      modelHint !== '850' && ((bouwjaarHint && bouwjaarHint >= 2000) || emissionsChar === 'K')
        ? '2.4T'
        : '2.5T';
    engineSpec = {
      motorcode: 'B5254T',
      cc: 2435,
      kw: 142,
      pk: 193,
      disp: awdDisp.slice(0, 3),
      trim: `${awdDisp} AWD`,
      motorType: 'Turbo (LPT)',
      edition: 'AWD / Cross Country',
      awd: true,
    };
  }

  const bodyFromVariant =
    bodyPrefix === 'NK'
      ? 'Coupé'
      : bodyPrefix === 'NC'
      ? 'Cabriolet'
      : bodyPrefix === 'LW' || bodyPrefix === 'LZ' || bodyPrefix === 'LJ'
      ? 'Stationwagen'
      : bodyPrefix === 'LS'
      ? 'Sedan'
      : undefined;

  let gearbox: TransmissieType | undefined;
  let isAwdFromCode = Boolean(engineSpec?.awd) || isXcFromCode || isAwdTrans;

  if (transChar) {
    if (transChar === '1' || transChar === '2' || transChar === '3') {
      gearbox = 'Handgeschakeld (5-bak)';
    } else if (transChar === '6' || transChar === '8') {
      gearbox = 'Automaat (4-traps)';
    } else if (transChar === '7' || transChar === '9') {
      gearbox = 'Automaat (5-traps)';
    }
  }

  return { engineSpec, gearbox, isAwdFromCode, isXcFromCode, isMe7ModelYear, bodyFromVariant };
}

/**
 * Herkent speciale P80-types (waaronder Italiaanse 2.0 T-5R / R / XC, US/EU import T-5R,
 * 850 R Handbak/Automaat en V70 R MY98/99/00) wanneer de RDW geen `variant`-code heeft opgeslagen.
 */
function inferNoVariantP80Spec(params: {
  model: VolvoModel;
  bouwjaar: number;
  toelatingInt: number;
  hName: string;
  eersteKleur?: string;
  tweedeKleur?: string;
  rawCc: number;
  rawKw: number;
  wielbasis: number;
  brutoBpm: number;
  maxMassa?: number;
  inrichting?: string;
  isImport: boolean;
}): P80VariantEngineSpec | undefined {
  const {
    model,
    bouwjaar,
    toelatingInt,
    hName,
    rawCc,
    rawKw,
    wielbasis,
    brutoBpm,
    maxMassa = 0,
    inrichting = '',
    isImport,
  } = params;
  const kl = (params.eersteKleur || '').toUpperCase().trim();
  const kl2 = (params.tweedeKleur || '').toUpperCase().trim();
  const hasSecondColor = Boolean(
    kl2 && kl2 !== 'NIET GEREGISTREERD' && kl2 !== 'N.V.T.' && kl2 !== kl
  );

  const is20 = (rawCc >= 1940 && rawCc <= 2050) || /\b2\.0\b/.test(hName);
  const is23 = (rawCc >= 2280 && rawCc <= 2360) || /\b2\.3\b|\b2,3\b|\b2-3\b/.test(hName);
  const hasExplicitLptCode = /\b(LS|LW)4[78]/.test(hName);
  const kwRound = rawKw > 0 ? Math.round(rawKw) : 0;
  const isAutoName = /\b(AUT|AUTO|AUTOMAAT|AUTOMATIC|GEARTRONIC)\b/.test(hName);
  const isT5R = hasT5RInName(hName);
  const isR = hasRInName(hName);

  if (model === '850') {
    // 1. Expliciete T-5R in naam (2.0 Italiaans vs 2.3)
    if (isT5R) {
      return is20 && !is23
        ? {
            motorcode: 'B5204T',
            cc: 1984,
            kw: 155,
            pk: 211,
            disp: '2.0',
            trim: '2.0 T-5R',
            motorType: 'Turbo (HPT)',
            edition: 'T-5R',
          }
        : {
            motorcode: 'B5234T5',
            cc: 2319,
            kw: 177,
            pk: 240,
            disp: '2.3',
            trim: '2.3 T-5R',
            motorType: 'Turbo (HPT)',
            edition: 'T-5R',
          };
    }

    // 2. Expliciete 850 R in naam (2.0 Italiaans vs 2.3 Automaat 240pk vs 2.3 Handbak 250pk)
    if (isR) {
      if (is20 && !is23) {
        return {
          motorcode: 'B5204T',
          cc: 1984,
          kw: 155,
          pk: 211,
          disp: '2.0',
          trim: '2.0 R',
          motorType: 'Turbo (HPT)',
          edition: 'R',
        };
      }
      if (isAutoName || kwRound === 177) {
        return {
          motorcode: 'B5234T5',
          cc: 2319,
          kw: 177,
          pk: 240,
          disp: '2.3',
          trim: '2.3 R',
          motorType: 'Turbo (HPT)',
          edition: 'R',
        };
      }
      return {
        motorcode: 'B5234T4',
        cc: 2319,
        kw: 184,
        pk: 250,
        disp: '2.3',
        trim: '2.3 R',
        motorType: 'Turbo (HPT)',
        edition: 'R',
      };
    }

    // 3a. Verborgen Italiaanse 2.0 T-5R import (MY1995: 01-09-1994 t/m 31-10-1995):
    //     uitsluitend geleverd in GEEL (607), ZWART (019) en GROEN (421), met R-cataloguswaarde (bruto_bpm >= 11.100)
    const isMy95Window =
      toelatingInt > 0
        ? toelatingInt >= 19940901 && toelatingInt <= 19951031
        : bouwjaar === 1994 || bouwjaar === 1995;
    if (
      !hasSecondColor &&
      !hasExplicitLptCode &&
      is20 &&
      !is23 &&
      ((kl === 'GEEL' &&
        bouwjaar >= 1994 &&
        bouwjaar <= 1996 &&
        (kwRound >= 145 || /T5|T-5|TURBO/.test(hName) || isImport)) ||
        (isMy95Window &&
          isImport &&
          (kl === 'ZWART' || kl === 'GROEN') &&
          brutoBpm >= 11100 &&
          (kwRound >= 145 || /T5|T-5|TURBO/.test(hName))))
    ) {
      return {
        motorcode: 'B5204T',
        cc: 1984,
        kw: 155,
        pk: 211,
        disp: '2.0',
        trim: '2.0 T-5R',
        motorType: 'Turbo (HPT)',
        edition: 'T-5R',
      };
    }

    // 3b. Verborgen Italiaanse 2.0 850 R import (MY1996–1997: vanaf 01-11-1995):
    //     geleverd in ROOD (609), ZWART (019), GROEN (421/422), GRIJS (427) en WIT (189) met bruto_bpm >= 11.400
    const isMy9697Window =
      toelatingInt > 0 ? toelatingInt >= 19951101 : bouwjaar >= 1996;
    if (
      !hasSecondColor &&
      !hasExplicitLptCode &&
      isMy9697Window &&
      isImport &&
      is20 &&
      !is23 &&
      ['ROOD', 'ZWART', 'GROEN', 'GRIJS', 'WIT'].includes(kl) &&
      brutoBpm >= 11400 &&
      (kwRound >= 145 || /T5|T-5|TURBO/.test(hName))
    ) {
      return {
        motorcode: 'B5204T',
        cc: 1984,
        kw: 155,
        pk: 211,
        disp: '2.0',
        trim: '2.0 R',
        motorType: 'Turbo (HPT)',
        edition: 'R',
      };
    }

    // 4. Verborgen 2.3 T-5R import (Cream Yellow 1994–1995 of 177 kW in 1994–1995)
    if (
      !hasSecondColor &&
      ((kl === 'GEEL' &&
        (bouwjaar <= 1995 || (bouwjaar === 1996 && (isImport || kwRound === 177))) &&
        bouwjaar >= 1994 &&
        (is23 || /T5|T-5|TURBO/.test(hName))) ||
        (bouwjaar <= 1995 && kwRound === 177))
    ) {
      return {
        motorcode: 'B5234T5',
        cc: 2319,
        kw: 177,
        pk: 240,
        disp: '2.3',
        trim: '2.3 T-5R',
        motorType: 'Turbo (HPT)',
        edition: 'T-5R',
      };
    }

    // 5. Verborgen 850 R op basis van RDW-vermogen (184 kW = 250 pk M59 handbak, of 177 kW in 1996–1997)
    // Een 850 R werd uitsluitend gebouwd in modeljaren 1996 en 1997 (vanaf herfst 1995: toelatingInt >= 19950901 of bouwjaar >= 1996).
    // Vroege modellen (1993–zomer 1995 zoals GFK-60-N van 06-05-1994) zijn 850 Turbo / T-5's (al dan niet getuned op kenteken), NOOIT een 850 R!
    if (kwRound >= 182 && kwRound <= 186) {
      const is850RPeriod =
        toelatingInt > 0 ? toelatingInt >= 19950901 : bouwjaar >= 1996;
      if (is850RPeriod) {
        return {
          motorcode: 'B5234T4',
          cc: 2319,
          kw: 184,
          pk: 250,
          disp: '2.3',
          trim: '2.3 R',
          motorType: 'Turbo (HPT)',
          edition: 'R',
        };
      }
      return {
        motorcode: 'B5234T',
        cc: 2319,
        kw: 184,
        pk: 250,
        disp: '2.3',
        trim: '2.3 Turbo',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
      };
    }
    if (bouwjaar >= 1996 && kwRound === 177) {
      return {
        motorcode: 'B5234T5',
        cc: 2319,
        kw: 177,
        pk: 240,
        disp: '2.3',
        trim: '2.3 R',
        motorType: 'Turbo (HPT)',
        edition: 'R',
      };
    }

    // 6. 850 AWD (1996–1997)
    if (/\bAWD\b/.test(hName)) {
      return {
        motorcode: 'B5254T',
        cc: 2435,
        kw: 142,
        pk: 193,
        disp: '2.5',
        trim: '2.5T AWD',
        motorType: 'Turbo (LPT)',
        edition: 'AWD / Cross Country',
        awd: true,
      };
    }

    // 7. Kale 850 T-5 import herkend op vermogen (155 kW = 2.0 T-5, 165/166 kW = 2.3 T-5)
    if (is20 && kwRound >= 153 && kwRound <= 158) {
      return {
        motorcode: 'B5204T',
        cc: 1984,
        kw: 155,
        pk: 211,
        disp: '2.0',
        trim: '2.0 T-5',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
      };
    }
    if ((is23 || rawCc === 0) && kwRound >= 164 && kwRound <= 168) {
      return {
        motorcode: 'B5234T',
        cc: 2319,
        kw: 166,
        pk: 226,
        disp: '2.3',
        trim: '2.3 T-5',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
      };
    }
  }

  if (model === 'S70' || model === 'V70') {
    const isAwdWb = wielbasis === 265;
    const isAwd = isAwdWb || /\bAWD\b/.test(hName);

    // 1. Expliciete S70 R / V70 R (of V70 T5-R schrijfwijze bij RDW)
    if (isR || isT5R) {
      if (is20 && !is23) {
        return {
          motorcode: 'B5204T3',
          cc: 1984,
          kw: 166,
          pk: 226,
          disp: '2.0',
          trim: isAwd ? '2.0 R AWD' : '2.0 R',
          motorType: 'Turbo (HPT)',
          edition: 'R',
          awd: isAwd,
        };
      }
      if (kwRound >= 192) {
        return {
          motorcode: 'B5244T2',
          cc: 2435,
          kw: 195,
          pk: 265,
          disp: '2.4',
          trim: '2.4 R AWD',
          motorType: 'Turbo (HPT)',
          edition: 'R',
          awd: true,
        };
      }
      if ((isAutoName || (kwRound >= 174 && kwRound <= 178)) && bouwjaar <= 1998) {
        return {
          motorcode: isAwd ? 'B5234T6' : 'B5234T3',
          cc: 2319,
          kw: 176,
          pk: 240,
          disp: '2.3',
          trim: isAwd ? '2.3 R AWD' : '2.3 R',
          motorType: 'Turbo (HPT)',
          edition: 'R',
          awd: isAwd,
        };
      }
      return {
        motorcode: bouwjaar >= 1999 ? 'B5234T8' : 'B5234T4',
        cc: 2319,
        kw: 184,
        pk: 250,
        disp: '2.3',
        trim: isAwd || bouwjaar >= 1999 ? '2.3 R AWD' : '2.3 R',
        motorType: 'Turbo (HPT)',
        edition: 'R',
        awd: isAwd || bouwjaar >= 1999,
      };
    }

    // 2. Verborgen MY2000 V70 R AWD op basis van 195 kW (265 pk)
    if (kwRound >= 192 && kwRound <= 198) {
      return {
        motorcode: 'B5244T2',
        cc: 2435,
        kw: 195,
        pk: 265,
        disp: '2.4',
        trim: '2.4 R AWD',
        motorType: 'Turbo (HPT)',
        edition: 'R',
        awd: true,
      };
    }

    // 3. Verborgen S70 R / V70 R op basis van 184 kW (250 pk)
    if (kwRound >= 182 && kwRound <= 189) {
      const rAwd = model === 'V70' && (isAwd || bouwjaar >= 1999);
      return {
        motorcode: bouwjaar >= 1999 ? 'B5234T8' : 'B5234T4',
        cc: 2319,
        kw: 184,
        pk: 250,
        disp: '2.3',
        trim: rAwd ? '2.3 R AWD' : '2.3 R',
        motorType: 'Turbo (HPT)',
        edition: 'R',
        awd: rAwd,
      };
    }

    // 4. Verborgen MY1998 V70 R AWD Automaat (240 pk): 2319 cc + 176/177 kW + AWD-wielbasis 265 cm
    if (model === 'V70' && isAwdWb && (is23 || rawCc === 0) && kwRound >= 174 && kwRound <= 179) {
      return {
        motorcode: 'B5234T6',
        cc: 2319,
        kw: 176,
        pk: 240,
        disp: '2.3',
        trim: '2.3 R AWD',
        motorType: 'Turbo (HPT)',
        edition: 'R',
        awd: true,
      };
    }

    // 5. Verborgen MY1998 Saffron S70 R / V70 R FWD Automaat zonder variant
    if (
      !hasSecondColor &&
      bouwjaar <= 1998 &&
      (is23 || rawCc === 0) &&
      kwRound >= 174 &&
      kwRound <= 179 &&
      (kl === 'GEEL' || kl === 'ORANJE' || kl === 'BRUIN')
    ) {
      return {
        motorcode: 'B5234T3',
        cc: 2319,
        kw: 176,
        pk: 240,
        disp: '2.3',
        trim: '2.3 R',
        motorType: 'Turbo (HPT)',
        edition: 'R',
      };
    }

    // 6. V70 XC Cross Country / S70 AWD / V70 AWD zonder variant
    if (/\bXC\b|CROSS COUNTRY/.test(hName)) {
      return is20
        ? {
            motorcode: 'B5204T3',
            cc: 1984,
            kw: 166,
            pk: 226,
            disp: '2.0',
            trim: '2.0T XC AWD',
            motorType: 'Turbo (HPT)',
            edition: 'AWD / Cross Country',
            awd: true,
          }
        : {
            motorcode: 'B5254T',
            cc: 2435,
            kw: 142,
            pk: 193,
            disp: bouwjaar >= 2000 ? '2.4' : '2.5',
            trim: `${bouwjaar >= 2000 ? '2.4T' : '2.5T'} XC AWD`,
            motorType: 'Turbo (LPT)',
            edition: 'AWD / Cross Country',
            awd: true,
          };
    }
    if (/\bAWD\b/.test(hName)) {
      return {
        motorcode: 'B5254T',
        cc: 2435,
        kw: 142,
        pk: 193,
        disp: bouwjaar >= 2000 ? '2.4' : '2.5',
        trim: `${bouwjaar >= 2000 ? '2.4T' : '2.5T'} AWD`,
        motorType: 'Turbo (LPT)',
        edition: 'AWD / Cross Country',
        awd: true,
      };
    }

    // 7. Kale 2.0 R / 2.0 T5 (166 kW = 226 pk) of 2.3 T5 (176 kW = 240 pk) import
    if (is20 && kwRound >= 164 && kwRound <= 169) {
      if (isImport && brutoBpm >= 14000) {
        return {
          motorcode: 'B5204T3',
          cc: 1984,
          kw: 166,
          pk: 226,
          disp: '2.0',
          trim: isAwd ? '2.0 R AWD' : '2.0 R',
          motorType: 'Turbo (HPT)',
          edition: 'R',
          awd: isAwd,
        };
      }
      return {
        motorcode: 'B5204T3',
        cc: 1984,
        kw: 166,
        pk: 226,
        disp: '2.0',
        trim: '2.0 T5',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
      };
    }
    if ((is23 || rawCc === 0) && kwRound >= 174 && kwRound <= 179) {
      return {
        motorcode: 'B5234T3',
        cc: 2319,
        kw: 176,
        pk: 240,
        disp: '2.3',
        trim: '2.3 T5',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
      };
    }
  }

  if (model === 'C70') {
    const inrLower = inrichting.toLowerCase();
    const isCabrio = inrLower.includes('cabrio') || hName.includes('CABRIO');
    const inferredC70Gearbox: TransmissieType | undefined = isCabrio
      ? maxMassa === 2010
        ? 'Handgeschakeld (5-bak)'
        : maxMassa >= 2025 && maxMassa <= 2035
        ? bouwjaar >= 2000
          ? 'Automaat (5-traps)'
          : 'Automaat (4-traps)'
        : undefined
      : bouwjaar <= 1998
      ? maxMassa === 1870 || maxMassa === 1880
        ? 'Handgeschakeld (5-bak)'
        : maxMassa === 1890 || maxMassa === 1900
        ? 'Automaat (4-traps)'
        : undefined
      : maxMassa === 1890
      ? 'Handgeschakeld (5-bak)'
      : maxMassa === 1910
      ? bouwjaar >= 2000
        ? 'Automaat (5-traps)'
        : 'Automaat (4-traps)'
      : undefined;

    if (is20 && kwRound >= 164 && kwRound <= 170) {
      return {
        motorcode: 'B5204T3',
        cc: 1984,
        kw: 166,
        pk: 226,
        disp: '2.0',
        trim: '2.0 T5',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
        gearbox: inferredC70Gearbox,
      };
    }
    if (is20 && kwRound >= 130 && kwRound <= 136) {
      return {
        motorcode: 'B5204T2',
        cc: 1984,
        kw: 132,
        pk: 180,
        disp: '2.0',
        trim: '2.0T',
        motorType: 'Turbo (LPT)',
        edition: 'Classic',
        gearbox: inferredC70Gearbox,
      };
    }
    if (is20) {
      return {
        motorcode: 'B5204T4',
        cc: 1984,
        kw: 120,
        pk: 163,
        disp: '2.0',
        trim: '2.0T',
        motorType: 'Turbo (LPT)',
        edition: 'Classic',
        gearbox: inferredC70Gearbox,
      };
    }
    if (kwRound > 186 && is23) {
      return {
        motorcode: 'B5234T3',
        cc: 2319,
        kw: kwRound,
        pk: Math.round(rawKw * 1.35962),
        disp: '2.3',
        trim: '2.3 T5',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
        gearbox: inferredC70Gearbox,
      };
    }
    if (kwRound >= 179 && kwRound <= 186) {
      return {
        motorcode: 'B5234T9',
        cc: 2319,
        kw: 180,
        pk: 245,
        disp: '2.3',
        trim: '2.3 T5',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
        gearbox: inferredC70Gearbox,
      };
    }
    if ((kwRound >= 174 && kwRound <= 178) || (is23 && kwRound === 0)) {
      return {
        motorcode: 'B5234T3',
        cc: 2319,
        kw: 176,
        pk: 240,
        disp: '2.3',
        trim: '2.3 T5',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
        gearbox: inferredC70Gearbox,
      };
    }
    if (kwRound >= 146 && kwRound <= 151) {
      return {
        motorcode: 'B5244T7',
        cc: 2435,
        kw: 147,
        pk: 200,
        disp: '2.4',
        trim: '2.4T',
        motorType: 'Turbo (LPT)',
        edition: 'Classic',
        gearbox: inferredC70Gearbox,
      };
    }
    if (kwRound >= 140 && kwRound <= 145) {
      return {
        motorcode: 'B5254T',
        cc: 2435,
        kw: 142,
        pk: 193,
        disp: bouwjaar >= 2000 ? '2.4' : '2.5',
        trim: bouwjaar >= 2000 ? '2.4T' : '2.5T',
        motorType: 'Turbo (LPT)',
        edition: 'Classic',
        gearbox: inferredC70Gearbox,
      };
    }
    if (kwRound >= 123 && kwRound <= 128) {
      return {
        motorcode: bouwjaar >= 1999 ? 'B5244S' : 'B5254S',
        cc: 2435,
        kw: 125,
        pk: 170,
        disp: bouwjaar >= 1999 ? '2.4' : '2.5',
        trim: bouwjaar >= 1999 ? '2.4 20V' : '2.5 20V',
        motorType: 'Atmosferisch',
        edition: 'Classic',
        gearbox: inferredC70Gearbox,
      };
    }
    if (kwRound >= 100 && kwRound <= 108) {
      return {
        motorcode: 'B5244S2',
        cc: 2435,
        kw: 103,
        pk: 140,
        disp: bouwjaar >= 1999 ? '2.4' : '2.5',
        trim: bouwjaar >= 1999 ? '2.4 140pk' : '2.5 10V',
        motorType: 'Atmosferisch',
        edition: 'Classic',
        gearbox: inferredC70Gearbox,
      };
    }
    if (rawCc >= 2400 && rawCc <= 2454) {
      return {
        motorcode: 'B5254T',
        cc: 2435,
        kw: 142,
        pk: 193,
        disp: bouwjaar >= 2000 ? '2.4' : '2.5',
        trim: bouwjaar >= 2000 ? '2.4T' : '2.5T',
        motorType: 'Turbo (LPT)',
        edition: 'Classic',
        gearbox: inferredC70Gearbox,
      };
    }

    // Variant-, cc- én kW-loze vroege C70 Coupé (bv. SX-JL-95 waarbij LPG-inbouw variant/cc wiste):
    // herken op basis van datum eerste toelating, bruto_bpm (EUR) en toegestane max. massa (1870 handbak vs 1890 automaat)
    if (!isCabrio && bouwjaar <= 1998 && (brutoBpm > 0 || maxMassa > 0)) {
      const isEarlyT5OnlyPeriod = toelatingInt > 0 && toelatingInt <= 19980315;
      if (isEarlyT5OnlyPeriod || brutoBpm >= 13090) {
        return {
          motorcode: 'B5234T3',
          cc: 2319,
          kw: 176,
          pk: 240,
          disp: '2.3',
          trim: '2.3 T5',
          motorType: 'Turbo (HPT)',
          edition: 'T5',
          gearbox: inferredC70Gearbox,
        };
      }
      if (brutoBpm > 0 && brutoBpm < 13090) {
        return {
          motorcode: 'B5254T',
          cc: 2435,
          kw: 142,
          pk: 193,
          disp: '2.5',
          trim: '2.5T',
          motorType: 'Turbo (LPT)',
          edition: 'Classic',
          gearbox: inferredC70Gearbox,
        };
      }
    }
  }

  // Algemene terugval voor kale "850", "S70", "V70" zonder variantcode (op basis van cc, kW, bruto_bpm en max. massa)
  const isBareModelName = hName === model || hName === `VOLVO ${model}`;
  if (isBareModelName && (rawCc > 0 || kwRound > 0 || (brutoBpm >= 6500 && brutoBpm <= 20000))) {
    const inferredS70V70Gearbox: TransmissieType | undefined =
      model === 'S70'
        ? maxMassa >= 1870 && maxMassa <= 1900
          ? 'Handgeschakeld (5-bak)'
          : maxMassa >= 1910 && maxMassa <= 1950
          ? 'Automaat (4-traps)'
          : undefined
        : model === 'V70'
        ? maxMassa >= 1950 && maxMassa <= 1980
          ? 'Handgeschakeld (5-bak)'
          : maxMassa >= 1990 && maxMassa <= 2040
          ? bouwjaar >= 2000
            ? 'Automaat (5-traps)'
            : 'Automaat (4-traps)'
          : undefined
        : model === '850'
        ? maxMassa === 1840 || maxMassa === 1900 || maxMassa === 1940 || maxMassa === 1960
          ? 'Handgeschakeld (5-bak)'
          : maxMassa === 1880 || maxMassa === 1950 || maxMassa === 1980 || maxMassa === 2000
          ? 'Automaat (4-traps)'
          : undefined
        : undefined;

    if (model === 'V70' && kwRound > 195 && maxMassa >= 2080) {
      return {
        motorcode: 'B5244T2',
        cc: 2435,
        kw: kwRound,
        pk: Math.round(rawKw * 1.35962),
        disp: '2.4',
        trim: '2.4 R AWD',
        motorType: 'Turbo (HPT)',
        edition: 'R',
        awd: true,
        gearbox: 'Automaat (5-traps)',
      };
    }
    if (is23 && kwRound > 186) {
      const is850R = model === '850' && bouwjaar >= 1996 && brutoBpm >= 13500 && brutoBpm <= 20000;
      return {
        motorcode: is850R ? 'B5234T4' : model === '850' ? 'B5234T' : 'B5234T3',
        cc: 2319,
        kw: kwRound,
        pk: Math.round(rawKw * 1.35962),
        disp: '2.3',
        trim: is850R ? '2.3 R' : model === '850' ? '2.3 T-5' : '2.3 T5',
        motorType: 'Turbo (HPT)',
        edition: is850R ? 'R' : 'T5',
        gearbox: inferredS70V70Gearbox,
      };
    }

    if (rawCc >= 2455 || (kwRound === 103 && hName.includes('TDI'))) {
      return {
        motorcode: 'D5252T',
        cc: 2461,
        kw: 103,
        pk: 140,
        disp: '2.5 TDI',
        trim: '2.5 TDI',
        motorType: 'Diesel (TDI)',
        edition: 'Classic',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if (is23 && (kwRound >= 160 && kwRound <= 170 || (kwRound === 0 && bouwjaar <= 1996 && model === '850'))) {
      return {
        motorcode: 'B5234T',
        cc: 2319,
        kw: 166,
        pk: 226,
        disp: '2.3',
        trim: '2.3 T-5',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if (is23 && kwRound === 0) {
      return {
        motorcode: 'B5234T3',
        cc: 2319,
        kw: 176,
        pk: 240,
        disp: '2.3',
        trim: '2.3 T5',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if (kwRound >= 146 && kwRound <= 151) {
      return {
        motorcode: 'B5244T3',
        cc: 2435,
        kw: 147,
        pk: 200,
        disp: '2.4',
        trim: '2.4T',
        motorType: 'Turbo (LPT)',
        edition: 'Classic',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if (kwRound >= 140 && kwRound <= 145) {
      return {
        motorcode: 'B5254T',
        cc: 2435,
        kw: 142,
        pk: 193,
        disp: bouwjaar >= 2000 ? '2.4' : '2.5',
        trim: bouwjaar >= 2000 ? '2.4T' : '2.5T',
        motorType: 'Turbo (LPT)',
        edition: 'Classic',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if ((is20 || rawCc === 0) && kwRound >= 152 && kwRound <= 159) {
      return {
        motorcode: 'B5204T',
        cc: 1984,
        kw: 155,
        pk: 211,
        disp: '2.0',
        trim: model === '850' ? '2.0 T-5' : '2.0 T5',
        motorType: 'Turbo (HPT)',
        edition: 'T5',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if (is20 && kwRound >= 130 && kwRound <= 136) {
      return {
        motorcode: 'B5204T2',
        cc: 1984,
        kw: 132,
        pk: 180,
        disp: '2.0',
        trim: '2.0T',
        motorType: 'Turbo (LPT)',
        edition: 'Classic',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if (is20 && kwRound >= 118 && kwRound <= 123) {
      return {
        motorcode: 'B5204T4',
        cc: 1984,
        kw: 120,
        pk: 163,
        disp: '2.0',
        trim: '2.0T',
        motorType: 'Turbo (LPT)',
        edition: 'Classic',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if (is20 && kwRound >= 102 && kwRound <= 108) {
      return {
        motorcode: 'B5204S',
        cc: 1984,
        kw: 105,
        pk: 143,
        disp: '2.0',
        trim: '2.0 20V',
        motorType: 'Atmosferisch',
        edition: 'Classic',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if (is20 && kwRound >= 88 && kwRound <= 98) {
      return {
        motorcode: 'B5202S',
        cc: 1984,
        kw: 93,
        pk: 126,
        disp: '2.0',
        trim: '2.0 10V',
        motorType: 'Atmosferisch',
        edition: 'Classic',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if (is20 && kwRound === 0) {
      const validEurBpm = brutoBpm > 0 && brutoBpm <= 20000 ? brutoBpm : 0;
      const turboThreshold = model === 'V70' ? 10200 : 9500;
      if (validEurBpm >= turboThreshold) {
        return {
          motorcode: 'B5204T2',
          cc: 1984,
          kw: 132,
          pk: 180,
          disp: '2.0',
          trim: '2.0T',
          motorType: 'Turbo (LPT)',
          edition: 'Classic',
          gearbox: inferredS70V70Gearbox,
        };
      }
      return {
        motorcode: 'B5202S',
        cc: 1984,
        kw: 93,
        pk: 126,
        disp: '2.0',
        trim: '2.0 10V',
        motorType: 'Atmosferisch',
        edition: 'Classic',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if (kwRound >= 120 && kwRound <= 130 && !is20) {
      return {
        motorcode: bouwjaar >= 1999 ? 'B5244S' : 'B5254S',
        cc: rawCc || 2435,
        kw: kwRound || 125,
        pk: 170,
        disp: is23 ? '2.3' : bouwjaar >= 1999 ? '2.4' : '2.5',
        trim: is23 ? '2.3 20V' : bouwjaar >= 1999 ? '2.4 20V' : '2.5 20V',
        motorType: 'Atmosferisch',
        edition: 'Classic',
        gearbox: inferredS70V70Gearbox,
      };
    }
    if (kwRound >= 100 && kwRound <= 112 && !is20) {
      return {
        motorcode: bouwjaar >= 1999 ? 'B5244S2' : 'B5252S',
        cc: 2435,
        kw: kwRound || 106,
        pk: kwRound === 103 ? 140 : 144,
        disp: bouwjaar >= 1999 ? '2.4' : '2.5',
        trim: bouwjaar >= 1999 ? '2.4 140pk' : '2.5 10V',
        motorType: 'Atmosferisch',
        edition: 'Classic',
        gearbox: inferredS70V70Gearbox,
      };
    }

    // 2435 cc of volledig gewiste cc/kW (bv. LPG-ombouw) met geldige EUR bruto_bpm
    if (((rawCc >= 2400 && rawCc <= 2454) || rawCc === 0) && kwRound === 0) {
      const validEurBpm = brutoBpm > 0 && brutoBpm <= 20000 ? brutoBpm : 0;
      const bpm20vMin = model === 'V70' ? 9650 : 8750;
      const bpmTurboMin = model === 'V70' ? 11400 : 10850;
      const bpmT5Min = model === 'V70' ? 13200 : 12600;
      if (rawCc === 0 && validEurBpm >= bpmT5Min) {
        return {
          motorcode: model === '850' ? 'B5234T' : 'B5234T3',
          cc: 2319,
          kw: model === '850' ? 166 : 176,
          pk: model === '850' ? 226 : 240,
          disp: '2.3',
          trim: model === '850' ? '2.3 T-5' : '2.3 T5',
          motorType: 'Turbo (HPT)',
          edition: 'T5',
          gearbox: inferredS70V70Gearbox,
        };
      }
      if (validEurBpm >= bpmTurboMin) {
        return {
          motorcode: 'B5254T',
          cc: 2435,
          kw: 142,
          pk: 193,
          disp: bouwjaar >= 2000 ? '2.4' : '2.5',
          trim: bouwjaar >= 2000 ? '2.4T' : '2.5T',
          motorType: 'Turbo (LPT)',
          edition: 'Classic',
          gearbox: inferredS70V70Gearbox,
        };
      }
      if (validEurBpm >= bpm20vMin) {
        return {
          motorcode: bouwjaar >= 1999 ? 'B5244S' : 'B5254S',
          cc: 2435,
          kw: 125,
          pk: 170,
          disp: bouwjaar >= 1999 ? '2.4' : '2.5',
          trim: bouwjaar >= 1999 ? '2.4 20V' : '2.5 20V',
          motorType: 'Atmosferisch',
          edition: 'Classic',
          gearbox: inferredS70V70Gearbox,
        };
      }
      return {
        motorcode: bouwjaar >= 1999 ? 'B5244S2' : 'B5252S',
        cc: 2435,
        kw: bouwjaar >= 1999 ? 103 : 106,
        pk: bouwjaar >= 1999 ? 140 : 144,
        disp: bouwjaar >= 1999 ? '2.4' : '2.5',
        trim: bouwjaar >= 1999 ? '2.4 140pk' : '2.5 10V',
        motorType: 'Atmosferisch',
        edition: 'Classic',
        gearbox: inferredS70V70Gearbox,
      };
    }
  }

  return undefined;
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

  const toelatingInt = parseInt(toelatingRaw, 10) || 0;
  const bpmNum = row.bruto_bpm ? parseInt(row.bruto_bpm, 10) || 0 : 0;

  const decoded = decodeP80VariantAndUitvoering(
    row.variant,
    row.uitvoering,
    row.eerste_kleur,
    bouwjaar,
    model,
    bpmNum,
    row.tweede_kleur
  );
  const rawHb = (row.handelsbenaming || `VOLVO ${model}`).trim();
  const hName = rawHb.toUpperCase();
  const rawCcNum = row.cilinderinhoud ? parseInt(row.cilinderinhoud, 10) || 0 : 0;
  const rawKwNum = row.nettomaximumvermogen ? parseFloat(row.nettomaximumvermogen) || 0 : 0;
  const wbNum = row.wielbasis ? parseInt(row.wielbasis, 10) || 0 : 0;
  const maxMassaNum = row.toegestane_maximum_massa_voertuig
    ? parseInt(row.toegestane_maximum_massa_voertuig, 10) || 0
    : 0;
  const isOrigineelNL = Boolean(
    toelatingRaw && tenaamstellingNlRaw && toelatingRaw === tenaamstellingNlRaw
  );

  const vSpec =
    decoded.engineSpec ||
    inferNoVariantP80Spec({
      model,
      bouwjaar,
      toelatingInt,
      hName,
      eersteKleur: row.eerste_kleur,
      tweedeKleur: row.tweede_kleur,
      rawCc: rawCcNum,
      rawKw: rawKwNum,
      wielbasis: wbNum,
      brutoBpm: bpmNum,
      maxMassa: maxMassaNum,
      inrichting: row.inrichting,
      isImport: Boolean(toelatingRaw && tenaamstellingNlRaw && !isOrigineelNL),
    });

  // Transmissie voor het Overlevingsregister
  const effectiveGearbox = decoded.gearbox || vSpec?.gearbox;
  const isAuto =
    /\b(AUT|AUTO|AUTOMAAT|AUTOMATIC|GEARTRONIC)\b/i.test(rawHb) ||
    Boolean(effectiveGearbox?.startsWith('Automaat'));
  const isManual =
    !isAuto &&
    (/\b(HAND|MANUAL|5-BAK)\b/i.test(rawHb) ||
      Boolean(effectiveGearbox?.startsWith('Handgeschakeld')));
  const transmissie: RdwRegisterVehicle['transmissie'] = isAuto
    ? 'AUTOMAAT'
    : isManual
    ? 'HANDGESCHAKELD'
    : 'ONBEKEND';
  const transmissieLabel = isAuto ? 'Automaat' : isManual ? 'Handgeschakeld' : '';

  // Cilinderinhoud: eerst uit RDW kolom, anders uit Volvo variantcode, anders uit handelsbenaming
  const isT5RName = hasT5RInName(hName);
  const rawCc = rawCcNum > 0 ? rawCcNum : null;
  const inferredCc =
    hName.includes('2.0')
      ? 1984
      : isT5RName || hName.includes('2.3')
      ? 2319
      : hName.includes('TDI')
      ? 2461
      : hName.includes('2.5') || hName.includes('2.4') || hName.includes('GLT')
      ? 2435
      : null;

  const cilinderinhoud = rawCc || vSpec?.cc || inferredCc || null;
  const aantalCilinders =
    (row.aantal_cilinders ? parseInt(row.aantal_cilinders, 10) || null : null) || 5;

  const rawCarrosserie = normalizeCarrosserieLabel(row.inrichting);
  const carrosserie =
    rawCarrosserie === 'Personenauto' && decoded.bodyFromVariant
      ? decoded.bodyFromVariant
      : rawCarrosserie;

  // Duidelijk motorlabel voor in het Overlevingsregister
  let motorLabel: string;
  if (vSpec) {
    motorLabel = `${vSpec.trim} (${vSpec.pk} pk)`;
  } else if (isT5RName) {
    motorLabel =
      cilinderinhoud && cilinderinhoud <= 2050 ? '2.0 T-5R (211 pk)' : '2.3 T-5R (240 pk)';
  } else if (hasRInName(hName)) {
    motorLabel =
      cilinderinhoud && cilinderinhoud <= 2050 ? '2.0 R (211 pk)' : '2.3 R (250 pk)';
  } else if (hName.includes('T5') || hName.includes('T-5')) {
    motorLabel =
      cilinderinhoud && cilinderinhoud <= 2050
        ? model === '850'
          ? '2.0 T-5 (211 pk)'
          : '2.0 T5 (226 pk)'
        : bouwjaar <= 1996
        ? '2.3 T-5 (226 pk)'
        : '2.3 T5 (240 pk)';
  } else if (hName.includes('TDI') || (cilinderinhoud && cilinderinhoud >= 2455 && cilinderinhoud <= 2510)) {
    motorLabel = '2.5 TDI (140 pk)';
  } else if (hName.includes('GLT') || ((hName.includes('2.5') || hName.includes('2.4')) && hName.includes('20V'))) {
    motorLabel = '2.5 20V (170 pk)';
  } else if ((hName.includes('2.5') || hName.includes('2.4')) && hName.includes('10V')) {
    motorLabel = '2.5 10V (144 pk)';
  } else if (hName.includes('2.0') && hName.includes('20V')) {
    motorLabel = '2.0 20V (143 pk)';
  } else if (hName.includes('2.0') && hName.includes('10V')) {
    motorLabel = '2.0 10V (126 pk)';
  } else if (cilinderinhoud && cilinderinhoud >= 2280 && cilinderinhoud <= 2360) {
    motorLabel = '2.3 Turbo';
  } else if (cilinderinhoud && cilinderinhoud >= 1940 && cilinderinhoud <= 2050) {
    motorLabel = '2.0 5-cilinder';
  } else if (cilinderinhoud && cilinderinhoud >= 2400 && cilinderinhoud <= 2454) {
    motorLabel = `${bouwjaar <= 1998 ? '2.5' : '2.4'} 5-cilinder`;
  } else if (cilinderinhoud) {
    motorLabel = `${(cilinderinhoud / 1000).toFixed(1)} ${aantalCilinders}-cilinder`;
  } else {
    motorLabel = `${aantalCilinders}-cilinder`;
  }

  // Kleur op basis van RDW-kleur, model, bouwjaar én variant/motorcontext
  const colorContext = [
    rawHb,
    vSpec?.trim,
    decoded.isXcFromCode ? 'XC' : '',
    decoded.isMe7ModelYear ? 'ME7' : '',
    motorLabel,
  ]
    .filter(Boolean)
    .join(' ');
  const resolvedColor = resolveVehicleColor(
    row.eerste_kleur,
    colorContext,
    model,
    bouwjaar,
    row.tweede_kleur
  );

  // Verrijk handelsbenaming wanneer RDW enkel modelnaam ("850", "V70") óf onvolledige importnaam
  // (zoals "850 T5 2.0" / "850 TURBO" bij een echte T-5R of R) heeft opgeslagen
  const isRName = hasRInName(hName);
  const bareModelHb = hName === model || hName === `VOLVO ${model}`;
  const isUpgradedSpecialEdition =
    Boolean(vSpec) &&
    ((vSpec!.edition === 'T-5R' && !isT5RName) ||
      (vSpec!.edition === 'R' && !isRName) ||
      (vSpec!.edition === 'AWD / Cross Country' && !/\b(AWD|XC|CROSS)\b/.test(hName)));

  const specialeEditie: SpecialeEditie =
    vSpec && vSpec.edition !== 'Classic'
      ? vSpec.edition
      : isT5RName
      ? 'T-5R'
      : isRName
      ? 'R'
      : hName.includes('XC') || hName.includes('CROSS COUNTRY')
      ? 'AWD / Cross Country'
      : hName.includes('T5') || hName.includes('T-5') || hName.includes('TURBO')
      ? 'T5'
      : 'Classic';

  const handelsbenaming =
    (bareModelHb || isUpgradedSpecialEdition) && vSpec
      ? `${model} ${vSpec.trim}${isAuto ? ' Aut.' : ''}`
      : rawHb;

  return {
    kenteken: formatKenteken(clean),
    cleanKenteken: clean,
    model,
    handelsbenaming,
    uitvoering: vSpec?.trim,
    specialeEditie,
    carrosserie,
    motorLabel,
    transmissie,
    transmissieLabel,
    bouwjaar,
    datumEersteToelating: formatRdwYyyyMmDd(toelatingRaw),
    eersteKleur: resolvedColor.rdwKleur !== 'DIVERSEN' ? resolvedColor.rdwKleur : 'ONBEKEND',
    p80KleurCode: resolvedColor.p80Kleur?.code,
    kleurLabel: resolvedColor.displayName,
    kleurHex: resolvedColor.hex,
    cilinderinhoud,
    aantalCilinders,
    apkGeldigTot,
    apkVervaldatumRaw: apkRaw,
    apkIsGeldig,
    isOrigineelNL,
  };
}

export function mapLocalCarToRegisterVehicle(car: VolvoCar): RdwRegisterVehicle {
  const isT5RCar =
    car.specialeEditie === 'T-5R' ||
    hasT5RInName(car.uitvoering) ||
    hasT5RInName(car.rdwGegevens.handelsbenaming);

  const resolved = resolveVehicleColor(
    String(car.rdwKleur || ''),
    [car.uitvoering, isT5RCar ? 'T-5R' : '', car.model].filter(Boolean).join(' '),
    car.model,
    car.bouwjaar
  );

  // Een 850 T-5R in het groen is af fabriek 100% uitsluitend Dark Olive Pearl · 421 (nooit Tropic Green)
  const isGreenT5R =
    isT5RCar &&
    car.model === '850' &&
    String(car.rdwKleur || '').toUpperCase() === 'GROEN' &&
    (!car.kleur || car.kleur.includes('Tropic') || !car.p80KleurCode);

  const effectiveP80Code = isGreenT5R ? '421' : car.p80KleurCode;
  const effectiveKleur = isGreenT5R ? 'Dark Olive Pearl · 421' : car.kleur;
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

  const isAuto = car.transmissie.startsWith('Automaat');
  const isManual = car.transmissie.startsWith('Handgeschakeld');

  const cleanUitvoering = car.uitvoering
    .replace(/^VOLVO[\s\-]+/i, '')
    .replace(new RegExp(`^${car.model}[\\s\\-]*`, 'i'), '')
    .trim();
  const trimWithoutRedundantBody = cleanUitvoering
    .replace(/\s+(Coupé|Coupe|Cabriolet|Stationwagen|Sedan|Personenauto)$/i, '')
    .trim();
  const effectiveTrim = trimWithoutRedundantBody || cleanUitvoering;

  const rawRdwHb = (car.rdwGegevens.handelsbenaming || '').trim();
  const upperRdwHb = rawRdwHb.toUpperCase();
  const isBareRdwHb =
    !rawRdwHb || upperRdwHb === car.model || upperRdwHb === `VOLVO ${car.model}`;
  const isUpgradedSpecial =
    (car.specialeEditie === 'T-5R' && !hasT5RInName(upperRdwHb)) ||
    (car.specialeEditie === 'R' && !hasRInName(upperRdwHb)) ||
    (car.specialeEditie === 'AWD / Cross Country' && !/\b(AWD|XC|CROSS)\b/.test(upperRdwHb));

  let handelsbenaming =
    car.specsGeverifieerdDoorEigenaar || isBareRdwHb || isUpgradedSpecial
      ? effectiveTrim
        ? `${car.model} ${effectiveTrim}`
        : car.model
      : rawRdwHb;

  if (isAuto && !/\b(AUT|AUTO|AUTOMAAT|AUTOMATIC|GEARTRONIC)\b/i.test(handelsbenaming)) {
    handelsbenaming = `${handelsbenaming} Aut.`;
  } else if (isManual && car.specsGeverifieerdDoorEigenaar) {
    handelsbenaming = handelsbenaming.replace(/\s+\b(AUT\.?|AUTOMAAT)\b/gi, '').trim();
  }

  const formattedKleurLabel = formatVerifiedColorDisplay(
    effectiveKleur || resolved.displayName,
    effectiveP80Code,
    car.specsGeverifieerdDoorEigenaar
  );
  const isCustomOwnerColor =
    Boolean(car.specsGeverifieerdDoorEigenaar && !effectiveP80Code) &&
    formattedKleurLabel.toLowerCase().includes('custom');

  return {
    kenteken: car.kenteken,
    cleanKenteken: car.cleanKenteken,
    model: car.model,
    handelsbenaming,
    uitvoering: car.uitvoering,
    specialeEditie: car.specialeEditie,
    carrosserie: normalizeCarrosserieLabel(car.rdwGegevens.inrichting),
    motorLabel: car.motor,
    transmissie: isAuto ? 'AUTOMAAT' : isManual ? 'HANDGESCHAKELD' : 'ONBEKEND',
    transmissieLabel: isAuto ? 'Automaat' : isManual ? 'Handgeschakeld' : '',
    bouwjaar: car.bouwjaar,
    datumEersteToelating: car.rdwGegevens.datumEersteToelating,
    eersteKleur:
      car.specsGeverifieerdDoorEigenaar && car.rdwKleur
        ? String(car.rdwKleur).toUpperCase()
        : effectiveP80Code
        ? resolved.rdwKleur
        : String(car.rdwKleur || resolved.rdwKleur).toUpperCase(),
    p80KleurCode: isCustomOwnerColor ? undefined : effectiveP80Code || resolved.p80Kleur?.code,
    kleurLabel: formattedKleurLabel,
    kleurHex: isGreenT5R ? '#14532D' : car.kleurcode || resolved.hex,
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
  if (filters.excludePlates && filters.excludePlates.length > 0) {
    const isExcluded = filters.excludePlates.some((p) => cleanKenteken(p) === v.cleanKenteken);
    if (isExcluded) return false;
  }

  if (filters.onlyPlates !== undefined) {
    if (filters.onlyPlates.length === 0) return false;
    const isIncluded = filters.onlyPlates.some((p) => cleanKenteken(p) === v.cleanKenteken);
    if (!isIncluded) return false;
  }

  const model = (filters.model || 'ALL').toUpperCase();
  if (model !== 'ALL' && v.model !== model) return false;

  const carrosserie = (filters.carrosserie || 'ALL').toLowerCase();
  if (carrosserie !== 'ALL' && carrosserie !== 'all') {
    const vCarr = v.carrosserie.toLowerCase().replace('é', 'e');
    if (vCarr !== carrosserie) return false;
  }

  const apk = (filters.apk || 'ALL').toUpperCase();
  if (apk === 'MET_APK' && !v.apkIsGeldig) return false;
  if ((apk === 'ZONDER_APK' || apk === 'PROJECT') && v.apkIsGeldig) return false;

  const kleur = (filters.kleur || 'ALL').toUpperCase();
  if (kleur !== 'ALL') {
    if (kleur.startsWith('CODE:')) {
      const targetCode = kleur.slice(5);
      const matchesCode =
        v.p80KleurCode === targetCode ||
        (!v.p80KleurCode && v.kleurLabel.includes(targetCode));
      if (!matchesCode) return false;
    } else if (kleur === 'SAFFRAAN') {
      if (v.p80KleurCode !== '435' && v.eersteKleur !== 'SAFFRAAN') return false;
    } else if (v.eersteKleur !== kleur) {
      return false;
    }
  }

  const motor = (filters.motor || 'ALL').toUpperCase();
  if (motor !== 'ALL') {
    const cc = v.cilinderinhoud || 0;
    const hb = v.handelsbenaming.toUpperCase();
    if (
      motor === '2.3' &&
      !(cc >= 2280 && cc <= 2360) &&
      !(cc === 0 && (hb.includes('2.3') || hb.includes('T5') || hb.includes('T-5')))
    ) {
      return false;
    }
    if (motor === '2.5' && !(cc >= 2400 && cc <= 2454)) return false;
    if (motor === '2.0' && !(cc >= 1940 && cc <= 2050)) return false;
    if (motor === 'TDI' && !(cc >= 2455 && cc <= 2500) && !hb.includes('TDI') && !hb.includes('DIESEL')) {
      return false;
    }
  }

  const transmissie = (filters.transmissie || 'ALL').toUpperCase();
  if (transmissie === 'HANDGESCHAKELD' && v.transmissie !== 'HANDGESCHAKELD') return false;
  if (transmissie === 'AUTOMAAT' && v.transmissie !== 'AUTOMAAT') return false;

  const editie = (filters.editie || 'ALL').toUpperCase();
  if (editie !== 'ALL') {
    const hb = v.handelsbenaming.toUpperCase();
    const ed = v.specialeEditie;
    if (editie === 'T-5R' || editie === 'T5R') {
      if (ed !== 'T-5R' && !hasT5RInName(hb)) return false;
    } else if (editie === 'R') {
      if (ed !== 'R' && !hasRInName(hb)) return false;
    } else if (editie === 'T5' || editie === 'TURBO') {
      const isPlainT5 =
        ed === 'T5' ||
        ((hb.includes('T5') || hb.includes('T-5') || hb.includes('TURBO')) &&
          ed !== 'T-5R' &&
          ed !== 'R');
      if (!isPlainT5) return false;
    } else if (editie === 'AWD' || editie === 'XC') {
      if (ed !== 'AWD / Cross Country' && !/\b(AWD|XC|CROSS)\b/i.test(hb)) return false;
    } else if (editie === 'CLASSIC') {
      if (ed && ed !== 'Classic') return false;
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
      if (!hasT5RInName(hb) && !hasT5RInName(v.motorLabel) && !v.cleanKenteken.includes('T5R')) {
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

function toSortableToelatingKey(v: RdwRegisterVehicle): string {
  const d = v.datumEersteToelating;
  if (d && d.length === 10 && d[2] === '-' && d[5] === '-') {
    return `${d.slice(6, 10)}${d.slice(3, 5)}${d.slice(0, 2)}`;
  }
  return `${v.bouwjaar}0101`;
}

export function sortRegisterVehicles(
  vehicles: RdwRegisterVehicle[],
  sort?: string
): RdwRegisterVehicle[] {
  const copy = [...vehicles];
  switch (sort) {
    case 'bouwjaar_desc':
      return copy.sort((a, b) => {
        const ka = toSortableToelatingKey(a);
        const kb = toSortableToelatingKey(b);
        if (kb !== ka) return kb.localeCompare(ka);
        return a.cleanKenteken.localeCompare(b.cleanKenteken);
      });
    case 'apk_desc':
      return copy.sort((a, b) => {
        const aa = a.apkVervaldatumRaw || '';
        const ab = b.apkVervaldatumRaw || '';
        if (ab !== aa) return ab.localeCompare(aa);
        return a.cleanKenteken.localeCompare(b.cleanKenteken);
      });
    case 'kenteken_asc':
      return copy.sort((a, b) => a.cleanKenteken.localeCompare(b.cleanKenteken));
    case 'bouwjaar_asc':
    default:
      return copy.sort((a, b) => {
        const ka = toSortableToelatingKey(a);
        const kb = toSortableToelatingKey(b);
        if (ka !== kb) return ka.localeCompare(kb);
        return a.cleanKenteken.localeCompare(b.cleanKenteken);
      });
  }
}

/**
 * Razendsnelle in-memory query op de gecachete RDW P80-dataset (~10.600 auto's).
 * Berekent in één enkele pass zowel de gefilterde lijst, het totaal als de APK-verdeling
 * (los van het actieve APK-filter indien ALL, of binnen het filter).
 */
export function queryRegisterVehiclesInMemory(
  allVehicles: RdwRegisterVehicle[],
  filters: RdwRegisterFilters
): {
  matched: RdwRegisterVehicle[];
  totaal: number;
  metApk: number;
  zonderApk: number;
} {
  const excludeSet =
    filters.excludePlates && filters.excludePlates.length > 0
      ? new Set(filters.excludePlates.map((p) => cleanKenteken(p)).filter(Boolean))
      : null;

  const filtersWithoutExclude: RdwRegisterFilters = excludeSet
    ? { ...filters, excludePlates: undefined }
    : filters;

  const matched: RdwRegisterVehicle[] = [];
  let metApk = 0;

  for (let i = 0; i < allVehicles.length; i++) {
    const v = allVehicles[i];
    if (excludeSet && excludeSet.has(v.cleanKenteken)) continue;
    if (!matchesRegisterFilters(v, filtersWithoutExclude)) continue;

    matched.push(v);
    if (v.apkIsGeldig) metApk += 1;
  }

  const sorted = sortRegisterVehicles(matched, filters.sort);
  const totaal = sorted.length;

  return {
    matched: sorted,
    totaal,
    metApk,
    zonderApk: totaal - metApk,
  };
}

/**
 * Streept door de community gemelde gesloopte auto's af tegen de ruwe RDW-statistieken,
 * zodat de overlevingscijfers per model en totaal nauwkeurig blijven.
 */
export function applyScrappedDeductionsToStats(
  stats: RdwP80Stats,
  scrapped: SloopMelding[]
): RdwP80Stats {
  if (!scrapped || scrapped.length === 0) return stats;

  // Ontdubbel op cleanKenteken
  const uniqueScrapped = new Map<string, SloopMelding>();
  for (const item of scrapped) {
    if (item.cleanKenteken) {
      uniqueScrapped.set(item.cleanKenteken, item);
    }
  }

  const updatedModellen = stats.modellen.map((m) => {
    let deductApk = 0;
    let deductNoApk = 0;

    for (const s of uniqueScrapped.values()) {
      if (s.model === m.model) {
        if (s.wasApkGeldig) deductApk += 1;
        else deductNoApk += 1;
      }
    }

    const metApk = Math.max(0, m.metApk - deductApk);
    const zonderApk = Math.max(0, m.zonderApk - deductNoApk);
    const totaal = metApk + zonderApk;
    const percentage = totaal > 0 ? Math.round((metApk / totaal) * 100) : 0;

    return {
      ...m,
      totaal,
      metApk,
      zonderApk,
      percentage,
    };
  });

  const totaalGeregistreerd = updatedModellen.reduce((sum, m) => sum + m.totaal, 0);
  const totaalMetApk = updatedModellen.reduce((sum, m) => sum + m.metApk, 0);
  const totaalZonderApk = updatedModellen.reduce((sum, m) => sum + m.zonderApk, 0);
  const overlevingsPercentage =
    totaalGeregistreerd > 0 ? Math.round((totaalMetApk / totaalGeregistreerd) * 100) : 0;

  return {
    ...stats,
    totaalGeregistreerd,
    totaalMetApk,
    totaalZonderApk,
    overlevingsPercentage,
    modellen: updatedModellen,
  };
}

export interface RawRdwFullVehicleRow {
  kenteken?: string;
  merk?: string;
  handelsbenaming?: string;
  variant?: string;
  uitvoering?: string;
  inrichting?: string;
  eerste_kleur?: string;
  tweede_kleur?: string;
  cilinderinhoud?: string;
  aantal_cilinders?: string;
  massa_rijklaar?: string;
  toegestane_maximum_massa_voertuig?: string;
  wielbasis?: string;
  lengte?: string;
  typegoedkeuringsnummer?: string;
  bruto_bpm?: string;
  aantal_deuren?: string;
  datum_eerste_toelating?: string;
  datum_eerste_tenaamstelling_in_nederland?: string;
  datum_tenaamstelling?: string;
  vervaldatum_apk?: string;
  tellerstandoordeel?: string;
  vermogen_netto_max?: string;
}

/**
 * Strikte P80-onderstelvalidatie op basis van RDW-chassisvariant, typegoedkeuring,
 * wielbasis, voertuiglengte en datum eerste toelating.
 * Weert nieuwere generaties zoals:
 * - Volvo C70 2e generatie (2006–2013, P1-onderstel met stalen klapdak: variant MC.., lengte 458 cm, wielbasis 264 cm, *0076*)
 * - Volvo V70 2e generatie / V70N (2000–2007, P2-onderstel: variant SW../SZ.., wielbasis 276 cm, *0040*)
 * - Volvo V70 3e generatie (2007–2016, P3-onderstel: variant BW../BZ.., wielbasis 282 cm)
 */
export function validateP80Platform(input: {
  cleanKenteken: string;
  model: VolvoModel;
  datumEersteToelating?: string;
  bouwjaar?: number;
  wielbasis?: number | string;
  lengte?: number | string;
  variant?: string;
  uitvoering?: string;
  typegoedkeuringsnummer?: string;
}): { valid: true } | { valid: false; reason: string } {
  const formattedPlate = formatKenteken(input.cleanKenteken || '');
  const rawDate = String(input.datumEersteToelating || '').replace(/\D/g, '');
  // Let op: als datum al geformatteerd is als DD-MM-YYYY (bijv. in VolvoCar.rdwGegevens), zet om naar YYYYMMDD
  let toelatingInt = 0;
  let parsedYear = input.bouwjaar || 0;

  if (rawDate.length === 8) {
    const firstFour = parseInt(rawDate.slice(0, 4), 10);
    const lastFour = parseInt(rawDate.slice(4, 8), 10);
    if (firstFour >= 1980 && firstFour <= 2035) {
      toelatingInt = parseInt(rawDate, 10);
      if (!parsedYear) parsedYear = firstFour;
    } else if (lastFour >= 1980 && lastFour <= 2035) {
      const dd = rawDate.slice(0, 2);
      const mm = rawDate.slice(2, 4);
      const yyyy = rawDate.slice(4, 8);
      toelatingInt = parseInt(`${yyyy}${mm}${dd}`, 10);
      if (!parsedYear) parsedYear = lastFour;
    }
  }

  const wb =
    typeof input.wielbasis === 'number'
      ? input.wielbasis
      : parseInt(String(input.wielbasis || '0'), 10) || 0;
  const lengte =
    typeof input.lengte === 'number'
      ? input.lengte
      : parseInt(String(input.lengte || '0'), 10) || 0;
  const varCode = (input.variant || input.uitvoering || '').trim().toUpperCase();
  const typeGoedkeuring = (input.typegoedkeuringsnummer || '').trim().toLowerCase();

  if (input.model === 'C70') {
    const isExplicitP80C70 = varCode.startsWith('NK') || varCode.startsWith('NC');
    const isP1SecondGenC70 =
      varCode.startsWith('MC') ||
      typeGoedkeuring.includes('*0076*') ||
      (lengte > 0 && lengte <= 464) ||
      (wb === 264 && parsedYear >= 2006) ||
      toelatingInt > 20060601 ||
      parsedYear >= 2007 ||
      (parsedYear === 2006 && !isExplicitP80C70 && !(lengte >= 470 && lengte <= 475));

    if (isP1SecondGenC70) {
      return {
        valid: false,
        reason: `Kenteken ${formattedPlate} is een Volvo C70 van de 2e generatie (${
          parsedYear || '2006+'
        }, P1-onderstel met stalen klapdak). P80 Legacy is specifiek bedoeld voor de 1e generatie C70 Coupé & Softtop Cabriolet (1997–2005) op het P80-onderstel.`,
      };
    }

    if (parsedYear > 0 && parsedYear < 1996) {
      return {
        valid: false,
        reason: `Kenteken ${formattedPlate} valt met bouwjaar ${parsedYear} buiten de productieperiode van de Volvo C70 op het P80-onderstel (1997–2005).`,
      };
    }

    return { valid: true };
  }

  if (input.model === 'V70') {
    const isP3V70 =
      varCode.startsWith('BW') ||
      varCode.startsWith('BZ') ||
      wb >= 280 ||
      parsedYear >= 2008;

    if (isP3V70) {
      return {
        valid: false,
        reason: `Kenteken ${formattedPlate} is een Volvo V70 van de 3e generatie (${
          parsedYear || '2007+'
        }, P3-onderstel). P80 Legacy is specifiek bedoeld voor de 1e generatie V70 (1997–2000) op het P80-onderstel.`,
      };
    }

    const isP2V70N =
      varCode.startsWith('SW') ||
      varCode.startsWith('SZ') ||
      varCode.startsWith('SJ') ||
      typeGoedkeuring.includes('*0040*') ||
      (wb > 0 && (wb < 263 || wb > 269)) ||
      toelatingInt > 20010601 ||
      parsedYear >= 2002;

    if (isP2V70N) {
      return {
        valid: false,
        reason: `Kenteken ${formattedPlate} is een Volvo V70 van de 2e generatie / V70N (${
          parsedYear || '2000–2007'
        }, P2-onderstel met wielbasis 276 cm). P80 Legacy is specifiek bedoeld voor de 1e generatie V70 Classic (1997–2000) op het P80-onderstel.`,
      };
    }

    if (parsedYear > 0 && parsedYear < 1995) {
      return {
        valid: false,
        reason: `Kenteken ${formattedPlate} valt met bouwjaar ${parsedYear} buiten de productieperiode van de Volvo V70 op het P80-onderstel (1997–2000).`,
      };
    }

    return { valid: true };
  }

  if (input.model === 'S70') {
    if (
      varCode.startsWith('RS') ||
      varCode.startsWith('TS') ||
      varCode.startsWith('SW') ||
      varCode.startsWith('MC') ||
      (wb > 0 && wb >= 271) ||
      parsedYear > 2001 ||
      (parsedYear > 0 && parsedYear < 1995)
    ) {
      return {
        valid: false,
        reason: `Kenteken ${formattedPlate} valt met bouwjaar ${parsedYear} buiten het P80-onderstel van de Volvo S70 (1997–2000).`,
      };
    }
    return { valid: true };
  }

  if (input.model === '850') {
    if (
      varCode.startsWith('SW') ||
      varCode.startsWith('SZ') ||
      varCode.startsWith('BW') ||
      varCode.startsWith('MC') ||
      parsedYear > 1999 ||
      (parsedYear > 0 && parsedYear < 1990)
    ) {
      return {
        valid: false,
        reason: `Kenteken ${formattedPlate} valt met bouwjaar ${parsedYear} buiten de Volvo 850 generatie op het P80-onderstel (1991–1997).`,
      };
    }
    return { valid: true };
  }

  return { valid: true };
}

/**
 * Controleert of een opgeslagen VolvoCar daadwerkelijk op het P80-onderstel staat.
 */
export function isStoredVolvoCarP80(car: Pick<VolvoCar, 'cleanKenteken' | 'kenteken' | 'model' | 'bouwjaar' | 'rdwGegevens'>): boolean {
  const check = validateP80Platform({
    cleanKenteken: car.cleanKenteken || cleanKenteken(car.kenteken || ''),
    model: car.model,
    bouwjaar: car.bouwjaar,
    datumEersteToelating: car.rdwGegevens?.datumEersteToelating,
    wielbasis: car.rdwGegevens?.wielbasis,
  });
  return check.valid;
}

export interface RawRdwFuelRow {
  brandstof_omschrijving?: string;
  nettomaximumvermogen?: string;
  nominaal_continu_maximumvermogen?: string;
}

/**
 * Vertaalt een volledige RDW voertuig- en brandstofrespons (m9d7-ebf2 + 8ys7-d773)
 * naar een nauwkeurig VolvoCar object zonder dubbele modelnamen, valse pk-aannames of gegokte laknamen.
 */
export function mapFullRdwVehicleToVolvoCar(
  rdw: RawRdwFullVehicleRow,
  brandstofRows: RawRdwFuelRow[],
  todayStr: string
): { ok: true; car: VolvoCar } | { ok: false; status: number; error: string } {
  const clean = cleanKenteken(rdw.kenteken || '');
  const check = isClassicVolvoModel(rdw.handelsbenaming, rdw.merk);

  if (!check.isVolvo) {
    return {
      ok: false,
      status: 422,
      error: `Kenteken ${formatKenteken(clean)} is een ${rdw.merk || 'onbekend merk'} (${
        rdw.handelsbenaming || ''
      }), geen Volvo.`,
    };
  }

  if (!check.isSupportedModel || !check.detectedModel) {
    return {
      ok: false,
      status: 422,
      error: `Kenteken ${formatKenteken(clean)} is een ${
        rdw.handelsbenaming || 'Volvo'
      }. P80 Legacy richt zich specifiek op het P80-platform (850, S70, V70 en C70 1e generatie).`,
    };
  }

  const detectedModel = check.detectedModel;
  const rawHb = (rdw.handelsbenaming || '').trim();
  const hName = rawHb.toUpperCase();

  // 1. Datums & strikte P80-onderstelvalidatie
  const datumToelating = rdw.datum_eerste_toelating || '';
  const bouwjaar =
    datumToelating.length >= 4 ? parseInt(datumToelating.slice(0, 4), 10) || 1996 : 1996;

  const platformCheck = validateP80Platform({
    cleanKenteken: clean,
    model: detectedModel,
    datumEersteToelating: datumToelating,
    bouwjaar,
    wielbasis: rdw.wielbasis,
    lengte: rdw.lengte,
    variant: rdw.variant,
    uitvoering: rdw.uitvoering,
    typegoedkeuringsnummer: rdw.typegoedkeuringsnummer,
  });

  if (!platformCheck.valid) {
    return {
      ok: false,
      status: 422,
      error: platformCheck.reason,
    };
  }

  const formatOptDate = (raw?: string) =>
    raw && raw.length === 8 ? `${raw.slice(6, 8)}-${raw.slice(4, 6)}-${raw.slice(0, 4)}` : undefined;

  const geformatteerdeDatum = formatOptDate(datumToelating) || 'Onbekend';
  const geformatteerdeEersteTenaamstellingNL =
    formatOptDate(rdw.datum_eerste_tenaamstelling_in_nederland) || geformatteerdeDatum;
  const geformatteerdeTenaamstelling = formatOptDate(rdw.datum_tenaamstelling);

  // 2. APK
  const apkVervaldatum = rdw.vervaldatum_apk || '';
  const geformatteerdeApk = formatOptDate(apkVervaldatum) || 'N.v.t.';
  const apkIsGeldig = Boolean(apkVervaldatum && apkVervaldatum >= todayStr);
  const apkStatus = apkIsGeldig
    ? `Geldig tot ${geformatteerdeApk}`
    : apkVervaldatum
    ? `APK verlopen sinds ${geformatteerdeApk}`
    : 'Geen geldige APK';

  const toelatingInt = parseInt(datumToelating, 10) || 0;
  const bpmVal = parseInt(rdw.bruto_bpm || '0', 10) || 0;

  // 3. Brandstof, Volvo P80 variant-decoder & echt RDW-vermogen uit 8ys7-d773
  const decodedVariant = decodeP80VariantAndUitvoering(
    rdw.variant,
    rdw.uitvoering,
    rdw.eerste_kleur,
    bouwjaar,
    detectedModel,
    bpmVal,
    rdw.tweede_kleur
  );

  const uniqueFuels = Array.from(
    new Set(
      (brandstofRows || [])
        .map((b) => (b.brandstof_omschrijving || '').trim())
        .filter(Boolean)
    )
  );
  const brandstof = uniqueFuels.length > 0 ? uniqueFuels.join(' / ') : 'Benzine';

  let maxKw = 0;
  for (const b of brandstofRows || []) {
    const parsed = parseFloat(b.nettomaximumvermogen || b.nominaal_continu_maximumvermogen || '');
    if (!Number.isNaN(parsed) && parsed > maxKw) {
      maxKw = parsed;
    }
  }
  if (maxKw === 0 && rdw.vermogen_netto_max) {
    const fallbackKw = parseFloat(rdw.vermogen_netto_max);
    if (!Number.isNaN(fallbackKw) && fallbackKw > 0) maxKw = fallbackKw;
  }

  const rawCc = parseInt(rdw.cilinderinhoud || '0', 10) || 0;
  const wbVal = parseInt(rdw.wielbasis || '0', 10) || 0;
  const maxMassaVal = parseInt(rdw.toegestane_maximum_massa_voertuig || '0', 10) || 0;
  const isImportCar = Boolean(
    datumToelating &&
      rdw.datum_eerste_tenaamstelling_in_nederland &&
      datumToelating !== rdw.datum_eerste_tenaamstelling_in_nederland
  );

  const vSpec =
    decodedVariant.engineSpec ||
    inferNoVariantP80Spec({
      model: detectedModel,
      bouwjaar,
      toelatingInt,
      hName,
      eersteKleur: rdw.eerste_kleur,
      tweedeKleur: rdw.tweede_kleur,
      rawCc,
      rawKw: maxKw,
      wielbasis: wbVal,
      brutoBpm: bpmVal,
      maxMassa: maxMassaVal,
      inrichting: rdw.inrichting,
      isImport: isImportCar,
    });

  // 4. Cilinderinhoud & motorisering (aangevuld vanuit officiële Volvo variantcode of speciale-versie herkenning)
  const cc = rawCc > 0 ? rawCc : vSpec?.cc || 0;

  let inferredKw = 0;
  if (maxKw === 0 && !vSpec) {
    if (hasT5RInName(hName)) {
      inferredKw = cc > 0 && cc <= 2050 ? 155 : 177;
    } else if (hasRInName(hName)) {
      inferredKw = cc > 0 && cc <= 2050 ? 155 : 184;
    } else if (hName.includes('T5') || hName.includes('T-5')) {
      inferredKw = cc > 0 && cc <= 2050 ? 155 : bouwjaar <= 1996 ? 166 : 176;
    } else if (hName.includes('TDI')) {
      inferredKw = 103;
    } else if (hName.includes('20V') || hName.includes('GLT')) {
      inferredKw = cc > 0 && cc <= 2050 ? 105 : 125;
    } else if (hName.includes('10V')) {
      inferredKw = cc > 0 && cc <= 2050 ? 93 : 106;
    }
  }

  // Let op: bij T-5R heeft RDW soms 166 kW continu-vermogen i.p.v. 177 kW (240 pk) overboost opgeslagen
  const useSpecOverboost =
    vSpec?.edition === 'T-5R' && vSpec.pk === 240 && maxKw >= 164 && maxKw <= 168;
  const vermogenKw =
    useSpecOverboost ? vSpec!.kw : maxKw > 0 ? Math.round(maxKw) : vSpec?.kw || inferredKw;
  const vermogenPk =
    useSpecOverboost
      ? vSpec!.pk
      : maxKw > 0
      ? Math.round(maxKw * 1.35962)
      : vSpec?.pk || (inferredKw > 0 ? Math.round(inferredKw * 1.35962) : 0);

  const aantalCilinders = parseInt(rdw.aantal_cilinders || '5', 10) || 5;
  const isDiesel =
    vSpec?.motorType === 'Diesel (TDI)' ||
    brandstof.toLowerCase().includes('diesel') ||
    hName.includes('TDI') ||
    hName.includes('DIESEL');

  let dispLabel = vSpec?.disp || '';
  if (!dispLabel) {
    if (isDiesel) {
      dispLabel = cc >= 2400 || hName.includes('2.5') ? '2.5 TDI' : 'TDI';
    } else if (hName.includes('2.3') || (cc >= 2280 && cc <= 2360)) {
      dispLabel = '2.3';
    } else if (hName.includes('2.0') || (cc >= 1940 && cc <= 2050)) {
      dispLabel = '2.0';
    } else if (hName.includes('2.5')) {
      dispLabel = '2.5';
    } else if (hName.includes('2.4')) {
      dispLabel = '2.4';
    } else if (cc >= 2400 && cc <= 2454) {
      dispLabel = bouwjaar <= 1998 ? '2.5' : '2.4';
    } else if (cc > 0) {
      dispLabel = (cc / 1000).toFixed(1);
    }
  }

  const isTurboHpt =
    vSpec?.motorType === 'Turbo (HPT)' ||
    (!isDiesel &&
      !vSpec &&
      (vermogenKw >= 150 ||
        hName.includes('T5') ||
        hName.includes('T-5') ||
        hName.includes('TURBO') ||
        hasRInName(hName) ||
        hasT5RInName(hName)));

  const isTurboLpt =
    vSpec?.motorType === 'Turbo (LPT)' ||
    (!isDiesel &&
      !isTurboHpt &&
      !vSpec &&
      ((vermogenKw >= 115 && (cc <= 2050 || vermogenKw >= 135)) || /\b2\.[045]T\b/.test(hName)));

  const motorType: MotorType = isDiesel
    ? 'Diesel (TDI)'
    : isTurboHpt
    ? 'Turbo (HPT)'
    : isTurboLpt
    ? 'Turbo (LPT)'
    : 'Atmosferisch';

  const codePart = vSpec?.motorcode ? ` ${vSpec.motorcode}` : '';
  const turboSuffix = isTurboHpt || isTurboLpt ? ' Turbo' : '';
  const powerSuffix =
    vermogenPk > 0 ? ` (${vermogenPk} pk)` : cc > 0 ? ` (${cc} cc)` : '';
  const motor = `${dispLabel ? dispLabel : ''}${codePart} ${aantalCilinders}-cilinder${turboSuffix}${powerSuffix}`.trim();

  // 5. Uitvoering zonder dubbele modelnaam, met upgrade indien RDW bij import bv. "850 T5 2.0" schreef voor een T-5R
  const carrosserieLabel =
    normalizeCarrosserieLabel(rdw.inrichting) === 'Personenauto' && decodedVariant.bodyFromVariant
      ? decodedVariant.bodyFromVariant
      : normalizeCarrosserieLabel(rdw.inrichting);
  const strippedHb = rawHb
    .replace(/^VOLVO[\s\-]+/i, '')
    .replace(new RegExp(`^${detectedModel}[\\s\\-]*`, 'i'), '')
    .replace(/\b(\d\.\d)\s+I\b/gi, '$1i')
    .replace(/\.+$/, '')
    .trim();

  const isBareGeneric =
    !strippedHb ||
    new RegExp(`^(${detectedModel}|TURBO|ESTATE|SEDAN)$`, 'i').test(strippedHb);

  const shouldUpgradeTrimFromSpec =
    Boolean(vSpec) &&
    ((vSpec!.edition === 'T-5R' && !hasT5RInName(hName)) ||
      (vSpec!.edition === 'R' && !hasRInName(hName)) ||
      (vSpec!.edition === 'AWD / Cross Country' && !/\b(AWD|XC|CROSS)\b/.test(hName)) ||
      (isBareGeneric && Boolean(vSpec?.trim)));

  const uitvoering =
    strippedHb && !shouldUpgradeTrimFromSpec
      ? strippedHb
      : vSpec
      ? `${vSpec.trim} ${carrosserieLabel}`.trim()
      : `${dispLabel ? dispLabel + (isTurboHpt || isTurboLpt ? ' Turbo ' : ' ') : ''}${carrosserieLabel}`.trim();

  // 6. Speciale editie & aandrijving
  const specialeEditie: SpecialeEditie =
    vSpec && vSpec.edition !== 'Classic'
      ? vSpec.edition
      : hasT5RInName(hName)
      ? 'T-5R'
      : hasRInName(hName)
      ? 'R'
      : hName.includes('XC') || hName.includes('CROSS COUNTRY')
      ? 'AWD / Cross Country'
      : hName.includes('T5') || hName.includes('T-5')
      ? 'T5'
      : hName.includes('AWD') || decodedVariant.isAwdFromCode || Boolean(vSpec?.awd)
      ? 'AWD / Cross Country'
      : 'Classic';

  const aandrijving: Aandrijving =
    decodedVariant.isAwdFromCode ||
    Boolean(vSpec?.awd) ||
    hName.includes('AWD') ||
    hName.includes('XC') ||
    hName.includes('CROSS COUNTRY')
      ? 'AWD'
      : 'FWD';

  // 7. Transmissie (uit handelsbenaming óf officiële Volvo uitvoeringscode / gewichtsherenning)
  const transmissie: TransmissieType = /\b(AUT|AUTO|AUTOMAAT|AUTOMATIC|GEARTRONIC)\b/i.test(rawHb)
    ? bouwjaar >= 2000 && detectedModel !== 'S70'
      ? 'Automaat (5-traps)'
      : 'Automaat (4-traps)'
    : /\b(HAND|MANUAL|5-BAK)\b/i.test(rawHb)
    ? 'Handgeschakeld (5-bak)'
    : decodedVariant.gearbox || vSpec?.gearbox || 'Niet geregistreerd';

  // 8. Tellerstandoordeel uit RDW
  const rawTeller = (rdw.tellerstandoordeel || '').toLowerCase();
  const tellerstandOordeel: VolvoCar['tellerstandOordeel'] = rawTeller.includes('onlogisch')
    ? 'Onlogisch'
    : rawTeller.includes('logisch')
    ? 'Logisch'
    : 'Geen oordeel';

  // 9. Officiële Volvo P80 fabriekskleur(en) + code op basis van RDW-kleur, model, bouwjaar & variant
  const colorContext = [
    rawHb,
    vSpec?.trim,
    decodedVariant.isXcFromCode ? 'XC' : '',
    decodedVariant.isMe7ModelYear ? 'ME7' : '',
    uitvoering,
  ]
    .filter(Boolean)
    .join(' ');
  const resolvedColor = resolveVehicleColor(
    rdw.eerste_kleur,
    colorContext,
    detectedModel,
    bouwjaar,
    rdw.tweede_kleur
  );

  const car: VolvoCar = {
    kenteken: formatKenteken(clean),
    cleanKenteken: clean,
    model: detectedModel,
    generatie: 'P80',
    uitvoering,
    bouwjaar,
    kleur: resolvedColor.displayName,
    kleurcode: resolvedColor.hex,
    rdwKleur: resolvedColor.rdwKleur,
    p80KleurCode: resolvedColor.p80Kleur?.code,
    isRdwRegisterOnly: true,
    motor,
    motorcode: vSpec?.motorcode,
    motorType,
    aandrijving,
    specialeEditie,
    brandstof,
    transmissie,
    apkStatus,
    apkGeldigTot: apkVervaldatum,
    apkIsGeldig,
    tellerstandOordeel,
    historieScore: apkIsGeldig ? 30 : 20,
    heroImage: '',
    rdwGegevens: {
      datumEersteToelating: geformatteerdeDatum,
      datumEersteTenaamstellingInNL: geformatteerdeEersteTenaamstellingNL,
      datumTenaamstelling: geformatteerdeTenaamstelling,
      aantalCilinders,
      cilinderinhoud: cc > 0 ? `${cc} cc` : 'Niet geregistreerd',
      massaRijklaar: parseInt(rdw.massa_rijklaar || '0', 10) || 0,
      vermogenKw,
      vermogenPk,
      wielbasis: parseInt(rdw.wielbasis || '266', 10) || 266,
      inrichting: carrosserieLabel,
      handelsbenaming: rawHb || `VOLVO ${detectedModel}`,
      aantalDeuren: parseInt(rdw.aantal_deuren || '4', 10) || 4,
    },
    statistieken: {
      bekendeEigenaren:
        geformatteerdeTenaamstelling &&
        geformatteerdeTenaamstelling !== geformatteerdeEersteTenaamstellingNL
          ? 2
          : 1,
      aantalFotos: 0,
      aantalOnderhoud: 0,
      aantalModificaties: 0,
      aantalVerhalen: 0,
      aantalDocumenten: 1,
    },
    volgersAantal: 0,
    laatstBijgewerkt: 'RDW Open Data',
  };

  return { ok: true, car };
}
