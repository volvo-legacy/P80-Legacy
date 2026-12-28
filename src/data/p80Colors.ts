import type { RdwColor, P80ColorInfo, VolvoModel } from '../types/volvo.ts';

/**
 * Officiële Volvo fabriekskleuren geleverd op het P80-platform (850, S70, V70, C70)
 * van bouwjaar 1991 t/m 2005, inclusief exacte model- en bouwjaarbeschikbaarheid
 * en koppeling aan de officiële RDW-kleurregistratie.
 */
export const P80_COLORS: P80ColorInfo[] = [
  // GEEL
  {
    code: '607',
    naam: 'Cream Yellow',
    hex: '#E8D26C',
    rdwKleur: 'GEEL',
    beschrijving: 'De legendarische introductiekleur van uitsluitend de Volvo 850 T-5R (MY1995, T-Gul).',
    populairOp: '850 T-5R',
    modellen: ['850'],
    jaren: [1994, 1996],
  },
  {
    code: '451',
    naam: 'Maya Yellow Pearl',
    hex: '#EAB308',
    rdwKleur: 'GEEL',
    beschrijving: 'Goudgele parelmoerlak die vanaf modeljaar 2001 Saffron Pearl opvolgde op de C70.',
    populairOp: 'C70 (2001–2004)',
    modellen: ['C70'],
    jaren: [2001, 2004],
  },

  // SAFFRAAN / KOPER / GOUD
  {
    code: '423',
    naam: 'Autumn Gold Pearl',
    hex: '#B45309',
    rdwKleur: 'BRUIN',
    beschrijving: 'Warme koper-goud parelmoerlak, geleverd op de latere Volvo 850 (1995–1997).',
    populairOp: '850 (1995–1997)',
    modellen: ['850'],
    jaren: [1995, 1997],
  },
  {
    code: '435',
    naam: 'Saffron Pearl',
    hex: '#C76E2A',
    rdwKleur: 'SAFFRAAN',
    beschrijving: 'Parelmoer saffraan-oranje, introductiekleur van de C70 (1997–2000) en MY1998 V70 R / S70 R.',
    populairOp: 'C70, V70 R, S70 R',
    modellen: ['S70', 'V70', 'C70'],
    jaren: [1997, 2000],
  },

  // ROOD
  {
    code: '601',
    naam: 'Classic Red',
    hex: '#B91C1C',
    rdwKleur: 'ROOD',
    beschrijving: 'Klassiek effen signaalrood op de 850, S70, V70 en vroege C70.',
    populairOp: '850, S70, V70, C70',
    modellen: ['850', 'S70', 'V70', 'C70'],
    jaren: [1991, 2000],
  },
  {
    code: '609',
    naam: 'Bright Red',
    hex: '#DC2626',
    rdwKleur: 'ROOD',
    beschrijving: 'Helder effen sportrood, de officiële rode introductiekleur van de Volvo 850 R (1996–1997).',
    populairOp: '850 R',
    modellen: ['850'],
    jaren: [1995, 1997],
  },
  {
    code: '612',
    naam: 'Passion Red',
    hex: '#DC2626',
    rdwKleur: 'ROOD',
    beschrijving: 'Krachtige effen rode lak op de latere bouwjaren van de Volvo C70.',
    populairOp: 'C70 (2001–2005)',
    modellen: ['C70'],
    jaren: [2001, 2005],
  },
  {
    code: '414',
    naam: 'Ruby Red Pearl',
    hex: '#7F1D1D',
    rdwKleur: 'ROOD',
    beschrijving: 'Diep robijnrood parelmoer op de vroege Volvo 850.',
    populairOp: '850 (1992–1995)',
    modellen: ['850'],
    jaren: [1992, 1995],
  },
  {
    code: '418',
    naam: 'Regent Red Pearl',
    hex: '#881337',
    rdwKleur: 'ROOD',
    beschrijving: 'Chique bordeauxrode parelmoerlak voor de 850 en vroege S70, V70 (incl. R) en C70.',
    populairOp: '850, S70, V70, C70',
    modellen: ['850', 'S70', 'V70', 'C70'],
    jaren: [1992, 1999],
  },
  {
    code: '428',
    naam: 'Coral Red Metallic',
    hex: '#BE123C',
    rdwKleur: 'ROOD',
    beschrijving: 'Helder koraalrood metallic op de late 850 en S70, V70 (incl. MY98 R) en C70.',
    populairOp: '850, S70, V70 R, C70',
    modellen: ['850', 'S70', 'V70', 'C70'],
    jaren: [1996, 2000],
  },
  {
    code: '445',
    naam: 'Venetian Red Pearl',
    hex: '#991B1B',
    rdwKleur: 'ROOD',
    beschrijving: 'Diepe warme parelmoerrode tint vanaf modeljaar 1999 op S70, V70 (incl. R) en C70.',
    populairOp: 'S70, V70 R, C70',
    modellen: ['S70', 'V70', 'C70'],
    jaren: [1999, 2004],
  },
  {
    code: '454',
    naam: 'Ruby Red Pearl',
    hex: '#881337',
    rdwKleur: 'ROOD',
    beschrijving: 'Dieprode parelmoerlak op de laatste bouwjaren van de C70 Cabriolet.',
    populairOp: 'C70 (2002–2005)',
    modellen: ['C70'],
    jaren: [2002, 2005],
  },

  // BLAUW
  {
    code: '406',
    naam: 'Dark Blue',
    hex: '#172554',
    rdwKleur: 'BLAUW',
    beschrijving: 'Klassiek effen donkerblauw op de eerste bouwjaren van de Volvo 850.',
    populairOp: '850 (1991–1994)',
    modellen: ['850'],
    jaren: [1991, 1994],
  },
  {
    code: '604',
    naam: 'Midnight Blue',
    hex: '#172554',
    rdwKleur: 'BLAUW',
    beschrijving: 'Diep effen nachtblauw op de Volvo 850, S70 en V70.',
    populairOp: '850, S70, V70',
    modellen: ['850', 'S70', 'V70'],
    jaren: [1994, 2000],
  },
  {
    code: '415',
    naam: 'Fjord Blue Metallic',
    hex: '#2563EB',
    rdwKleur: 'BLAUW',
    beschrijving: 'Fris Scandinavisch fjordblauw metallic op de vroege 850.',
    populairOp: '850 (1992–1995)',
    modellen: ['850'],
    jaren: [1992, 1995],
  },
  {
    code: '417',
    naam: 'Nautic Blue Pearl',
    hex: '#1E3A8A',
    rdwKleur: 'BLAUW',
    beschrijving: 'Donkerblauwe parelmoerlak, een van de meest gekozen kleuren op de 850, S70, V70 (incl. R) en C70.',
    populairOp: '850, S70, V70, C70',
    modellen: ['850', 'S70', 'V70', 'C70'],
    jaren: [1994, 2005],
  },
  {
    code: '431',
    naam: 'Aqua Blue Metallic',
    hex: '#38BDF8',
    rdwKleur: 'BLAUW',
    beschrijving: 'Lichtblauw metallic met subtiele aquatint voor de late 850 en vroege S70, V70 en C70.',
    populairOp: '850, S70, V70, C70',
    modellen: ['850', 'S70', 'V70', 'C70'],
    jaren: [1995, 1999],
  },
  {
    code: '441',
    naam: 'Laser Blue Metallic',
    hex: '#1D4ED8',
    rdwKleur: 'BLAUW',
    beschrijving: 'De iconische felblauwe signatuurkleur van uitsluitend de Volvo V70 R AWD (1999–2000).',
    populairOp: 'V70 R AWD (MY99–00)',
    modellen: ['V70'],
    jaren: [1999, 2000],
  },
  {
    code: '444',
    naam: 'Polarctic Blue Pearl',
    hex: '#38BDF8',
    rdwKleur: 'BLAUW',
    beschrijving: 'Helder ijsblauw parelmoer op de laatste modeljaren van de S70 en V70.',
    populairOp: 'S70, V70 (1999–2000)',
    modellen: ['S70', 'V70'],
    jaren: [1999, 2000],
  },
  {
    code: '450',
    naam: 'Cosmos Blue Metallic',
    hex: '#1E40AF',
    rdwKleur: 'BLAUW',
    beschrijving: 'Diep kosmosblauw metallic voor de C70 en laatste V70 Classic.',
    populairOp: 'C70, V70 (2000–2004)',
    modellen: ['V70', 'C70'],
    jaren: [1999, 2004],
  },

  // GROEN
  {
    code: '606',
    naam: 'Classic Green',
    hex: '#166534',
    rdwKleur: 'GROEN',
    beschrijving: 'Effen klassiek donkergroen op de Volvo 850.',
    populairOp: '850',
    modellen: ['850'],
    jaren: [1991, 1997],
  },
  {
    code: '412',
    naam: 'Tropic Green Metallic',
    hex: '#047857',
    rdwKleur: 'GROEN',
    beschrijving: 'Diep kopergroen metallic, geleverd op zowel de 850 als de S70 en V70.',
    populairOp: '850, S70, V70',
    modellen: ['850', 'S70', 'V70'],
    jaren: [1991, 2000],
  },
  {
    code: '416',
    naam: 'Onyx Green Metallic',
    hex: '#0D9488',
    rdwKleur: 'GROEN',
    beschrijving: 'Groenblauwe metallic lak op de Volvo 850.',
    populairOp: '850 (1993–1996)',
    modellen: ['850'],
    jaren: [1993, 1996],
  },
  {
    code: '421',
    naam: 'Dark Olive Pearl',
    hex: '#14532D',
    rdwKleur: 'GROEN',
    beschrijving: 'Donker olijfgroen parelmoer; iconisch op de 850 T-5R, 850 R, S70, V70 R en C70.',
    populairOp: '850 T-5R, 850 R, V70 R, C70',
    modellen: ['850', 'S70', 'V70', 'C70'],
    jaren: [1994, 2002],
  },
  {
    code: '422',
    naam: 'Turquoise Pearl',
    hex: '#0F766E',
    rdwKleur: 'GROEN',
    beschrijving: 'Karakteristiek turkoois-groen parelmoer op de 850 (incl. 850 R) en vroege S70/V70/C70.',
    populairOp: '850 R, S70, V70, C70',
    modellen: ['850', 'S70', 'V70', 'C70'],
    jaren: [1994, 1998],
  },
  {
    code: '447',
    naam: 'Scarab Green Pearl',
    hex: '#065F46',
    rdwKleur: 'GROEN',
    beschrijving: 'Diep kevergroen parelmoer op de latere V70 en C70.',
    populairOp: 'V70, C70 (1999–2004)',
    modellen: ['V70', 'C70'],
    jaren: [1999, 2004],
  },
  {
    code: '449',
    naam: 'Mistral Green Metallic',
    hex: '#10B981',
    rdwKleur: 'GROEN',
    beschrijving: 'Zacht zilvergrijs-groen metallic op de S70, V70 en C70 vanaf modeljaar 1999.',
    populairOp: 'S70, V70, C70',
    modellen: ['S70', 'V70', 'C70'],
    jaren: [1999, 2004],
  },

  // ZWART
  {
    code: '019',
    naam: 'Black Stone',
    hex: '#111111',
    rdwKleur: 'ZWART',
    beschrijving: 'Diep effen zwart; standaard zwart op alle bouwjaren van de 850, S70, V70 en C70.',
    populairOp: '850 T-5R, 850 R, S70, V70 R, C70',
    modellen: ['850', 'S70', 'V70', 'C70'],
    jaren: [1991, 2005],
  },
  {
    code: '452',
    naam: 'Black Sapphire Metallic',
    hex: '#1A1A1A',
    rdwKleur: 'ZWART',
    beschrijving: 'Metallic zwart, geïntroduceerd vanaf modeljaar 2000 op de laatste V70 Classic en C70.',
    populairOp: 'V70 Classic (2000), C70 (2000–2005)',
    modellen: ['V70', 'C70'],
    jaren: [2000, 2005],
  },

  // GRIJS / ZILVER
  {
    code: '130',
    naam: 'Silver Metallic',
    hex: '#CBD5E1',
    rdwKleur: 'GRIJS',
    beschrijving: 'Klassiek helder zilvergrijs metallic op de eerste generatie Volvo 850 (1991–1993).',
    populairOp: '850 (1991–1993)',
    modellen: ['850'],
    jaren: [1991, 1993],
  },
  {
    code: '214',
    naam: 'Dark Grey Metallic',
    hex: '#475569',
    rdwKleur: 'GRIJS',
    beschrijving: 'Donkergrijs metallic op de pre-facelift Volvo 850 (1991–1993).',
    populairOp: '850 (1991–1993)',
    modellen: ['850'],
    jaren: [1991, 1993],
  },
  {
    code: '426',
    naam: 'Mystic Silver Metallic',
    hex: '#94A3B8',
    rdwKleur: 'GRIJS',
    beschrijving: 'Tijdloos zilvergrijs metallic vanaf modeljaar 1994 op 850, S70, V70 en C70.',
    populairOp: '850, S70, V70 R, C70',
    modellen: ['850', 'S70', 'V70', 'C70'],
    jaren: [1994, 2005],
  },
  {
    code: '427',
    naam: 'Graphite Grey Metallic',
    hex: '#334155',
    rdwKleur: 'GRIJS',
    beschrijving: 'Donker antracietgrijs metallic, befaamd op de 850 R en 70-serie.',
    populairOp: '850 R, S70, V70, C70',
    modellen: ['850', 'S70', 'V70', 'C70'],
    jaren: [1994, 2000],
  },
  {
    code: '455',
    naam: 'Titanium Grey Pearl',
    hex: '#475569',
    rdwKleur: 'GRIJS',
    beschrijving: 'Donkergrijs parelmoer op de latere C70 (o.a. C70 Collection, 2001–2005).',
    populairOp: 'C70 (2001–2005)',
    modellen: ['C70'],
    jaren: [2001, 2005],
  },

  // WIT
  {
    code: '189',
    naam: 'Polar White',
    hex: '#F8FAFC',
    rdwKleur: 'WIT',
    beschrijving: 'Helder effen wit op de 850 (BTCC / 850 R), S70, V70 en C70.',
    populairOp: '850, S70, V70, C70',
    modellen: ['850', 'S70', 'V70', 'C70'],
    jaren: [1991, 2005],
  },
  {
    code: '614',
    naam: 'Ice White',
    hex: '#F1F5F9',
    rdwKleur: 'WIT',
    beschrijving: 'Koel helderwit dat vanaf modeljaar 2001 op de latere C70 werd geleverd.',
    populairOp: 'C70 (2001–2005)',
    modellen: ['C70'],
    jaren: [2001, 2005],
  },

  // PAARS / AUBERGINE
  {
    code: '420',
    naam: 'Amethyst Pearl',
    hex: '#581C87',
    rdwKleur: 'PAARS',
    beschrijving: 'Diep aubergine-paars parelmoer, geleverd op de facelift Volvo 850 (1994–1997).',
    populairOp: '850 (1994–1997)',
    modellen: ['850'],
    jaren: [1994, 1997],
  },
  {
    code: '433',
    naam: 'Blackberry Pearl',
    hex: '#4C1D95',
    rdwKleur: 'PAARS',
    beschrijving: 'Zeldzaam donker bramenpaars metallic op de laatste 850 en vroege S70/V70.',
    populairOp: '850, S70, V70 (1996–1998)',
    modellen: ['850', 'S70', 'V70'],
    jaren: [1996, 1998],
  },
  {
    code: '436',
    naam: 'Cassis Pearl',
    hex: '#581C87',
    rdwKleur: 'PAARS',
    beschrijving: 'Dieppaars cassis parelmoer op de C70, S70 en V70 (incl. V70 R MY1999).',
    populairOp: 'C70, S70, V70 (1997–2000)',
    modellen: ['S70', 'V70', 'C70'],
    jaren: [1997, 2000],
  },

  // BEIGE / CHAMPAGNE / BRUIN / GOUD
  {
    code: '411',
    naam: 'Light Taupe Metallic',
    hex: '#C4A47C',
    rdwKleur: 'BEIGE',
    beschrijving: 'Lichte goud-beige metallic lak op de vroege Volvo 850 (1991–1994).',
    populairOp: '850 (1991–1994)',
    modellen: ['850'],
    jaren: [1991, 1994],
  },
  {
    code: '419',
    naam: 'Silver Sand Metallic',
    hex: '#C8BEB0',
    rdwKleur: 'BEIGE',
    beschrijving: 'Zilverzand-beige metallic lak op de Volvo 850 (1994–1997).',
    populairOp: '850 (1994–1997)',
    modellen: ['850'],
    jaren: [1994, 1997],
  },
  {
    code: '425',
    naam: 'Champagne Metallic',
    hex: '#D4B996',
    rdwKleur: 'BEIGE',
    beschrijving: 'Klassieke lichte champagne-beige metallic lak op de late 850 en vroege C70.',
    populairOp: '850 (1995–1997), C70 (1997–2000)',
    modellen: ['850', 'C70'],
    jaren: [1995, 2000],
  },
  {
    code: '437',
    naam: 'Sandstone Pearl',
    hex: '#CBB089',
    rdwKleur: 'BEIGE',
    beschrijving: 'Warme zandsteen-champagne parelmoerlak op de S70, V70 (incl. V70 XC) en C70.',
    populairOp: 'C70, S70, V70, V70 XC',
    modellen: ['S70', 'V70', 'C70'],
    jaren: [1997, 2001],
  },
  {
    code: '443',
    naam: 'Moondust Metallic',
    hex: '#D6C7B2',
    rdwKleur: 'BEIGE',
    beschrijving: 'Lichte champagne-zilveren parelmoerlak vanaf modeljaar 1999 op S70, V70 en C70.',
    populairOp: 'S70, V70, C70 (1999–2004)',
    modellen: ['S70', 'V70', 'C70'],
    jaren: [1999, 2004],
  },
  {
    code: '446',
    naam: 'Ash Gold Pearl',
    hex: '#CA8A04',
    rdwKleur: 'BRUIN',
    beschrijving: 'Asgoud parelmoer op de laatste V70 / V70 XC (2000) en latere C70 (2000–2005).',
    populairOp: 'V70 XC (2000), C70 (2000–2005)',
    modellen: ['V70', 'C70'],
    jaren: [2000, 2005],
  },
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
    p80Codes: ['406', '604', '415', '417', '431', '441', '444', '450'],
  },
  ROOD: {
    rdwKleur: 'ROOD',
    label: 'Rood',
    badgeBg: 'bg-rose-950/80 border-rose-800',
    badgeText: 'text-rose-300',
    dotColor: '#DC2626',
    representativeHex: '#DC2626',
    p80Codes: ['601', '609', '612', '414', '418', '428', '445', '454'],
  },
  ZWART: {
    rdwKleur: 'ZWART',
    label: 'Zwart',
    badgeBg: 'bg-neutral-900 border-neutral-700',
    badgeText: 'text-neutral-200',
    dotColor: '#171717',
    representativeHex: '#111111',
    p80Codes: ['019', '452'],
  },
  GRIJS: {
    rdwKleur: 'GRIJS',
    label: 'Grijs',
    badgeBg: 'bg-slate-900 border-slate-700',
    badgeText: 'text-slate-300',
    dotColor: '#94A3B8',
    representativeHex: '#94A3B8',
    p80Codes: ['130', '214', '426', '427', '455', '419'],
  },
  GROEN: {
    rdwKleur: 'GROEN',
    label: 'Groen',
    badgeBg: 'bg-emerald-950/80 border-emerald-800',
    badgeText: 'text-emerald-300',
    dotColor: '#14532D',
    representativeHex: '#14532D',
    p80Codes: ['606', '412', '416', '421', '422', '447', '449'],
  },
  WIT: {
    rdwKleur: 'WIT',
    label: 'Wit',
    badgeBg: 'bg-neutral-800 border-neutral-600',
    badgeText: 'text-white',
    dotColor: '#F8FAFC',
    representativeHex: '#F8FAFC',
    p80Codes: ['189', '614'],
  },
  GEEL: {
    rdwKleur: 'GEEL',
    label: 'Geel',
    badgeBg: 'bg-yellow-950/80 border-yellow-800',
    badgeText: 'text-yellow-300',
    dotColor: '#E8D26C',
    representativeHex: '#E8D26C',
    p80Codes: ['607', '451'],
  },
  SAFFRAAN: {
    rdwKleur: 'SAFFRAAN',
    label: 'Saffraan',
    badgeBg: 'bg-amber-950/80 border-amber-800',
    badgeText: 'text-amber-300',
    dotColor: '#C76E2A',
    representativeHex: '#C76E2A',
    p80Codes: ['435'],
  },
  ORANJE: {
    rdwKleur: 'ORANJE',
    label: 'Oranje',
    badgeBg: 'bg-orange-950/60 border-orange-900',
    badgeText: 'text-orange-300',
    dotColor: '#EA580C',
    representativeHex: '#EA580C',
    p80Codes: ['423'],
  },
  BRUIN: {
    rdwKleur: 'BRUIN',
    label: 'Bruin',
    badgeBg: 'bg-amber-950/60 border-amber-900',
    badgeText: 'text-amber-200',
    dotColor: '#B45309',
    representativeHex: '#CA8A04',
    p80Codes: ['411', '423', '437', '446'],
  },
  PAARS: {
    rdwKleur: 'PAARS',
    label: 'Paars',
    badgeBg: 'bg-purple-950/80 border-purple-800',
    badgeText: 'text-purple-300',
    dotColor: '#581C87',
    representativeHex: '#581C87',
    p80Codes: ['420', '433', '436'],
  },
  BEIGE: {
    rdwKleur: 'BEIGE',
    label: 'Beige',
    badgeBg: 'bg-amber-950/40 border-amber-900/40',
    badgeText: 'text-amber-200',
    dotColor: '#D4B996',
    representativeHex: '#D4B996',
    p80Codes: ['411', '419', '425', '437', '443', '446'],
  },
  DIVERSEN: {
    rdwKleur: 'DIVERSEN',
    label: 'Niet geregistreerd',
    badgeBg: 'bg-neutral-900 border-neutral-700',
    badgeText: 'text-neutral-400',
    dotColor: '#6B7280',
    representativeHex: '#6B7280',
    p80Codes: [],
  },
};

