export interface P80HeroPhoto {
  url: string;
  label: string;
}

/**
 * Geverifieerde hoge-resolutie (2K–4K) liggende foto's van echte Volvo P80 modellen
 * als directe startset en fallback voor de homepage hero.
 */
export const CURATED_P80_HERO_PHOTOS: P80HeroPhoto[] = [
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/a/a6/1995_Volvo_850_T-5R_estate_%28front%29.jpg',
    label: 'Volvo 850 T-5R Estate',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/5/50/1998_Volvo_V70_R_Auto.jpg',
    label: 'Volvo V70 R (P80)',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/9/91/Volvo_S70_T5_2.3_Turbo.jpg',
    label: 'Volvo S70 T5 2.3 Turbo',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/0/0c/1999-2002_Volvo_C70_convertible_01.jpg',
    label: 'Volvo C70 Convertible (P80)',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/4/4d/1995_Volvo_850_T-5R_estate_%28rear%29.jpg',
    label: 'Volvo 850 T-5R Estate',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/8/84/1998_Volvo_V70_CD_T5_Automatic_2.3.jpg',
    label: 'Volvo V70 T5 Classic',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/e/ee/1998_Volvo_S70_2.5T_sedan_%282015-07-09%29_01.jpg',
    label: 'Volvo S70 2.5T',
  },
  {
    url: 'https://upload.wikimedia.org/wikipedia/commons/4/4c/Volvo_C70_I_Cabrio_MY2004.jpg',
    label: 'Volvo C70 I',
  },
];
