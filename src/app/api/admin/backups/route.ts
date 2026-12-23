import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/utils/adminAuth';
import { createFullCloudBackup } from '@/app/api/cron/backup/route';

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

function isAuthorizedAdmin(request: NextRequest): boolean {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

/**
 * GET: Haalt de lijst van beschikbare cloud-backups op uit de beveiligde bucket.
 * Optioneel: ?download=filename downloadt de inhoud direct.
 */
export async function GET(request: NextRequest) {
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  const supabase = getServerSupabase();
  if (!supabase) {
    return NextResponse.json({ backups: [] });
  }

  const downloadTarget = request.nextUrl.searchParams.get('download')?.trim();

  try {
    if (downloadTarget && /^[a-zA-Z0-9._-]+$/.test(downloadTarget)) {
      const { data, error } = await supabase.storage
        .from(BACKUP_BUCKET)
        .download(downloadTarget);

      if (error || !data) {
        return NextResponse.json({ error: 'Bestand niet gevonden.' }, { status: 404 });
      }

      const text = await data.text();
      return new NextResponse(text, {
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': `attachment; filename="${downloadTarget}"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const { data: files, error } = await supabase.storage.from(BACKUP_BUCKET).list('', {
      limit: 25,
      sortBy: { column: 'name', order: 'desc' },
    });

    if (error || !files) {
      return NextResponse.json({ backups: [] });
    }

    const backups = files
      .filter((f) => f.name.endsWith('.json'))
      .map((f) => ({
        name: f.name,
        sizeBytes: f.metadata?.size || 0,
        createdAt: f.created_at || f.updated_at || '',
      }));

    return NextResponse.json({ backups });
  } catch (err) {
    console.error('Admin backups GET error:', err);
    return NextResponse.json({ backups: [] });
  }
}

/**
 * POST:
 * action = "create": Maakt nu direct een nieuwe cloud-backup aan.
 * action = "restore": Herstelt alle tabellen vanuit een opgegeven backup-bestand.
 */
export async function POST(request: NextRequest) {
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  const supabase = getServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Cloud database niet geconfigureerd.' }, { status: 500 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: 'create' | 'restore';
      filename?: string;
    };

    if (body.action === 'create') {
      const res = await createFullCloudBackup('admin');
      return NextResponse.json(res);
    }

    if (body.action === 'restore' && body.filename) {
      const filename = body.filename.trim();
      if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
        return NextResponse.json({ error: 'Ongeldige bestandsnaam.' }, { status: 400 });
      }

      const { data, error } = await supabase.storage.from(BACKUP_BUCKET).download(filename);
      if (error || !data) {
        return NextResponse.json({ error: 'Back-upbestand niet gevonden in cloud.' }, { status: 404 });
      }

      const rawText = await data.text();
      const payload = JSON.parse(rawText) as {
        data?: Record<string, Record<string, unknown>[]>;
      };

      if (!payload.data) {
        return NextResponse.json({ error: 'Ongeldig back-upformaat.' }, { status: 400 });
      }

      const tablesToRestore: { key: string; table: string; onConflict: string }[] = [
        { key: 'cars', table: 'cars', onConflict: 'clean_kenteken' },
        { key: 'owners', table: 'owners', onConflict: 'id' },
        { key: 'photos', table: 'photos', onConflict: 'id' },
        { key: 'stories', table: 'stories', onConflict: 'id' },
        { key: 'maintenance', table: 'maintenance', onConflict: 'id' },
        { key: 'modifications', table: 'modifications', onConflict: 'id' },
        { key: 'damages', table: 'damages', onConflict: 'id' },
        { key: 'scrapped_vehicles', table: 'scrapped_vehicles', onConflict: 'clean_kenteken' },
        { key: 'project_vehicles', table: 'project_vehicles', onConflict: 'clean_kenteken' },
        { key: 'timeline_events', table: 'timeline_events', onConflict: 'id' },
        { key: 'notifications', table: 'notifications', onConflict: 'id' },
      ];

      for (const item of tablesToRestore) {
        const rows = payload.data[item.key];
        if (Array.isArray(rows) && rows.length > 0) {
          const { error: upsertErr } = await supabase
            .from(item.table)
            .upsert(rows, { onConflict: item.onConflict });
          if (upsertErr) {
            console.error(`Restore error for ${item.table}:`, upsertErr.message);
          }
        }
      }

      return NextResponse.json({ ok: true, restoredFrom: filename });
    }

    return NextResponse.json({ error: 'Ongeldige actie.' }, { status: 400 });
  } catch (err) {
    console.error('Admin backups POST error:', err);
    return NextResponse.json(
      { error: (err as Error)?.message || 'Herstellen van back-up mislukt.' },
      { status: 500 }
    );
  }
}