/**
 * Vindt alle Volvo P80 fabriekskleuren die horen bij een specifieke RDW-kleur
 */
export function getP80ColorsForRdw(rdwKleur: string): P80ColorInfo[] {
  const normalized = (rdwKleur || '').toUpperCase().trim() as RdwColor;
  const allowedCodes = RDW_KLEUREN[normalized]?.p80Codes || [];
  return P80_COLORS.filter(
    (c) => c.rdwKleur === normalized || allowedCodes.includes(c.code)
  );
}

/**
 * Vindt de beschikbare fabriekskleuren gefilterd op RDW-kleur, model én bouwjaar
 * (+/- 1 jaar tolerantie voor vroege modeljaar-leveringen of overjarige registraties).
 */
export function getP80ColorsForVehicle(
  rdwKleur: string,
  model?: VolvoModel | string,
  bouwjaar?: number,
  specialEdition?: string
): P80ColorInfo[] {
  const byRdw = getP80ColorsForRdw(rdwKleur);
  const normModel = (model || '').toUpperCase().trim() as VolvoModel;
  const isT5R = specialEdition === 'T-5R' || /(?:^|[\s0-9\-])T[\s\-]*5[\s\-]*R\b/i.test(specialEdition || '');

  // 850 T-5R (MY1995) werd wereldwijd uitsluitend in 607 (Cream Yellow), 019 (Black Stone) en 421 (Dark Olive) geleverd
  if (isT5R && normModel === '850') {
    const t5rAllowedCodes = new Set(['607', '019', '421']);
    const t5rColors = byRdw.filter((c) => t5rAllowedCodes.has(c.code));
    if (t5rColors.length > 0) return t5rColors;
  }

  const byModel = normModel
    ? byRdw.filter((c) => c.modellen.includes(normModel))
    : byRdw;

  if (!bouwjaar || bouwjaar < 1990) {
    return byModel;
  }

  const byYear = byModel.filter(
    (c) => bouwjaar >= c.jaren[0] - 1 && bouwjaar <= c.jaren[1] + 1
  );

  return byYear.length > 0 ? byYear : byModel;
}

