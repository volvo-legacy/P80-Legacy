import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { updateMemberAccountOnServer } from '@/lib/serverMemberAccount';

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

export async function POST(request: NextRequest) {
  const supabase = getServerAdminSupabase();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Cloud accountbeheer is niet geconfigureerd.' },
      { status: 500 }
    );
  }

  const authHeader = request.headers.get('authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (!bearerToken) {
    return NextResponse.json({ error: 'Log eerst opnieuw in.' }, { status: 401 });
  }

  try {
    const { data: userData, error: userErr } = await supabase.auth.getUser(bearerToken);
    if (userErr || !userData?.user) {
      return NextResponse.json({ error: 'Sessie verlopen. Log opnieuw in.' }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { newEmail?: string };
    const result = await updateMemberAccountOnServer(supabase, {
      userId: userData.user.id,
      oldEmail: userData.user.email || '',
      newEmail: String(body.newEmail || ''),
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      ok: true,
      email: result.email,
    });
  } catch {
    return NextResponse.json(
      { error: 'Kon e-mailadres niet bijwerken.' },
      { status: 500 }
    );
  }
}
