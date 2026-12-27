import { NextRequest, NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/utils/adminAuth';
import {
  encodeNotifPrefsIntoReadIds,
  extractNotifPrefsFromReadIds,
} from '@/lib/supabase';
import type { ContactMessageRecord, ContactReplyItem } from '@/app/api/contact/route';
import type { PersoonlijkBerichtItem } from '@/types/volvo';

const CONTACT_BUCKET = 'p80-contact-messages';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getServerAdminSupabase(): SupabaseClient | null {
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

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildEmailHtml(
  replyBody: string,
  originalMessage?: string
): string {
  const paragraphs = escapeHtml(replyBody)
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="margin:0 0 14px 0;line-height:1.6;color:#171717;font-size:15px;">${p.replace(
          /\n/g,
          '<br/>'
        )}</p>`
    )
    .join('');

  const quotedBlock = originalMessage
    ? `<div style="margin-top:28px;padding-top:16px;border-top:1px solid #e5e5e5;color:#737373;font-size:13px;line-height:1.5;">
        <div style="font-weight:600;margin-bottom:6px;">Oorspronkelijk bericht aan P80 Legacy:</div>
        <blockquote style="margin:0;padding-left:12px;border-left:2px solid #d4d4d4;white-space:pre-wrap;">${escapeHtml(
          originalMessage
        )}</blockquote>
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="nl">
<body style="margin:0;padding:24px;background-color:#fafafa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;padding:32px;">
    <div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#737373;margin-bottom:20px;font-weight:600;">
      P80 LEGACY · NEDERLANDS P80 REGISTER
    </div>
    ${paragraphs}
    <div style="margin-top:24px;padding-top:16px;border-top:1px solid #f0f0f0;font-size:13px;color:#525252;">
      Met vriendelijke groet,<br/>
      <strong style="color:#171717;">P80 Legacy Beheer</strong><br/>
      <a href="https://p80legacy.nl" style="color:#171717;text-decoration:underline;">https://p80legacy.nl</a> · info@p80legacy.nl
    </div>
    ${quotedBlock}
  </div>
</body>
</html>`;
}

export async function POST(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!verifyAdminSessionToken(token)) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  const supabase = getServerAdminSupabase();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase server-client niet geconfigureerd.' },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      messageId?: string;
      toEmail?: string;
      toName?: string;
      subject?: string;
      replyBody?: string;
      originalMessage?: string;
      sendEmail?: boolean;
      sendInApp?: boolean;
      targetUserId?: string;
    };

    const toEmail = String(body.toEmail || '').trim().toLowerCase();
    const toName = String(body.toName || '').trim() || 'Volvo-liefhebber';
    const subject = String(body.subject || 'Reactie van P80 Legacy').trim();
    const replyBody = String(body.replyBody || '').trim();
    const wantEmail = Boolean(body.sendEmail);
    const wantInApp = Boolean(body.sendInApp);

    if (!replyBody || replyBody.length < 2) {
      return NextResponse.json({ error: 'Typ eerst een bericht.' }, { status: 400 });
    }
    if (!wantEmail && !wantInApp) {
      return NextResponse.json(
        { error: 'Kies ten minste één verzendmethode (E-mail of P80-accountbericht).' },
        { status: 400 }
      );
    }

    let emailSent = false;
    let inAppSent = false;

    // 1. Verstuur officiële uitgaande e-mail vanaf P80 Legacy <info@p80legacy.nl> via Resend
    if (wantEmail) {
      if (!EMAIL_REGEX.test(toEmail)) {
        return NextResponse.json(
          { error: 'Geen geldig ontvanger e-mailadres opgegeven.' },
          { status: 400 }
        );
      }
      const resendKey = process.env.RESEND_API_KEY?.trim();
      if (!resendKey) {
        return NextResponse.json(
          {
            error:
              'RESEND_API_KEY is nog niet ingesteld in Vercel. Zet tijdelijk alleen het vinkje "Persoonlijk bericht in P80-account" aan of koppel eerst Resend.',
          },
          { status: 400 }
        );
      }

      const fromAddress =
        process.env.RESEND_FROM_EMAIL?.trim() || 'P80 Legacy <info@p80legacy.nl>';
      const plainText = body.originalMessage
        ? `${replyBody}\n\nMet vriendelijke groet,\nP80 Legacy Beheer\nhttps://p80legacy.nl\n\n---\nOorspronkelijk bericht:\n${body.originalMessage}`
        : `${replyBody}\n\nMet vriendelijke groet,\nP80 Legacy Beheer\nhttps://p80legacy.nl`;

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [toEmail],
          reply_to: 'info@p80legacy.nl',
          subject,
          text: plainText,
          html: buildEmailHtml(replyBody, body.originalMessage),
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { message?: string };
        return NextResponse.json(
          {
            error:
              errJson.message ||
              `E-mail verzenden via Resend mislukt (status ${res.status}). Controleer of domein p80legacy.nl geverifieerd is in Resend.`,
          },
          { status: 400 }
        );
      }
      emailSent = true;
    }

    // 2. Stuur 100% afgeschermd persoonlijk bericht naar het P80 Legacy-account van dit lid
    if (wantInApp) {
      let targetUid = String(body.targetUserId || '').trim();
      if (!targetUid && toEmail) {
        const { data: matchedProf } = await supabase
          .from('profiles')
          .select('id')
          .eq('email', toEmail)
          .maybeSingle();
        if (matchedProf?.id) targetUid = String(matchedProf.id);
      }

      if (!targetUid) {
        if (!emailSent) {
          return NextResponse.json(
            { error: 'Geen geregistreerd P80 Legacy-account gevonden voor deze afzender.' },
            { status: 404 }
          );
        }
      } else {
        const { data: profRow } = await supabase
          .from('profiles')
          .select('gelezen_melding_ids')
          .eq('id', targetUid)
          .maybeSingle();

        const extracted = extractNotifPrefsFromReadIds(profRow?.gelezen_melding_ids);
        const nowIso = new Date().toISOString();
        const newMsg: PersoonlijkBerichtItem = {
          id: `adm-${Date.now()}`,
          titel: subject || 'Bericht van P80 Legacy Beheer',
          bericht: replyBody,
          tijd: new Date().toLocaleDateString('nl-NL'),
          createdAt: nowIso,
        };

        const encoded = encodeNotifPrefsIntoReadIds(
          extracted.gelezenMeldingIds,
          extracted.meldingVoorkeuren,
          [newMsg, ...extracted.persoonlijkeBerichten]
        );

        const { error: upErr } = await supabase
          .from('profiles')
          .update({ gelezen_melding_ids: encoded })
          .eq('id', targetUid);

        if (!upErr) {
          inAppSent = true;
        }
      }
    }

    // 3. Bewaar het verzonden antwoord in `p80-contact-messages` zodat je in /admin de historie ziet
    const nowIso = new Date().toISOString();
    const replyEntry: ContactReplyItem = {
      repliedAt: nowIso,
      subject,
      body: replyBody,
      viaEmail: emailSent,
      viaInApp: inAppSent,
    };

    try {
      const { data: buckets } = await supabase.storage.listBuckets();
      if (!(buckets || []).some((b) => b.name === CONTACT_BUCKET)) {
        await supabase.storage.createBucket(CONTACT_BUCKET, {
          public: false,
          fileSizeLimit: 512 * 1024,
        });
      }

      if (body.messageId && /^[a-zA-Z0-9_-]+$/.test(body.messageId)) {
        const filename = `${body.messageId}.json`;
        const { data: existingBlob } = await supabase.storage
          .from(CONTACT_BUCKET)
          .download(filename);
        if (existingBlob) {
          const parsed = JSON.parse(await existingBlob.text()) as ContactMessageRecord;
          parsed.replies = [...(parsed.replies || []), replyEntry];
          const bytes = new TextEncoder().encode(JSON.stringify(parsed, null, 2));
          await supabase.storage.from(CONTACT_BUCKET).upload(filename, bytes, {
            contentType: 'application/json',
            upsert: true,
          });
        }
      } else {
        const outId = `msg-${Date.now()}-out`;
        const outgoingRecord: ContactMessageRecord = {
          id: outId,
          naam: toName,
          email: toEmail || '(P80-accountbericht)',
          bericht: `(Uitgaand bericht opgesteld vanuit Beheer: "${subject}")`,
          createdAt: nowIso,
          isOutgoing: true,
          replies: [replyEntry],
        };
        const bytes = new TextEncoder().encode(JSON.stringify(outgoingRecord, null, 2));
        await supabase.storage.from(CONTACT_BUCKET).upload(`${outId}.json`, bytes, {
          contentType: 'application/json',
          upsert: true,
        });
      }
    } catch (logErr) {
      console.error('Contact reply log error:', logErr);
    }

    return NextResponse.json({
      ok: true,
      emailSent,
      inAppSent,
      reply: replyEntry,
    });
  } catch (err) {
    console.error('Admin reply POST error:', err);
    return NextResponse.json(
      { error: 'Er ging iets mis bij het versturen van je antwoord.' },
      { status: 500 }
    );
  }
}
