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

function getServerAnonSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function POST(request: NextRequest) {
  const adminSupabase = getServerAdminSupabase();
  if (!adminSupabase) {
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
    const { data: userData, error: userErr } = await adminSupabase.auth.getUser(bearerToken);
    if (userErr || !userData?.user) {
      return NextResponse.json({ error: 'Sessie verlopen. Log opnieuw in.' }, { status: 401 });
    }

    const currentEmail = (userData.user.email || '').trim().toLowerCase();
    const body = (await request.json().catch(() => ({}))) as {
      newEmail?: string;
      currentPassword?: string;
    };

    const newEmail = String(body.newEmail || '').trim().toLowerCase();
    const currentPassword = String(body.currentPassword || '');

    if (!newEmail || !newEmail.includes('@') || !newEmail.includes('.')) {
      return NextResponse.json(
        { error: 'Vul een geldig nieuw e-mailadres in.' },
        { status: 400 }
      );
    }

    if (!currentPassword) {
      return NextResponse.json(
        { error: 'Vul je huidige wachtwoord in ter bevestiging van de wijziging.' },
        { status: 400 }
      );
    }

    // Controleer het huidige wachtwoord van de gebruiker
    const anonSupabase = getServerAnonSupabase();
    if (anonSupabase && currentEmail) {
      const { error: verifyErr } = await anonSupabase.auth.signInWithPassword({
        email: currentEmail,
        password: currentPassword,
      });
      if (verifyErr) {
        return NextResponse.json(
          { error: 'Het ingevoerde huidige wachtwoord is onjuist.' },
          { status: 403 }
        );
      }
    }

    const result = await updateMemberAccountOnServer(adminSupabase, {
      userId: userData.user.id,
      oldEmail: currentEmail,
      newEmail,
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
