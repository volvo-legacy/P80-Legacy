import { NextRequest, NextResponse } from 'next/server';
import { CURATED_P80_HERO_PHOTOS, P80HeroPhoto } from '@/data/p80HeroPhotos';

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

  const modelFilter = request.nextUrl.searchParams.get('model');
  const limitParam = request.nextUrl.searchParams.get('limit');
  const limit = limitParam ? Math.min(Math.max(parseInt(limitParam, 10) || 10, 1), 50) : 12;

  let pool: P80HeroPhoto[] = [...CURATED_P80_HERO_PHOTOS];

  if (modelFilter) {
    const normalizedModel = modelFilter.toUpperCase();
    pool = pool.filter((p) => p.model?.toUpperCase() === normalizedModel);
    if (pool.length === 0) {
      pool = [...CURATED_P80_HERO_PHOTOS];
    }
  }

  // Shuffle en retourneer uitsluitend geverifieerde Nederlandse P80 foto's
  const shuffled = shuffle(pool);
  const selected = shuffled.slice(0, limit);

  return NextResponse.json({
    photos: selected,
    total: CURATED_P80_HERO_PHOTOS.length,
    origin: 'NL',
  });
}
