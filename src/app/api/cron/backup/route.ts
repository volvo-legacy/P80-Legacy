import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/utils/adminAuth';
import { reconcileAndHealArchiveOnServer } from '@/lib/serverPurgeCar';
import { getTodayYyyyMmDd } from '@/utils/kenteken';
import { syncApkArchiveBatch } from '@/lib/apkArchive';

export const maxDuration = 60;

const BACKUP_BUCKET = 'p80-backups';

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function ensurePrivateBackupBucket(supabase: ReturnType<typeof getServerSupabase>) {
  if (!supabase) return;
  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    const exists = (buckets || []).some((b) => b.name === BACKUP_BUCKET);
    if (!exists) {
      await supabase.storage.createBucket(BACKUP_BUCKET, {
        public: false,
        fileSizeLimit: 25 * 1024 * 1024,
      });
    }
  } catch {
    // ignore
  }
}

export async function createFullCloudBackup(triggerSource: 'cron' | 'admin' = 'cron') {
  const supabase = getServerSupabase();
  if (!supabase) {
    throw new Error('Supabase client niet geconfigureerd.');
  }

  await ensurePrivateBackupBucket(supabase);

  // Haal alle archieftabellen op
  const [
    carsRes,
    ownersRes,
    photosRes,
    storiesRes,
    maintRes,
    modsRes,
    damagesRes,
    scrappedRes,
    projectsRes,
    timelineRes,
    notifsRes,
    profilesRes,
  ] = await Promise.all([
    supabase.from('cars').select('*').order('created_at', { ascending: false }),
    supabase.from('owners').select('*').order('created_at', { ascending: false }),
    supabase.from('photos').select('*').order('created_at', { ascending: false }),
    supabase.from('stories').select('*').order('created_at', { ascending: false }),
    supabase.from('maintenance').select('*').order('created_at', { ascending: false }),
    supabase.from('modifications').select('*').order('created_at', { ascending: false }),
    supabase.from('damages').select('*').order('created_at', { ascending: false }),
    supabase.from('scrapped_vehicles').select('*').order('created_at', { ascending: false }),
    supabase.from('project_vehicles').select('*').order('created_at', { ascending: false }),
    supabase.from('timeline_events').select('*').order('created_at', { ascending: false }),
    supabase.from('notifications').select('*').order('created_at', { ascending: false }),
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
  ]);

  const timestampIso = new Date().toISOString();
  const dateKey = timestampIso.slice(0, 10);
  const timeKey = timestampIso.slice(11, 16).replace(':', '');
  const filename = `backup-${dateKey}-${timeKey}.json`;

  const payload = {
    version: '1.0',
    app: 'p80-legacy',
    createdAt: timestampIso,
    triggerSource,
    counts: {
      cars: carsRes.data?.length || 0,
      owners: ownersRes.data?.length || 0,
      photos: photosRes.data?.length || 0,
      stories: storiesRes.data?.length || 0,
      maintenance: maintRes.data?.length || 0,
      modifications: modsRes.data?.length || 0,
      damages: damagesRes.data?.length || 0,
      scrapped: scrappedRes.data?.length || 0,
      projects: projectsRes.data?.length || 0,
      timelineEvents: timelineRes.data?.length || 0,
      notifications: notifsRes.data?.length || 0,
      profiles: profilesRes.data?.length || 0,
    },
    data: {
      cars: carsRes.data || [],
      owners: ownersRes.data || [],
      photos: photosRes.data || [],
      stories: storiesRes.data || [],
      maintenance: maintRes.data || [],
      modifications: modsRes.data || [],
      damages: damagesRes.data || [],
      scrapped_vehicles: scrappedRes.data || [],
      project_vehicles: projectsRes.data || [],
      timeline_events: timelineRes.data || [],
      notifications: notifsRes.data || [],
      profiles: profilesRes.data || [],
    },
  };

  const buffer = Buffer.from(JSON.stringify(payload, null, 2), 'utf-8');

  const { data: uploadData, error: uploadError } = await supabase.storage
    .from(BACKUP_BUCKET)
    .upload(filename, buffer, {
      contentType: 'application/json',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Upload naar backup-bucket mislukt: ${uploadError.message}`);
  }

  // Ruim oude backups op (behoud de laatste 12 wekelijkse backups)
  try {
    const { data: fileList } = await supabase.storage.from(BACKUP_BUCKET).list('', {
      limit: 100,
      sortBy: { column: 'name', order: 'desc' },
    });
    if (fileList && fileList.length > 12) {
      const filesToRemove = fileList.slice(12).map((f) => f.name);
      await supabase.storage.from(BACKUP_BUCKET).remove(filesToRemove);
    }
  } catch {
    // ignore pruning error
  }

  return {
    ok: true,
    filename,
    path: uploadData?.path || filename,
    sizeBytes: buffer.length,
    counts: payload.counts,
    createdAt: timestampIso,
  };
}

/**
 * Endpoint voor Vercel Cron (aangeroepen via vercel.json op zondagnacht)
 * Beveiligd via CRON_SECRET (indien ingesteld), Vercel Cron scheduler-header of admin cookie,
 * met ingebouwde 12-uurs rate-limit voor automatische runs en zonder data-lek in de response.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET?.trim();
  const userAgent = (request.headers.get('user-agent') || '').toLowerCase();

  const isVercelCron = cronSecret
    ? authHeader === `Bearer ${cronSecret}`
    : userAgent.includes('vercel-cron');

  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const isAdmin = verifyAdminSessionToken(token);

  if (!isVercelCron && !isAdmin) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  try {
    const supabase = getServerSupabase();
    const healSummary = supabase ? await reconcileAndHealArchiveOnServer(supabase) : null;

    // Bij een automatische cron-run: maak maximaal 1 back-up per 12 uur
    if (!isAdmin) {
      if (supabase) {
        await ensurePrivateBackupBucket(supabase);
        const { data: recentFiles } = await supabase.storage.from(BACKUP_BUCKET).list('', {
          limit: 5,
          sortBy: { column: 'name', order: 'desc' },
        });
        const newest = (recentFiles || []).find((f) => f.name.endsWith('.json'));
        if (newest?.created_at) {
          const ageMs = Date.now() - new Date(newest.created_at).getTime();
          if (ageMs >= 0 && ageMs < 12 * 60 * 60 * 1000) {
            return NextResponse.json({
              ok: true,
              skippedRecent: true,
              purgedCount: healSummary?.purgedNonP80Plates.length || 0,
              restoredCount: healSummary?.restoredCarPlates.length || 0,
              deduplicatedCount: healSummary?.deduplicatedOwnersCount || 0,
              cleanedLegacyCount: healSummary?.cleanedLegacyEventsCount || 0,
              sanitizedNamesCount: healSummary?.sanitizedNamesCount || 0,
            });
          }
        }
      }
    }

    // Vul het permanente P80 APK-archief aan met alle nieuwe RDW-keuringen van de afgelopen 30 dagen
    const thirtyDaysAgo = getTodayYyyyMmDd(new Date(Date.now() - 30 * 86400_000));
    await syncApkArchiveBatch({ sinceDateYyyyMmDd: thirtyDaysAgo }).catch((err) => {
      console.error('Weekly APK incremental archive sync error:', err);
    });

    const result = await createFullCloudBackup(isAdmin ? 'admin' : 'cron');
    if (isAdmin) {
      return NextResponse.json(result);
    }
    return NextResponse.json({ ok: true, createdAt: result.createdAt });
  } catch (err) {
    console.error('Cron backup execution error:', err);
    return NextResponse.json(
      { error: (err as Error)?.message || 'Back-up mislukt.' },
      { status: 500 }
    );
  }
}