/**
 * Zoekt een P80 fabriekskleur op basis van code (bv. "607", "441", "435")
 */
export function getP80ColorByCode(code: string): P80ColorInfo | undefined {
  const clean = code.trim();
  return P80_COLORS.find((c) => c.code === clean);
}

/**
 * Formatteert een P80 fabriekskleur strak zonder haakjes (bv. "Saffron Pearl · 435")
 */
export function formatP80ColorDisplay(color: P80ColorInfo): string {
  return `${color.naam} · ${color.code}`;
}

/**
 * Schoont eventuele oude kleurnamen met dubbele haakjes op (zoals "Saffron Pearl (Saffraan) (435)")
 * naar de strakke weergave zonder haakjes ("Saffron Pearl · 435").
 */
export function normalizeColorDisplayLabel(
  rawLabel?: string | null,
  p80Code?: string | null
): string {
  if (p80Code) {
    const chosen = getP80ColorByCode(p80Code);
    if (chosen) {
      return formatP80ColorDisplay(chosen);
    }
  }

  const trimmed = (rawLabel || '').trim();
  if (!trimmed) return '';

  // Als er een enkele 3-cijferige kleurcode in staat die exact overeenkomt met P80_COLORS (en geen / meervoudige optie is)
  if (!trimmed.includes('/')) {
    const codeMatch = trimmed.match(/\b(\d{3})\b/);
    if (codeMatch) {
      const chosen = getP80ColorByCode(codeMatch[1]);
      if (chosen) {
        return formatP80ColorDisplay(chosen);
      }
    }
  }

  // Vervang resterende haakjes door een rustig puntje " · "
  return trimmed
    .replace(/\s*\(([^)]+)\)/g, ' · $1')
    .replace(/(?:\s*·\s*)+/g, ' · ')
    .trim();
}

