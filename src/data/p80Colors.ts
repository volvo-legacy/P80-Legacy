import type { RdwColor, P80ColorInfo } from '../types/volvo.ts';

/**
 * Officiële Volvo fabriekskleuren geleverd op het P80-platform (850, S70, V70, C70)
 * van modeljaar 1992 t/m 2005, inclusief koppeling aan de officiële RDW-kleurregistratie.
 */
export const P80_COLORS: P80ColorInfo[] = [
  // GEEL
  {
    code: '607',
    naam: 'Cream Yellow (T-Gul)',
    hex: '#E8D26C',
    rdwKleur: 'GEEL',
    beschrijving: 'De legendarische introductiekleur van de Volvo 850 T-5R (1995).',
    populairOp: '850 T-5R'
  },

  // ORANJE / GOUD / KOPER
  {
    code: '435',
    naam: 'Saffron Pearl (Saffraangeel)',
    hex: '#C76E2A',
    rdwKleur: 'ORANJE',
    beschrijving: 'Parelmoer oranje/goud, lanceerkleur van de V70 R (1998) en C70 Coupé/Cabrio.',
    populairOp: 'V70 R, C70'
  },
  {
    code: '433',
    naam: 'Autumn Gold Metallic',
    hex: '#B45309',
    rdwKleur: 'ORANJE',
    beschrijving: 'Warme goud-koper metallic lak voor de 850 en vroege V70.',
    populairOp: '850, V70'
  },

  // ROOD
  {
    code: '601',
    naam: 'Classic Red',
    hex: '#B91C1C',
    rdwKleur: 'ROOD',
    beschrijving: 'Klassiek effen rood, veelgekozen op de vroege 850 GLT en T-5.',
    populairOp: '850 GLT / T-5'
  },
  {
    code: '612',
    naam: 'Passion Red',
    hex: '#DC2626',
    rdwKleur: 'ROOD',
    beschrijving: 'Felle rode sportlak voor de 850 R, V70 R en C70.',
    populairOp: '850 R, V70 R, C70'
  },
  {
    code: '418',
    naam: 'Regent Red Metallic',
    hex: '#881337',
    rdwKleur: 'ROOD',
    beschrijving: 'Diepe bordeauxrode metallic lak, ingetogen luxe uitstraling.',
    populairOp: '850, S70, V70'
  },
  {
    code: '428',
    naam: 'Garnet Red Metallic',
    hex: '#7F1D1D',
    rdwKleur: 'ROOD',
    beschrijving: 'Donker robijnrood metallic, populair op de S70 en V70.',
    populairOp: 'S70, V70'
  },
  {
    code: '445',
    naam: 'Venetian Red Pearl',
    hex: '#991B1B',
    rdwKleur: 'ROOD',
    beschrijving: 'Diepe parelmoerrode tint met warme gloed, veel op de C70 en late V70.',
    populairOp: 'C70, V70'
  },
  {
    code: '441',
    naam: 'Coral Red Metallic / Laser Red',
    hex: '#BE123C',
    rdwKleur: 'ROOD',
    beschrijving: 'Levendig koraalrood metallic voor de C70 en V70.',
    populairOp: 'C70'
  },

  // BLAUW
  {
    code: '417',
    naam: 'Laser Blue Pearl',
    hex: '#1D4ED8',
    rdwKleur: 'BLAUW',
    beschrijving: 'De iconische parelmoerblauwe signatuurkleur van de Volvo V70 R (1999–2000).',
    populairOp: 'V70 R AWD'
  },
  {
    code: '414',
    naam: 'Nautic Blue Metallic',
    hex: '#1E3A8A',
    rdwKleur: 'BLAUW',
    beschrijving: 'Donkerblauwe metallic lak, een van de meest stijlvolle en verkochte P80-kleuren.',
    populairOp: '850, S70, V70, C70'
  },
  {
    code: '411',
    naam: 'Pacific Blue Metallic',
    hex: '#1E40AF',
    rdwKleur: 'BLAUW',
    beschrijving: 'Helder oceaanblauw metallic voor de 850 en S70.',
    populairOp: '850, S70'
  },
  {
    code: '406',
    naam: 'Dark Blue (Solid)',
    hex: '#172554',
    rdwKleur: 'BLAUW',
    beschrijving: 'Klassiek effen marineblauw, tijdloze basiskleur op de 850 Estate.',
    populairOp: '850 Estate'
  },
  {
    code: '444',
    naam: 'Polar Arctic Blue Pearl',
    hex: '#38BDF8',
    rdwKleur: 'BLAUW',
    beschrijving: 'Licht ijsblauw parelmoer voor de S70 en V70.',
    populairOp: 'S70, V70'
  },
  {
    code: '436',
    naam: 'Regatta Blue Metallic',
    hex: '#2563EB',
    rdwKleur: 'BLAUW',
    beschrijving: 'Fris koningsblauw metallic voor de V70 en C70.',
    populairOp: 'V70, C70'
  },
  {
    code: '419',
    naam: 'Silver Sand / Arctic Ice',
    hex: '#7DD3FC',
    rdwKleur: 'BLAUW',
    beschrijving: 'Zilverachtige zachtblauwe tint met koele glans.',
    populairOp: '850, S70'
  },

  // GROEN
  {
    code: '421',
    naam: 'Dark Olive Pearl',
    hex: '#14532D',
    rdwKleur: 'GROEN',
    beschrijving: 'Donkergroen parelmoer, de befaamde derde kleur van de 850 T-5R en 850 R.',
    populairOp: '850 T-5R, 850 R, V70 R'
  },
  {
    code: '602',
    naam: 'Classic Green',
    hex: '#166534',
    rdwKleur: 'GROEN',
    beschrijving: 'Solide jagersgroen, populair op de 850 GLE en GLT.',
    populairOp: '850'
  },
  {
    code: '412',
    naam: 'Emerald Green Metallic',
    hex: '#047857',
    rdwKleur: 'GROEN',
    beschrijving: 'Diep smaragdgroen metallic, veel geleverd op de 850 en V70.',
    populairOp: '850, V70'
  },
  {
    code: '443',
    naam: 'Tropic Green Metallic',
    hex: '#059669',
    rdwKleur: 'GROEN',
    beschrijving: 'Parelmoer groenblauw, karakteristiek voor de V70 en C70 Cabrio.',
    populairOp: 'V70, C70'
  },
  {
    code: '449',
    naam: 'Mistral Green Metallic',
    hex: '#10B981',
    rdwKleur: 'GROEN',
    beschrijving: 'Lichtgroen metallic met zilverachtige gloed.',
    populairOp: 'V70, S70'
  },

  // ZWART
  {
    code: '019',
    naam: 'Black Stone (Solid Black)',
    hex: '#111111',
    rdwKleur: 'ZWART',
    beschrijving: 'Diep effen zwart; één van de drie officiële kleuren van de 850 T-5R.',
    populairOp: '850 T-5R, 850 R, V70 R'
  },
  {
    code: '452',
    naam: 'Black Sapphire Metallic',
    hex: '#1A1A1A',
    rdwKleur: 'ZWART',
    beschrijving: 'Metallic zwart met fijne blauwgrijze kristallen, geleverd op de latere modellen.',
    populairOp: 'C70, V70 Classic'
  },

  // GRIJS / ZILVER
  {
    code: '426',
    naam: 'Mystic Silver Metallic',
    hex: '#94A3B8',
    rdwKleur: 'GRIJS',
    beschrijving: 'Klassiek zilvergrijs metallic, de meest tijdloze kleur op de P80-reeks.',
    populairOp: '850, S70, V70, C70'
  },
  {
    code: '427',
    naam: 'Anthracite Grey Metallic',
    hex: '#334155',
    rdwKleur: 'GRIJS',
    beschrijving: 'Donker antracietgrijs metallic, befaamd van de 850 R en Volans-velgen.',
    populairOp: '850 R, T5'
  },
  {
    code: '455',
    naam: 'Titanium Grey Pearl',
    hex: '#475569',
    rdwKleur: 'GRIJS',
    beschrijving: 'Modern donkergrijs parelmoer op de late V70 en C70.',
    populairOp: 'V70, C70'
  },
  {
    code: '431',
    naam: 'Aqua Metallic / Pewter Silver',
    hex: '#64748B',
    rdwKleur: 'GRIJS',
    beschrijving: 'Grijszilver met een subtiele blauwgroene tint.',
    populairOp: '850, S70'
  },
  {
    code: '442',
    naam: 'Granite Grey Metallic',
    hex: '#3F3F46',
    rdwKleur: 'GRIJS',
    beschrijving: 'Robuust granietgrijs voor de V70 XC en S70.',
    populairOp: 'V70 XC'
  },

  // WIT
  {
    code: '189',
    naam: 'Polar White',
    hex: '#F8FAFC',
    rdwKleur: 'WIT',
    beschrijving: 'Helder effen wit, iconisch voor de BTCC Volvo 850 Estate raceauto.',
    populairOp: '850 BTCC, S70, V70'
  },
  {
    code: '239',
    naam: 'White Pearl Metallic',
    hex: '#F1F5F9',
    rdwKleur: 'WIT',
    beschrijving: 'Parelmoer wit metallic, zeldzaam en geleverd op luxe C70 en V70.',
    populairOp: 'C70'
  },

  // PAARS / VIOLET
  {
    code: '423',
    naam: 'Cassis Pearl (Dark Plum)',
    hex: '#581C87',
    rdwKleur: 'PAARS',
    beschrijving: 'Zeer zeldzaam dieppaars parelmoer (pruim), verandert in het zonlicht.',
    populairOp: '850, C70, S70'
  },
  {
    code: '432',
    naam: 'Blackberry Metallic',
    hex: '#4C1D95',
    rdwKleur: 'PAARS',
    beschrijving: 'Diep donkerpaars metallic, geheimzinnige tint voor de 850 en C70.',
    populairOp: '850, C70'
  },

  // BRUIN / BEIGE / GOUD
  {
    code: '446',
    naam: 'Ash Gold Pearl',
    hex: '#CA8A04',
    rdwKleur: 'BRUIN',
    beschrijving: 'Asgoud parelmoer, kenmerkende kleur voor de V70 XC Cross Country.',
    populairOp: 'V70 XC Cross Country'
  },
  {
    code: '438',
    naam: 'Sandstone Metallic / Champagne',
    hex: '#B45309',
    rdwKleur: 'BRUIN',
    beschrijving: 'Warme zandsteen champagne metallic voor de S70 en V70.',
    populairOp: 'S70, V70'
  },
  {
    code: '420',
    naam: 'Desert Wind Metallic',
    hex: '#A16207',
    rdwKleur: 'BRUIN',
    beschrijving: 'Subtiele woestijnzand metallic tint.',
    populairOp: '850'
  }
];

