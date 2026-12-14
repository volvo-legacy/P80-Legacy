export interface P80HeroPhoto {
  url: string;
  label: string;
  kenteken?: string;
  model?: '850' | 'V70' | 'S70' | 'C70';
  bouwjaar?: number;
  locatie?: string;
}

/**
 * Geverifieerde hoge-resolutie (2K–4K) liggende foto's van uitsluitend
 * Nederlandse Volvo P80 modellen (850, V70, S70, C70) met geverifieerd Nederlands kenteken.
 */
export const CURATED_P80_HERO_PHOTOS: P80HeroPhoto[] = [
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/2/2d/1995_Volvo_850_Estate_2.3_T-5R_%2851161860933%29.jpg',
    label: 'Volvo 850 Estate 2.3 T-5R (J-554-NJ)',
    kenteken: 'J-554-NJ',
    model: '850',
    bouwjaar: 1995,
    locatie: 'Rijpwetering, Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/d/d3/1995_Volvo_850_T5-R_Estate_%288949139210%29.jpg',
    label: 'Volvo 850 T-5R Estate (JZ-BH-20)',
    kenteken: 'JZ-BH-20',
    model: '850',
    bouwjaar: 1995,
    locatie: 'Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/0/08/1994_Volvo_850_T5-R_%288971372397%29.jpg',
    label: 'Volvo 850 T-5R Sedan (JS-FX-16)',
    kenteken: 'JS-FX-16',
    model: '850',
    bouwjaar: 1994,
    locatie: 'Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/0/01/1998_Volvo_V70_R_2.3T.jpg',
    label: 'Volvo V70 R 2.3T (XB-JD-69)',
    kenteken: 'XB-JD-69',
    model: 'V70',
    bouwjaar: 1998,
    locatie: 'Leiderdorp, Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/a/af/Volvo_S70_%2817749201606%29.jpg',
    label: 'Volvo S70 R Sedan (80-DH-FG)',
    kenteken: '80-DH-FG',
    model: 'S70',
    bouwjaar: 1998,
    locatie: 'Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/c/c3/1996_Volvo_850_2.5i_20V_%2852781618138%29.jpg',
    label: 'Volvo 850 2.5i 20V Sedan (NN-ZF-51)',
    kenteken: 'NN-ZF-51',
    model: '850',
    bouwjaar: 1996,
    locatie: 'Leiden, Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/8/8f/1998_Volvo_V70_R_2.3_Turbo_AWD_%2850849159651%29.jpg',
    label: 'Volvo V70 R 2.3T (XB-JD-69)',
    kenteken: 'XB-JD-69',
    model: 'V70',
    bouwjaar: 1998,
    locatie: 'Leiderdorp, Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/b/bc/1997_Volvo_V70_R_2.3_Turbo_%2852788645365%29.jpg',
    label: 'Volvo V70 R 2.3 Turbo (2-SNV-85)',
    kenteken: '2-SNV-85',
    model: 'V70',
    bouwjaar: 1997,
    locatie: 'Maastricht, Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/8/8d/1998_Volvo_V70_XC_AWD_%2825878187636%29.jpg',
    label: 'Volvo V70 XC Cross Country AWD (TF-JS-35)',
    kenteken: 'TF-JS-35',
    model: 'V70',
    bouwjaar: 1998,
    locatie: 'Zeist, Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/a/a8/1998_Volvo_V70_XC_2.4T_%2850100491158%29.jpg',
    label: 'Volvo V70 XC 2.4T Cross Country (SZ-XZ-28)',
    kenteken: 'SZ-XZ-28',
    model: 'V70',
    bouwjaar: 1998,
    locatie: 'Leiden, Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/7/7b/2000_Volvo_C70_2.0T_%2852990970208%29.jpg',
    label: 'Volvo C70 Coupé 2.0T (13-FP-DR)',
    kenteken: '13-FP-DR',
    model: 'C70',
    bouwjaar: 2000,
    locatie: 'Wassenaar, Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/c/c3/2000_Volvo_C70_2.4T_%2853018457847%29.jpg',
    label: 'Volvo C70 Coupé 2.4T (J-447-DL)',
    kenteken: 'J-447-DL',
    model: 'C70',
    bouwjaar: 2000,
    locatie: 'Wassenaar, Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/5/55/2002_Volvo_C70_Convertible_2.0T_%2852042636636%29.jpg',
    label: 'Volvo C70 Cabriolet 2.0T (RJ-878-G)',
    kenteken: 'RJ-878-G',
    model: 'C70',
    bouwjaar: 2002,
    locatie: 'Rosmalen, Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/7/72/1993_Volvo_850_GLE_Estate_%2825809110921%29.jpg',
    label: 'Volvo 850 GLE Estate (GX-LL-19)',
    kenteken: 'GX-LL-19',
    model: '850',
    bouwjaar: 1993,
    locatie: 'Zeist, Nederland',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/a/a3/1993_Volvo_850_GLE_%2825053151563%29.jpg',
    label: 'Volvo 850 GLE Sedan (GB-BN-40)',
    kenteken: 'GB-BN-40',
    model: '850',
    bouwjaar: 1993,
    locatie: 'Ede, Nederland',
  },
];