const GENERIC_RDW_COLOR_LABELS = new Set(
  Object.values(RDW_KLEUREN).map((d) => d.label.toLowerCase())
);

/**
 * Herkent en formatteert een door de eigenaar handmatig ingevulde overspuit-/wrap-/custom-kleur
 * (zoals "Ember black" -> "Ember Black · custom"), terwijl echte P80 OEM-opties
 * ("Nautic Blue / Cosmos Blue · 417 / 450") en RDW-basiskleuren ongemoeid blijven.
 */
export function formatVerifiedColorDisplay(
  rawLabel?: string | null,
  p80Code?: string | null,
  isVerifiedByOwner?: boolean
): string {
  const base = normalizeColorDisplayLabel(rawLabel, p80Code);
  if (!base || p80Code || !isVerifiedByOwner) {
    return base;
  }

  // Bevat al een bekende P80 OEM-lakcode (bv. "417 / 450" of "019")? Dan is het een OEM-label
  const hasKnownP80Code = P80_COLORS.some((c) => new RegExp(`\\b${c.code}\\b`).test(base));
  if (hasKnownP80Code) {
    return base;
  }

  const lower = base.toLowerCase();
  if (
    lower === 'onbekend' ||
    lower === 'rdw' ||
    lower.includes('tweekleurig') ||
    lower.includes('bedrijfskleur') ||
    GENERIC_RDW_COLOR_LABELS.has(lower)
  ) {
    return base;
  }

  // Strip eventueel eerder toegevoegd " · custom" om nette hoofdletters toe te passen zonder verdubbeling
  const stripped = base.replace(/\s*·\s*custom$/i, '').trim();
  const capitalized = stripped.replace(/\b([a-z])/g, (m) => m.toUpperCase());

  if (/\b(custom|overgespoten|wrap)\b/i.test(capitalized)) {
    return capitalized;
  }
  return `${capitalized} · custom`;
}

