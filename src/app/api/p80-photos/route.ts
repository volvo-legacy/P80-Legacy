import { NextRequest, NextResponse } from 'next/server';
import { CURATED_P80_HERO_PHOTOS, P80HeroPhoto } from '@/data/p80HeroPhotos';

const SEARCH_QUERIES = [
  'filetype:bitmap "Volvo 850" T-5R',
  'filetype:bitmap "Volvo 850" estate',
  'filetype:bitmap "Volvo V70" 1998',
  'filetype:bitmap "Volvo V70" 1999',
  'filetype:bitmap "Volvo S70"',
  'filetype:bitmap "Volvo C70" 1999',
  'filetype:bitmap "Volvo C70" coupe',
];

const EXCLUDE_TITLE_WORDS = [
  'interior',
  'engine',
  'wheel',
  'badge',
  'logo',
  'dashboard',
  'wreck',
  'crash',
  'police',
];

interface WikiImageInfo {
  url?: string;
  thumburl?: string;
  width?: number;
  height?: number;
}

interface WikiPage {
  title?: string;
  imageinfo?: WikiImageInfo[];
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export async function GET(request: NextRequest) {
  // Lees searchParams zodat Next.js 16 (cacheComponents) deze route per verzoek dynamisch uitvoert
  const _seed = request.nextUrl.searchParams.get('seed') || '';
  void _seed;

  try {
    const pickedQueries = shuffle(SEARCH_QUERIES).slice(0, 2);

    const responses = await Promise.all(
      pickedQueries.map((q) => {
        const offset = Math.floor(Math.random() * 8);
        const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
          q
        )}&gsrnamespace=6&gsrlimit=12&gsroffset=${offset}&prop=imageinfo&iiprop=url|dimensions&iiurlwidth=2560&format=json`;
        return fetch(url, {
          headers: {
            'User-Agent': 'P80Legacy/1.0 (https://p80legacy.nl; info@p80legacy.nl)',
          },
        });
      })
    );

    const discovered: P80HeroPhoto[] = [];
    const seenUrls = new Set<string>();

    for (const res of responses) {
      if (!res.ok) continue;
      const json = (await res.json()) as { query?: { pages?: Record<string, WikiPage> } };
      const pages = Object.values(json.query?.pages || {});

      for (const page of pages) {
        const rawTitle = page.title || '';
        const lowerTitle = rawTitle.toLowerCase();
        if (EXCLUDE_TITLE_WORDS.some((w) => lowerTitle.includes(w))) continue;
        if (lowerTitle.includes('xc70') || lowerTitle.includes('2006') || lowerTitle.includes('2007')) {
          continue;
        }

        const info = page.imageinfo?.[0];
        if (!info) continue;
        const w = info.width || 0;
        const h = info.height || 0;

        // Alleen scherpe, liggende high-res foto's (minimaal 1600px breed)
        if (w < 1600 || w < h * 1.25) continue;

        const cleanUrl = (info.thumburl || info.url || '').split('?')[0];
        if (!cleanUrl || seenUrls.has(cleanUrl)) continue;
        seenUrls.add(cleanUrl);

        const cleanLabel = rawTitle
          .replace(/^File:/i, '')
          .replace(/\.(jpe?g|png|webp)$/i, '')
          .replace(/[_-]+/g, ' ')
          .replace(/\(\d+\)/g, '')
          .trim();

        discovered.push({
          url: cleanUrl,
          label: cleanLabel || 'Volvo P80',
        });
      }
    }

    // Combineer met onze geverifieerde 4K P80-foto's en schud willekeurig door elkaar
    for (const curated of CURATED_P80_HERO_PHOTOS) {
      if (!seenUrls.has(curated.url)) {
        seenUrls.add(curated.url);
        discovered.push(curated);
      }
    }

    return NextResponse.json({
      photos: shuffle(discovered).slice(0, 10),
    });
  } catch {
    return NextResponse.json({
      photos: shuffle(CURATED_P80_HERO_PHOTOS),
    });
  }
}
