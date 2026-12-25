import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/utils/adminAuth';
import { getApkArchiveMeta, syncApkArchiveBatch } from '@/lib/apkArchive';

export const maxDuration = 60;

function isAuthorizedAdminOrCron(request: NextRequest): {
  authorized: boolean;
  isAdmin: boolean;
} {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (verifyAdminSessionToken(token)) {
    return { authorized: true, isAdmin: true };
  }

  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET?.trim();
  const userAgent = (request.headers.get('user-agent') || '').toLowerCase();
  const isVercelCron = cronSecret
    ? authHeader === `Bearer ${cronSecret}`
    : userAgent.includes('vercel-cron');

  return { authorized: isVercelCron, isAdmin: false };
}

export async function GET(request: NextRequest) {
  const auth = isAuthorizedAdminOrCron(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  if (sp.get('sync') === '1') {
    const rawShards = sp.get('shards') || '';
    const shards = rawShards
      ? rawShards
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;
    const sinceDate = sp.get('sinceDate') || undefined;
    const res = await syncApkArchiveBatch({ shards, sinceDateYyyyMmDd: sinceDate });
    return NextResponse.json({
      ok: res.ok,
      processedShards: res.processedShards,
      allAvailableShards: res.allAvailableShards,
      newlyAddedInspections: res.newlyAddedInspections,
      meta: res.meta,
    });
  }

  const meta = await getApkArchiveMeta();
  return NextResponse.json({ meta });
}

export async function POST(request: NextRequest) {
  const auth = isAuthorizedAdminOrCron(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      shards?: string[];
      sinceDate?: string;
    };

    const res = await syncApkArchiveBatch({
      shards: Array.isArray(body.shards) ? body.shards : undefined,
      sinceDateYyyyMmDd: body.sinceDate,
    });

    return NextResponse.json({
      ok: res.ok,
      processedShards: res.processedShards,
      allAvailableShards: res.allAvailableShards,
      newlyAddedInspections: res.newlyAddedInspections,
      meta: res.meta,
    });
  } catch (err) {
    console.error('APK archive sync error:', err);
    return NextResponse.json(
      { error: (err as Error)?.message || 'APK-archiefsynchronisatie mislukt.' },
      { status: 500 }
    );
  }
}