/**
 * Bepaalt de RDW-kleur en gekoppelde P80 fabriekskleur(en) op basis van RDW-kleur,
 * voertuigcontext (handelsbenaming/uitvoering/variant), model en bouwjaar.
 */
export function resolveVehicleColor(
  rawRdwKleur?: string,
  extraContext?: string,
  modelHint?: string,
  bouwjaar?: number,
  rawTweedeKleur?: string
): {
  rdwKleur: RdwColor;
  rdwLabel: string;
  p80Kleur?: P80ColorInfo;
  displayName: string;
  hex: string;
} {
  const upperRdw = (rawRdwKleur || '').toUpperCase().trim();
  const upperKl2 = (rawTweedeKleur || '').toUpperCase().trim();
  const hasSecondColor = Boolean(
    upperKl2 &&
      upperKl2 !== 'NIET GEREGISTREERD' &&
      upperKl2 !== 'N.V.T.' &&
      upperKl2 !== upperRdw
  );
  const context = (extraContext || '').toUpperCase();
  const model = (modelHint || '').toUpperCase();

  const isC70 = model === 'C70' || (context.includes('C70') && !context.includes('XC70'));
  const is850 = model === '850' || (!model && context.includes('850'));
  const isV70 = model === 'V70' || (!model && context.includes('V70'));
  const isS70 = model === 'S70' || (!model && context.includes('S70'));

  const yr =
    bouwjaar && bouwjaar >= 1990
      ? bouwjaar
      : is850
      ? 1995
      : isC70
      ? 1999
      : 1998;

  const isT5R = /(?:^|[\s0-9\-])T[\s\-]*5[\s\-]*R\b/i.test(context);
  const isXC = context.includes('XC') || context.includes('CROSS COUNTRY');
  const isR =
    !isT5R &&
    (context.includes('850 R') ||
      context.includes('850R') ||
      context.includes('V70 R') ||
      context.includes('V70R') ||
      context.includes('S70 R') ||
      context.includes('S70R') ||
      /\b2\.[034]\s+R\b/.test(context) ||
      /\bR\s+AWD\b/.test(context));

  // Op 1997–1998 S70/V70 (Motronic 4.4) deelt de R Automaat motorcode 53 (2.3 Turbo 240 pk) met de T5;
  // bij ME7 (MY1999–2000, uitvoering 5e teken C/F/K) was 435 Saffron al niet meer leverbaar op S70/V70.
  const isMe7 = /\bME7\b/.test(context);
  const is23TurboS70V70 =
    (isV70 || isS70) &&
    (isR ||
      isT5R ||
      /\b2\.3\b/.test(context) ||
      /\bT5\b/.test(context) ||
      /\bT-5\b/.test(context));

  const single = (code: string, displayOverride?: string, rdwOverride?: RdwColor) => {
    const p80 = getP80ColorByCode(code);
    const rk =
      rdwOverride ||
      p80?.rdwKleur ||
      (upperRdw in RDW_KLEUREN ? (upperRdw as RdwColor) : 'DIVERSEN');
    return {
      rdwKleur: rk,
      rdwLabel: RDW_KLEUREN[rk].label,
      p80Kleur: p80,
      displayName: p80
        ? formatP80ColorDisplay(p80)
        : normalizeColorDisplayLabel(displayOverride || code),
      hex: p80?.hex || RDW_KLEUREN[rk].representativeHex,
    };
  };

  const rawResult = ((): {
    rdwKleur: RdwColor;
    rdwLabel: string;
    p80Kleur?: P80ColorInfo;
    displayName: string;
    hex: string;
  } => {
  // 0. Expliciet genoemde lakcode of laknaam in context
  if (context.includes('607') || context.includes('GUL')) {
    return single('607', 'Cream Yellow (607)', 'GEEL');
  }
  if (
    context.includes('SAFFRON') ||
    context.includes('SAFFRAAN') ||
    context.includes('435') ||
    upperRdw === 'SAFFRAAN'
  ) {
    return single('435', 'Saffron Pearl (435)', 'SAFFRAAN');
  }
  if (context.includes('LASER') || context.includes('441')) {
    return single('441', 'Laser Blue Metallic (441)', 'BLAUW');
  }
  if (context.includes('NAUTIC') || context.includes('417')) {
    return single('417', 'Nautic Blue Pearl (417)', 'BLAUW');
  }
  if (context.includes('OLIVE') || context.includes('421')) {
    return single('421', 'Dark Olive Pearl (421)', 'GROEN');
  }
  if (context.includes('CASSIS') || context.includes('436')) {
    return single('436', 'Cassis Pearl (436)', 'PAARS');
  }
  if (context.includes('AUTUMN')) {
    return single('423', 'Autumn Gold Pearl (423)', 'BRUIN');
  }

  // 1. Saffron Pearl (435) vs. Maya Yellow (451) op C70, V70 R en S70 R per bouwjaar
  if (isC70 && !hasSecondColor) {
    if (yr <= 2000 && (upperRdw === 'GEEL' || upperRdw === 'ORANJE' || upperRdw === 'BRUIN')) {
      return single('435', 'Saffron Pearl (435)', 'SAFFRAAN');
    }
    if (yr >= 2001) {
      if (upperRdw === 'GEEL') {
        return single('451', 'Maya Yellow Pearl (451)', 'GEEL');
      }
      if (upperRdw === 'ORANJE') {
        return yr === 2001
          ? single('435', 'Saffron Pearl (435)', 'SAFFRAAN')
          : {
              rdwKleur: 'ORANJE',
              rdwLabel: 'Oranje',
              p80Kleur: undefined,
              displayName: 'Oranje · afwijkend / bedrijfskleur',
              hex: '#EA580C',
            };
      }
      if (upperRdw === 'BRUIN') {
        return single('446', 'Ash Gold Pearl (446)', 'BRUIN');
      }
    }
  }

  if ((isV70 || isS70) && yr <= 1999 && !hasSecondColor) {
    if (isR && (upperRdw === 'ORANJE' || upperRdw === 'GEEL' || upperRdw === 'BRUIN')) {
      return single('435', 'Saffron Pearl (435)', 'SAFFRAAN');
    }
    if (
      is23TurboS70V70 &&
      !isMe7 &&
      (upperRdw === 'GEEL' ||
        upperRdw === 'ORANJE' ||
        (upperRdw === 'BRUIN' && yr <= 1998))
    ) {
      return single('435', 'Saffron Pearl (435)', 'SAFFRAAN');
    }
  }

  // 2. Unieke & exclusieve combinaties op speciale versies (T-5R, 850 R, V70/S70 R, V70 XC)
  if (isT5R && is850) {
    if (upperRdw === 'GEEL') return single('607', 'Cream Yellow (607)', 'GEEL');
    if (upperRdw === 'ZWART') return single('019', 'Black Stone (019)', 'ZWART');
    if (upperRdw === 'GROEN') return single('421', 'Dark Olive Pearl (421)', 'GROEN');
  }

  if (is850 && isR) {
    if (upperRdw === 'ROOD') return single('609', 'Bright Red (609)', 'ROOD');
    if (upperRdw === 'ZWART') return single('019', 'Black Stone (019)', 'ZWART');
    if (upperRdw === 'GROEN') {
      return {
        rdwKleur: 'GROEN',
        rdwLabel: 'Groen',
        p80Kleur: undefined,
        displayName: 'Dark Olive / Turquoise Pearl (421 / 422)',
        hex: '#14532D',
      };
    }
    if (upperRdw === 'GRIJS') return single('427', 'Graphite Grey Metallic (427)', 'GRIJS');
    if (upperRdw === 'WIT') return single('189', 'Polar White (189)', 'WIT');
  }

  if ((isV70 || isS70) && isR) {
    if (upperRdw === 'BLAUW') {
      // S70 R (sedan) is af fabriek nooit in Laser Blue geleverd; alleen V70 R AWD (1999–2000) kon Laser Blue zijn.
      if (isS70 || yr <= 1998) {
        return single('417', 'Nautic Blue Pearl · 417', 'BLAUW');
      }
      return {
        rdwKleur: 'BLAUW',
        rdwLabel: 'Blauw',
        p80Kleur: undefined,
        displayName: 'Laser Blue / Nautic Blue · 441 / 417',
        hex: '#1D4ED8',
      };
    }
    if (upperRdw === 'ROOD') {
      return yr <= 1998
        ? {
            rdwKleur: 'ROOD',
            rdwLabel: 'Rood',
            p80Kleur: undefined,
            displayName: 'Regent Red / Coral Red (418 / 428)',
            hex: '#881337',
          }
        : {
            rdwKleur: 'ROOD',
            rdwLabel: 'Rood',
            p80Kleur: undefined,
            displayName: 'Venetian Red / Classic Red (445 / 601)',
            hex: '#991B1B',
          };
    }
    if (upperRdw === 'GROEN') return single('421', 'Dark Olive Pearl (421)', 'GROEN');
    if (upperRdw === 'PAARS') return single('436', 'Cassis Pearl (436)', 'PAARS');
    if (upperRdw === 'ZWART') return single('019', 'Black Stone (019)', 'ZWART');
    if (upperRdw === 'GRIJS') return single('426', 'Mystic Silver Metallic (426)', 'GRIJS');
  }

  if (isXC) {
    if (upperRdw === 'BRUIN' || upperRdw === 'BEIGE') {
      return yr >= 2000
        ? single('446', 'Ash Gold Pearl (446)', upperRdw as RdwColor)
        : single('437', 'Sandstone Pearl (437)', upperRdw as RdwColor);
    }
    if (upperRdw === 'ZWART') return single('019', 'Black Stone (019)', 'ZWART');
    if (upperRdw === 'WIT') return single('189', 'Polar White (189)', 'WIT');
    if (upperRdw === 'GROEN') return single('421', 'Dark Olive Pearl (421)', 'GROEN');
    if (upperRdw === 'GRIJS') return single('426', 'Mystic Silver Metallic (426)', 'GRIJS');
  }

  // 3. Standaardmodellen per RDW-kleur, model en bouwjaar
  const validRdwKey = Object.keys(RDW_KLEUREN).find(
    (k) => k === upperRdw
  ) as RdwColor | undefined;
  const rdwKey: RdwColor = validRdwKey || 'DIVERSEN';
  const rdwDef = RDW_KLEUREN[rdwKey];

  switch (rdwKey) {
    case 'SAFFRAAN':
      return single('435', 'Saffron Pearl (435)', 'SAFFRAAN');

    case 'ORANJE':
      if (hasSecondColor) {
        return {
          rdwKleur: 'ORANJE',
          rdwLabel: rdwDef.label,
          p80Kleur: undefined,
          displayName: 'Oranje · tweekleurig / bedrijfskleur',
          hex: '#EA580C',
        };
      }
      if (is850 && yr >= 1995) {
        return single('423', 'Autumn Gold Pearl (423)', 'BRUIN');
      }
      return {
        rdwKleur: 'ORANJE',
        rdwLabel: rdwDef.label,
        p80Kleur: undefined,
        displayName: 'Oranje · afwijkend / bedrijfskleur',
        hex: '#EA580C',
      };

    case 'GEEL':
      if (
        is850 &&
        !hasSecondColor &&
        yr >= 1994 &&
        yr <= 1996 &&
        (/\b2\.[03]\b/.test(context) ||
          context.includes('TURBO') ||
          context.includes('T5') ||
          context.includes('T-5'))
      ) {
        return single('607', 'Cream Yellow (607)', 'GEEL');
      }
      return {
        rdwKleur: 'GEEL',
        rdwLabel: rdwDef.label,
        p80Kleur: undefined,
        displayName: 'Geel · niet-standaard / bedrijfskleur',
        hex: '#E8D26C',
      };

    case 'BRUIN':
      if (is850) {
        return yr <= 1994
          ? single('411', 'Light Taupe Metallic (411)', 'BRUIN')
          : single('423', 'Autumn Gold Pearl (423)', 'BRUIN');
      }
      if (isC70) {
        return single('446', 'Ash Gold Pearl (446)', 'BRUIN');
      }
      return yr >= 2000
        ? {
            rdwKleur: 'BRUIN',
            rdwLabel: rdwDef.label,
            p80Kleur: undefined,
            displayName: 'Sandstone / Ash Gold (437 / 446)',
            hex: '#B45309',
          }
        : single('437', 'Sandstone Pearl (437)', 'BRUIN');

    case 'BEIGE':
      if (is850) {
        return yr <= 1994
          ? single('411', 'Light Taupe Metallic (411)', 'BEIGE')
          : {
              rdwKleur: 'BEIGE',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Champagne / Silver Sand (425 / 419)',
              hex: '#D4B996',
            };
      }
      if (isC70) {
        return yr <= 2000
          ? {
              rdwKleur: 'BEIGE',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Sandstone / Champagne Metallic (437 / 425)',
              hex: '#D4B996',
            }
          : {
              rdwKleur: 'BEIGE',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Moondust / Ash Gold (443 / 446)',
              hex: '#D4B996',
            };
      }
      return yr <= 1998
        ? single('437', 'Sandstone Pearl (437)', 'BEIGE')
        : {
            rdwKleur: 'BEIGE',
            rdwLabel: rdwDef.label,
            p80Kleur: undefined,
            displayName: 'Sandstone / Moondust (437 / 443)',
            hex: '#D4B996',
          };

    case 'PAARS':
      if (is850) {
        return yr <= 1995
          ? single('420', 'Amethyst / Aubergine Pearl (420)', 'PAARS')
          : {
              rdwKleur: 'PAARS',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Amethyst / Blackberry Pearl (420 / 433)',
              hex: '#581C87',
            };
      }
      if (isC70) {
        return single('436', 'Cassis Pearl (436)', 'PAARS');
      }
      return yr <= 1998
        ? {
            rdwKleur: 'PAARS',
            rdwLabel: rdwDef.label,
            p80Kleur: undefined,
            displayName: 'Cassis / Blackberry Pearl (436 / 433)',
            hex: '#581C87',
          }
        : single('436', 'Cassis Pearl (436)', 'PAARS');

    case 'BLAUW':
      if (is850) {
        return yr <= 1993
          ? {
              rdwKleur: 'BLAUW',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Dark Blue / Fjord Blue (406 / 415)',
              hex: '#1E3A8A',
            }
          : {
              rdwKleur: 'BLAUW',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Nautic Blue / Midnight Blue (417 / 604)',
              hex: '#1E3A8A',
            };
      }
      if (isC70) {
        return yr <= 1999
          ? {
              rdwKleur: 'BLAUW',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Nautic Blue / Aqua Blue (417 / 431)',
              hex: '#1E3A8A',
            }
          : {
              rdwKleur: 'BLAUW',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Nautic Blue / Cosmos Blue (417 / 450)',
              hex: '#1E3A8A',
            };
      }
      return yr <= 1998
        ? {
            rdwKleur: 'BLAUW',
            rdwLabel: rdwDef.label,
            p80Kleur: undefined,
            displayName: 'Nautic Blue / Midnight Blue (417 / 604)',
            hex: '#1E3A8A',
          }
        : {
            rdwKleur: 'BLAUW',
            rdwLabel: rdwDef.label,
            p80Kleur: undefined,
            displayName: 'Nautic Blue / Polarctic Blue (417 / 444)',
            hex: '#1E3A8A',
          };

    case 'ROOD':
      if (is850) {
        return yr <= 1995
          ? {
              rdwKleur: 'ROOD',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Classic Red / Regent Red (601 / 418)',
              hex: '#B91C1C',
            }
          : {
              rdwKleur: 'ROOD',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Classic Red / Coral Red (601 / 428)',
              hex: '#B91C1C',
            };
      }
      if (isC70) {
        if (yr <= 1998) {
          return {
            rdwKleur: 'ROOD',
            rdwLabel: rdwDef.label,
            p80Kleur: undefined,
            displayName: 'Coral Red / Regent Red (428 / 418)',
            hex: '#991B1B',
          };
        }
        if (yr <= 2001) {
          return {
            rdwKleur: 'ROOD',
            rdwLabel: rdwDef.label,
            p80Kleur: undefined,
            displayName: 'Venetian Red / Classic Red (445 / 601)',
            hex: '#991B1B',
          };
        }
        return {
          rdwKleur: 'ROOD',
          rdwLabel: rdwDef.label,
          p80Kleur: undefined,
          displayName: 'Passion Red / Ruby Red (612 / 454)',
          hex: '#DC2626',
        };
      }
      return yr <= 1998
        ? {
            rdwKleur: 'ROOD',
            rdwLabel: rdwDef.label,
            p80Kleur: undefined,
            displayName: 'Classic Red / Regent Red (601 / 418)',
            hex: '#881337',
          }
        : {
            rdwKleur: 'ROOD',
            rdwLabel: rdwDef.label,
            p80Kleur: undefined,
            displayName: 'Venetian Red / Classic Red (445 / 601)',
            hex: '#991B1B',
          };

    case 'GROEN':
      if (is850) {
        return yr <= 1993
          ? {
              rdwKleur: 'GROEN',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Classic Green / Tropic Green (606 / 412)',
              hex: '#166534',
            }
          : {
              rdwKleur: 'GROEN',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Dark Olive / Tropic Green (421 / 412)',
              hex: '#14532D',
            };
      }
      if (isC70) {
        return yr <= 1998
          ? {
              rdwKleur: 'GROEN',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Dark Olive / Turquoise Pearl (421 / 422)',
              hex: '#14532D',
            }
          : {
              rdwKleur: 'GROEN',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Scarab Green / Mistral Green (447 / 449)',
              hex: '#065F46',
            };
      }
      return yr <= 1998
        ? {
            rdwKleur: 'GROEN',
            rdwLabel: rdwDef.label,
            p80Kleur: undefined,
            displayName: 'Dark Olive / Tropic Green (421 / 412)',
            hex: '#14532D',
          }
        : {
            rdwKleur: 'GROEN',
            rdwLabel: rdwDef.label,
            p80Kleur: undefined,
            displayName: 'Dark Olive / Scarab Green (421 / 447)',
            hex: '#14532D',
          };

    case 'ZWART':
      if (is850 || isS70 || yr <= 1999) {
        return single('019', 'Black Stone (019)', 'ZWART');
      }
      return {
        rdwKleur: 'ZWART',
        rdwLabel: rdwDef.label,
        p80Kleur: undefined,
        displayName: 'Black Stone / Black Sapphire (019 / 452)',
        hex: '#111111',
      };

    case 'GRIJS':
      if (is850) {
        return yr <= 1993
          ? {
              rdwKleur: 'GRIJS',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Silver / Dark Grey Metallic (130 / 214)',
              hex: '#94A3B8',
            }
          : {
              rdwKleur: 'GRIJS',
              rdwLabel: rdwDef.label,
              p80Kleur: undefined,
              displayName: 'Mystic Silver / Graphite Grey (426 / 427)',
              hex: '#94A3B8',
            };
      }
      if (isC70 && yr >= 2001) {
        return {
          rdwKleur: 'GRIJS',
          rdwLabel: rdwDef.label,
          p80Kleur: undefined,
          displayName: 'Mystic Silver / Titanium Grey (426 / 455)',
          hex: '#94A3B8',
        };
      }
      return {
        rdwKleur: 'GRIJS',
        rdwLabel: rdwDef.label,
        p80Kleur: undefined,
        displayName: 'Mystic Silver / Graphite Grey (426 / 427)',
        hex: '#94A3B8',
      };

    case 'WIT':
      if (isC70 && yr >= 2001) {
        return {
          rdwKleur: 'WIT',
          rdwLabel: rdwDef.label,
          p80Kleur: undefined,
          displayName: 'Ice White / Polar White (614 / 189)',
          hex: '#F8FAFC',
        };
      }
      return single('189', 'Polar White (189)', 'WIT');

    default:
      return {
        rdwKleur: 'DIVERSEN',
        rdwLabel: rdwDef.label,
        p80Kleur: undefined,
        displayName: rawRdwKleur?.trim() || rdwDef.label,
        hex: rdwDef.representativeHex,
      };
  }
  })();

  return {
    ...rawResult,
    displayName: normalizeColorDisplayLabel(rawResult.displayName, rawResult.p80Kleur?.code),
  };
}
