import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/utils/adminAuth';

const CONTACT_BUCKET = 'p80-contact-messages';
const RECIPIENT_EMAIL = process.env.CONTACT_RECIPIENT_EMAIL || 'info@p80legacy.nl';

export interface ContactReplyItem {
  repliedAt: string;
  subject: string;
  body: string;
  viaEmail: boolean;
  viaInApp: boolean;
}

export interface ContactMessageRecord {
  id: string;
  naam: string;
  email: string;
  bericht: string;
  createdAt: string;
  isOutgoing?: boolean;
  replies?: ContactReplyItem[];
}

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

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function ensurePrivateContactBucket(supabase: ReturnType<typeof getServerSupabase>) {
  if (!supabase) return;
  const { data: buckets } = await supabase.storage.listBuckets();
  const exists = (buckets || []).some((b) => b.name === CONTACT_BUCKET);
  if (!exists) {
    await supabase.storage.createBucket(CONTACT_BUCKET, {
      public: false,
      fileSizeLimit: 256 * 1024,
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      naam?: string;
      email?: string;
      bericht?: string;
      _honey?: string;
    };

    // Honeypot tegen geautomatiseerde spambots
    if (body._honey && body._honey.trim().length > 0) {
      return NextResponse.json({ ok: true, emailSentViaServer: true });
    }

    const naam = String(body.naam || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const bericht = String(body.bericht || '').trim();

    if (naam.length < 2 || naam.length > 120) {
      return NextResponse.json(
        { error: 'Vul een geldige naam in (minimaal 2 tekens).' },
        { status: 400 }
      );
    }

    if (!isValidEmail(email) || email.length > 180) {
      return NextResponse.json(
        { error: 'Vul een geldig e-mailadres in.' },
        { status: 400 }
      );
    }

    if (bericht.length < 5 || bericht.length > 5000) {
      return NextResponse.json(
        { error: 'Vul een bericht in van minimaal 5 tekens.' },
        { status: 400 }
      );
    }

    const record: ContactMessageRecord = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      naam,
      email,
      bericht,
      createdAt: new Date().toISOString(),
    };

    // 1. Sla veilig op in afgeschermde Supabase-opslag (zodat er nooit een bericht verloren gaat)
    const supabase = getServerSupabase();
    if (supabase) {
      try {
        await ensurePrivateContactBucket(supabase);
        const payloadBytes = new TextEncoder().encode(JSON.stringify(record, null, 2));
        await supabase.storage
          .from(CONTACT_BUCKET)
          .upload(`${record.id}.json`, payloadBytes, {
            contentType: 'application/json',
            upsert: true,
          });
      } catch (storageErr) {
        console.error('Contact storage backup error:', storageErr);
      }
    }

    // 2. Optionele directe server-verzending wanneer RESEND_API_KEY is geconfigureerd
    let emailSentViaServer = false;
    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      try {
        const resendFrom =
          process.env.RESEND_FROM_EMAIL?.trim() || 'P80 Legacy <noreply@p80legacy.nl>';
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: resendFrom,
            to: [RECIPIENT_EMAIL],
            reply_to: email,
            subject: `Nieuw bericht via P80 Legacy — ${naam}`,
            text: `Naam: ${naam}\nE-mailadres: ${email}\nDatum: ${new Date(record.createdAt).toLocaleString('nl-NL')}\n\nBericht:\n${bericht}`,
          }),
        });
        if (res.ok) {
          emailSentViaServer = true;
        }
      } catch (mailErr) {
        console.error('Resend mail error:', mailErr);
      }
    }

    return NextResponse.json({
      ok: true,
      id: record.id,
      emailSentViaServer,
    });
  } catch (err) {
    console.error('Contact POST error:', err);
    return NextResponse.json(
      { error: 'Er ging iets mis bij het verwerken van je bericht.' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!verifyAdminSessionToken(token)) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  const resendConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  const supabase = getServerSupabase();
  if (!supabase) {
    return NextResponse.json({ messages: [], resendConfigured });
  }

  try {
    await ensurePrivateContactBucket(supabase);
    const { data: files, error } = await supabase.storage.from(CONTACT_BUCKET).list('', {
      limit: 200,
      sortBy: { column: 'name', order: 'desc' },
    });

    if (error || !files) {
      return NextResponse.json({ messages: [], resendConfigured });
    }

    const jsonFiles = files.filter((f) => f.name.endsWith('.json'));
    const downloaded = await Promise.all(
      jsonFiles.map(async (f) => {
        const { data } = await supabase.storage.from(CONTACT_BUCKET).download(f.name);
        if (!data) return null;
        try {
          const text = await data.text();
          return JSON.parse(text) as ContactMessageRecord;
        } catch {
          return null;
        }
      })
    );

    const messages = downloaded
      .filter((m): m is ContactMessageRecord => m !== null)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return NextResponse.json({ messages, resendConfigured });
  } catch (err) {
    console.error('Contact GET error:', err);
    return NextResponse.json({ messages: [], resendConfigured });
  }
}

export async function DELETE(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!verifyAdminSessionToken(token)) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get('id')?.trim();
  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return NextResponse.json({ error: 'Ongeldig bericht-ID.' }, { status: 400 });
  }

  const supabase = getServerSupabase();
  if (!supabase) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const { error } = await supabase.storage.from(CONTACT_BUCKET).remove([`${id}.json`]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