export interface RdwColorDefinition {
  rdwKleur: RdwColor;
  label: string;
  badgeBg: string;
  badgeText: string;
  dotColor: string;
  representativeHex: string;
  p80Codes: string[];
}

export const RDW_KLEUREN: Record<RdwColor, RdwColorDefinition> = {
  BLAUW: {
    rdwKleur: 'BLAUW',
    label: 'Blauw',
    badgeBg: 'bg-blue-950/80 border-blue-800',
    badgeText: 'text-blue-300',
    dotColor: '#1D4ED8',
    representativeHex: '#1D4ED8',
    p80Codes: ['417', '414', '411', '406', '444', '436', '419']
  },
  ROOD: {
    rdwKleur: 'ROOD',
    label: 'Rood',
    badgeBg: 'bg-rose-950/80 border-rose-800',
    badgeText: 'text-rose-300',
    dotColor: '#DC2626',
    representativeHex: '#DC2626',
    p80Codes: ['601', '612', '418', '428', '445', '441']
  },
  ZWART: {
    rdwKleur: 'ZWART',
    label: 'Zwart',
    badgeBg: 'bg-neutral-900 border-neutral-700',
    badgeText: 'text-neutral-200',
    dotColor: '#171717',
    representativeHex: '#111111',
    p80Codes: ['019', '452']
  },
  GRIJS: {
    rdwKleur: 'GRIJS',
    label: 'Grijs / Zilver',
    badgeBg: 'bg-slate-900 border-slate-700',
    badgeText: 'text-slate-300',
    dotColor: '#94A3B8',
    representativeHex: '#94A3B8',
    p80Codes: ['426', '427', '455', '431', '442']
  },
  GROEN: {
    rdwKleur: 'GROEN',
    label: 'Groen',
    badgeBg: 'bg-emerald-950/80 border-emerald-800',
    badgeText: 'text-emerald-300',
    dotColor: '#14532D',
    representativeHex: '#14532D',
    p80Codes: ['421', '602', '412', '443', '449']
  },
  WIT: {
    rdwKleur: 'WIT',
    label: 'Wit',
    badgeBg: 'bg-neutral-800 border-neutral-600',
    badgeText: 'text-white',
    dotColor: '#F8FAFC',
    representativeHex: '#F8FAFC',
    p80Codes: ['189', '239']
  },
  GEEL: {
    rdwKleur: 'GEEL',
    label: 'Geel (T-Gul)',
    badgeBg: 'bg-yellow-950/80 border-yellow-800',
    badgeText: 'text-yellow-300',
    dotColor: '#E8D26C',
    representativeHex: '#E8D26C',
    p80Codes: ['607']
  },
  ORANJE: {
    rdwKleur: 'ORANJE',
    label: 'Oranje / Saffraan',
    badgeBg: 'bg-amber-950/80 border-amber-800',
    badgeText: 'text-amber-300',
    dotColor: '#C76E2A',
    representativeHex: '#C76E2A',
    p80Codes: ['435', '433']
  },
  BRUIN: {
    rdwKleur: 'BRUIN',
    label: 'Bruin / Goud',
    badgeBg: 'bg-amber-950/60 border-amber-900',
    badgeText: 'text-amber-200',
    dotColor: '#B45309',
    representativeHex: '#CA8A04',
    p80Codes: ['446', '438', '420']
  },
  PAARS: {
    rdwKleur: 'PAARS',
    label: 'Paars / Cassis',
    badgeBg: 'bg-purple-950/80 border-purple-800',
    badgeText: 'text-purple-300',
    dotColor: '#581C87',
    representativeHex: '#581C87',
    p80Codes: ['423', '432']
  },
  BEIGE: {
    rdwKleur: 'BEIGE',
    label: 'Beige / Zand',
    badgeBg: 'bg-amber-950/40 border-amber-900/40',
    badgeText: 'text-amber-200',
    dotColor: '#D4B996',
    representativeHex: '#D4B996',
    p80Codes: ['438', '420']
  },
  DIVERSEN: {
    rdwKleur: 'DIVERSEN',
    label: 'Diversen / Speciaal',
    badgeBg: 'bg-neutral-900 border-neutral-700',
    badgeText: 'text-neutral-400',
    dotColor: '#6B7280',
    representativeHex: '#6B7280',
    p80Codes: []
  }
};

