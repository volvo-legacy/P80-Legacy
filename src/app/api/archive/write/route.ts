import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { verifyArchiveCaller } from '@/lib/serverArchiveAuth';
import { validateP80Platform } from '@/utils/rdwRegister';
import { VolvoModel } from '@/types/volvo';

const USER_OWNED_TABLES = new Set([
  'owners',
  'photos',
  'maintenance',
  'modifications',
  'damages',
  'stories',
  'project_vehicles',
]);

const PUBLIC_SYNC_TABLES = new Set([
  'cars',
  'timeline_events',
  'scrapped_vehicles',
  'notifications',
]);

function getServerSupabase() {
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

export async function POST(request: NextRequest) {
  const supabase = getServerSupabase();
  if (!supabase) {
    return NextResponse.json({ serviceRoleConfigured: false }, { status: 200 });
  }

  const caller = await verifyArchiveCaller(request, supabase);
  if (!caller.authorized) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action: 'upsert' | 'delete';
      table: string;
      payload?: Record<string, unknown>;
      onConflict?: string;
      matchColumn?: string;
      matchValue?: string;
      matchColumn2?: string;
      matchValue2?: string;
      actorUserId?: string;
    };

    const { table, action } = body;
    if (!USER_OWNED_TABLES.has(table) && !PUBLIC_SYNC_TABLES.has(table)) {
      return NextResponse.json({ error: 'Tabel niet toegestaan.' }, { status: 400 });
    }

    if (action === 'upsert' && body.payload) {
      // Blokkeer niet-P80 voertuigen op serverniveau voordat iets in `cars` opgeslagen wordt
      if (table === 'cars') {
        const rdw = (body.payload.rdw_gegevens || {}) as Record<string, unknown>;
        const p80Check = validateP80Platform({
          cleanKenteken: String(body.payload.clean_kenteken || body.payload.kenteken || ''),
          model: (String(body.payload.model || '850') as VolvoModel) || '850',
          bouwjaar: Number(body.payload.bouwjaar) || 0,
          datumEersteToelating: rdw.datumEersteToelating
            ? String(rdw.datumEersteToelating)
            : undefined,
          wielbasis: rdw.wielbasis as number | string | undefined,
        });
        if (!p80Check.valid) {
          return NextResponse.json({ error: p80Check.reason }, { status: 422 });
        }
      }

      const conflictCol = body.onConflict || 'id';
      const conflictVal = body.payload[conflictCol];

      // Voorkom dat een gebruiker per ongeluk of bewust het item van een ander lid overschrijft
      if (USER_OWNED_TABLES.has(table) && conflictVal) {
        const { data: existing } = await supabase
          .from(table)
          .select('user_id')
          .eq(conflictCol, String(conflictVal))
          .maybeSingle();

        if (
          existing?.user_id &&
          body.payload.user_id &&
          String(existing.user_id) !== String(body.payload.user_id) &&
          table !== 'project_vehicles'
        ) {
          return NextResponse.json(
            { error: 'Geen rechten om deze bijdrage van een ander lid te wijzigen.' },
            { status: 403 }
          );
        }
      }

      const { error } = await supabase
        .from(table)
        .upsert(body.payload, { onConflict: conflictCol });

      if (error) {
        console.error(`Archive write upsert error (${table}):`, error.message);
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      return NextResponse.json({ ok: true, serviceRoleConfigured: true });
    }

    if (action === 'delete' && body.matchColumn && body.matchValue) {
      if (USER_OWNED_TABLES.has(table)) {
        const verifiedActorId = caller.isAdmin
          ? body.actorUserId
          : caller.user?.id;

        if (!verifiedActorId && !caller.isAdmin) {
          return NextResponse.json(
            { error: 'Alleen eigen bijdragen kunnen worden verwijderd.' },
            { status: 403 }
          );
        }
        let delQuery = supabase.from(table).delete().eq(body.matchColumn, body.matchValue);
        if (!caller.isAdmin && verifiedActorId) {
          delQuery = delQuery.eq('user_id', verifiedActorId);
        }
        const { error } = await delQuery;

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        return NextResponse.json({ ok: true, serviceRoleConfigured: true });
      }

      if (table === 'timeline_events') {
        let q = supabase.from(table).delete().eq(body.matchColumn, body.matchValue);
        if (body.matchColumn2 && body.matchValue2) {
          q = q.eq(body.matchColumn2, body.matchValue2);
        }
        const { error } = await q;
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        return NextResponse.json({ ok: true, serviceRoleConfigured: true });
      }
    }

    return NextResponse.json({ error: 'Ongeldige actie.' }, { status: 400 });
  } catch (err) {
    console.error('Archive write route error:', err);
    return NextResponse.json({ error: 'Serverfout bij opslaan.' }, { status: 500 });
  }
}
