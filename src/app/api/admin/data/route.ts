import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/utils/adminAuth';
import {
  purgeCarCompletelyOnServer,
  reconcileAndHealArchiveOnServer,
} from '@/lib/serverPurgeCar';
import { updateMemberAccountOnServer } from '@/lib/serverMemberAccount';

const ALLOWED_TABLES = new Set([
  'profiles',
  'cars',
  'owners',
  'timeline_events',
  'photos',
  'maintenance',
  'modifications',
  'damages',
  'stories',
  'scrapped_vehicles',
  'project_vehicles',
  'notifications',
]);

function getServerAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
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

export async function GET(request: NextRequest) {
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  const supabase = getServerAdminSupabase();
  if (!supabase) {
    return NextResponse.json({ serviceRoleConfigured: false });
  }

  try {
    const healSummary = await reconcileAndHealArchiveOnServer(supabase);
    const purgedNonP80Plates = healSummary.purgedNonP80Plates;

    const [
      profilesRes,
      ownersRes,
      photosRes,
      storiesRes,
      maintRes,
      modsRes,
      damagesRes,
      projectsRes,
    ] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('owners').select('id,user_id,user_email'),
      supabase.from('photos').select('id,user_id,user_email'),
      supabase.from('stories').select('id,user_id,user_email'),
      supabase.from('maintenance').select('id,user_id,user_email'),
      supabase.from('modifications').select('id,user_id,user_email'),
      supabase.from('damages').select('id,user_id,user_email'),
      supabase.from('project_vehicles').select('id,user_id,user_email'),
    ]);

    const members = (profilesRes.data || []).map((row: Record<string, unknown>) => ({
      id: String(row.id || ''),
      email: row.email ? String(row.email).toLowerCase().trim() : '',
      naam: String(row.naam || 'Volvo liefhebber'),
      rol: String(row.rol || 'Lid'),
      lidSinds: String(row.lid_sinds || new Date().getFullYear()),
      gevolgdeKentekens: Array.isArray(row.gevolgde_kentekens)
        ? (row.gevolgde_kentekens as string[])
        : [],
      createdAt: row.created_at ? String(row.created_at) : '',
    }));

    // Bouw een map van record-ID -> e-mailadres & volledige naam (uitsluitend voor beheerder)
    const nameByUserId = new Map<string, { email: string; naam: string }>();
    const nameByEmail = new Map<string, { id: string; naam: string }>();
    for (const m of members) {
      if (m.id) nameByUserId.set(m.id, { email: m.email, naam: m.naam });
      if (m.email) nameByEmail.set(m.email, { id: m.id, naam: m.naam });
    }

    const identityByRecordId: Record<
      string,
      { userId?: string; userEmail?: string; fullName?: string }
    > = {};

    const collectIdentity = (rows: Record<string, unknown>[] | null) => {
      if (!rows) return;
      for (const r of rows) {
        const id = String(r.id || '');
        if (!id) continue;
        const uid = r.user_id ? String(r.user_id) : undefined;
        const rawEmail = r.user_email ? String(r.user_email).toLowerCase().trim() : undefined;
        const fromUid = uid ? nameByUserId.get(uid) : undefined;
        const resolvedEmail = rawEmail || fromUid?.email;
        const fromEmail = resolvedEmail ? nameByEmail.get(resolvedEmail) : undefined;

        if (uid || resolvedEmail) {
          identityByRecordId[id] = {
            userId: uid || fromEmail?.id,
            userEmail: resolvedEmail,
            fullName: fromUid?.naam || fromEmail?.naam,
          };
        }
      }
    };

    collectIdentity(ownersRes.data as Record<string, unknown>[] | null);
    collectIdentity(photosRes.data as Record<string, unknown>[] | null);
    collectIdentity(storiesRes.data as Record<string, unknown>[] | null);
    collectIdentity(maintRes.data as Record<string, unknown>[] | null);
    collectIdentity(modsRes.data as Record<string, unknown>[] | null);
    collectIdentity(damagesRes.data as Record<string, unknown>[] | null);
    collectIdentity(projectsRes.data as Record<string, unknown>[] | null);

    return NextResponse.json({
      serviceRoleConfigured: true,
      members,
      identityByRecordId,
      purgedNonP80Plates,
    });
  } catch (err) {
    console.error('Admin data GET error:', err);
    return NextResponse.json(
      { error: 'Kon beheerdata niet ophalen.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  const supabase = getServerAdminSupabase();
  if (!supabase) {
    return NextResponse.json({ serviceRoleConfigured: false }, { status: 200 });
  }

  try {
    const body = (await request.json()) as {
      action: 'upsert' | 'update' | 'delete' | 'purge_car' | 'update_member';
      table?: string;
      cleanKenteken?: string;
      memberId?: string;
      oldEmail?: string;
      newEmail?: string;
      newNaam?: string;
      newPassword?: string;
      payload?: Record<string, unknown>;
      onConflict?: string;
      matchColumn?: string;
      matchValue?: string;
      matchColumn2?: string;
      matchValue2?: string;
    };

    if (body.action === 'update_member' && body.newEmail) {
      const res = await updateMemberAccountOnServer(supabase, {
        userId: body.memberId,
        oldEmail: body.oldEmail,
        newEmail: body.newEmail,
        newNaam: body.newNaam,
        newPassword: body.newPassword,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: res.status });
      }
      return NextResponse.json({
        ok: true,
        email: res.email,
        naam: res.naam,
        serviceRoleConfigured: true,
      });
    }

    if (body.action === 'purge_car' && body.cleanKenteken) {
      const res = await purgeCarCompletelyOnServer(supabase, body.cleanKenteken);
      return NextResponse.json({
        ok: res.ok,
        cleanPlate: res.cleanPlate,
        serviceRoleConfigured: true,
      });
    }

    if (!body.table || !ALLOWED_TABLES.has(body.table)) {
      return NextResponse.json({ error: 'Ongeldige tabel.' }, { status: 400 });
    }

    if (body.action === 'upsert' && body.payload) {
      const { error } = await supabase
        .from(body.table)
        .upsert(body.payload, body.onConflict ? { onConflict: body.onConflict } : undefined);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true, serviceRoleConfigured: true });
    }

    if (body.action === 'update' && body.payload && body.matchColumn && body.matchValue) {
      const { error } = await supabase
        .from(body.table)
        .update(body.payload)
        .eq(body.matchColumn, body.matchValue);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true, serviceRoleConfigured: true });
    }

    if (body.action === 'delete' && body.matchColumn && body.matchValue) {
      let q = supabase.from(body.table).delete().eq(body.matchColumn, body.matchValue);
      if (body.matchColumn2 && body.matchValue2) {
        q = q.eq(body.matchColumn2, body.matchValue2);
      }
      const { error } = await q;
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true, serviceRoleConfigured: true });
    }

    return NextResponse.json({ error: 'Ongeldige beheeractie.' }, { status: 400 });
  } catch (err) {
    console.error('Admin data POST error:', err);
    return NextResponse.json({ error: 'Serverfout bij beheeractie.' }, { status: 500 });
  }
}