/**
 * Vindt alle Volvo P80 fabriekskleuren die horen bij een specifieke RDW-kleur
 */
export function getP80ColorsForRdw(rdwKleur: string): P80ColorInfo[] {
  const normalized = (rdwKleur || '').toUpperCase().trim();
  return P80_COLORS.filter((c) => c.rdwKleur === normalized);
}

/**
 * Zoekt een P80 fabriekskleur op basis van code (bv. "607", "417", "435")
 */
export function getP80ColorByCode(code: string): P80ColorInfo | undefined {
  const clean = code.trim();
  return P80_COLORS.find((c) => c.code === clean);
}

/**
 * Bepaalt de RDW-kleur en gekoppelde P80 fabriekskleur op basis van een RDW-kleur string
 * en optionele handelsbenaming / kleurtekst.
 */
export function resolveVehicleColor(
  rawRdwKleur?: string,
  extraContext?: string
): {
  rdwKleur: RdwColor;
  rdwLabel: string;
  p80Kleur?: P80ColorInfo;
  displayName: string;
  hex: string;
} {
  const upperRdw = (rawRdwKleur || '').toUpperCase().trim();
  const context = (extraContext || '').toUpperCase();

  // 1. Detectie van iconische P80-versies aan de hand van context
  if (context.includes('T-5R') || context.includes('T5-R') || context.includes('607') || context.includes('GUL')) {
    const p80 = getP80ColorByCode('607');
    return {
      rdwKleur: 'GEEL',
      rdwLabel: RDW_KLEUREN.GEEL.label,
      p80Kleur: p80,
      displayName: p80?.naam || 'Cream Yellow (T-Gul / 607)',
      hex: p80?.hex || '#E8D26C'
    };
  }

  if (context.includes('SAFFRON') || context.includes('SAFFRAAN') || context.includes('435')) {
    const p80 = getP80ColorByCode('435');
    return {
      rdwKleur: 'ORANJE',
      rdwLabel: RDW_KLEUREN.ORANJE.label,
      p80Kleur: p80,
      displayName: p80?.naam || 'Saffron Pearl (435)',
      hex: p80?.hex || '#C76E2A'
    };
  }

  if (context.includes('LASER') || context.includes('417')) {
    const p80 = getP80ColorByCode('417');
    return {
      rdwKleur: 'BLAUW',
      rdwLabel: RDW_KLEUREN.BLAUW.label,
      p80Kleur: p80,
      displayName: p80?.naam || 'Laser Blue Pearl (417)',
      hex: p80?.hex || '#1D4ED8'
    };
  }

  if (context.includes('OLIVE') || context.includes('421')) {
    const p80 = getP80ColorByCode('421');
    return {
      rdwKleur: 'GROEN',
      rdwLabel: RDW_KLEUREN.GROEN.label,
      p80Kleur: p80,
      displayName: p80?.naam || 'Dark Olive Pearl (421)',
      hex: p80?.hex || '#14532D'
    };
  }

  // 2. Directe matching op RDW-kleur
  const validRdwKey = Object.keys(RDW_KLEUREN).find(
    (k) => k === upperRdw
  ) as RdwColor | undefined;

  const rdwKey: RdwColor = validRdwKey || 'DIVERSEN';
  const rdwDef = RDW_KLEUREN[rdwKey];
  const matchingP80Colors = getP80ColorsForRdw(rdwKey);
  const primaryP80 = matchingP80Colors[0];

  return {
    rdwKleur: rdwKey,
    rdwLabel: rdwDef.label,
    p80Kleur: primaryP80,
    displayName: primaryP80 ? `${primaryP80.naam}` : rdwDef.label,
    hex: primaryP80?.hex || rdwDef.representativeHex
  };
}
