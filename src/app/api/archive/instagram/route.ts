import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { cleanKenteken } from '@/utils/kenteken';
import { verifyArchiveCaller } from '@/lib/serverArchiveAuth';

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function extractInstagramShortcode(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (
      host !== 'instagram.com' &&
      host !== 'www.instagram.com' &&
      host !== 'instagr.am'
    ) {
      return null;
    }

    const match = parsed.pathname.match(
      /^(?:\/[A-Za-z0-9._-]+)?\/(?:p|reel|tv)\/([A-Za-z0-9_-]{5,25})/
    );
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

function isAllowedInstagramCdnHost(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return (
      h.endsWith('.cdninstagram.com') ||
      h === 'cdninstagram.com' ||
      h.endsWith('.fbcdn.net') ||
      h === 'fbcdn.net'
    );
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  const supabaseForAuth = getServerSupabase();
  if (supabaseForAuth) {
    const caller = await verifyArchiveCaller(request, supabaseForAuth);
    if (!caller.authorized) {
      return NextResponse.json({ error: 'Log eerst in om foto’s te importeren.' }, { status: 401 });
    }
  }

  try {
    const body = (await request.json()) as {
      instagramUrl?: string;
      kenteken?: string;
    };

    const shortcode = extractInstagramShortcode(String(body.instagramUrl || ''));
    if (!shortcode) {
      return NextResponse.json(
        {
          error:
            'Plak een geldige openbare Instagram-berichtlink (bijv. https://www.instagram.com/p/...).',
        },
        { status: 400 }
      );
    }

    const cleanPlate = cleanKenteken(String(body.kenteken || 'archief')).toLowerCase() || 'archief';

    let imageUrl = '';
    let username = '';

    // 1. Probeer eerst de hoge-resolutie embed-weergave van Instagram
    try {
      const embedRes = await fetch(
        `https://www.instagram.com/p/${encodeURIComponent(shortcode)}/embed/captioned/`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml',
          },
          cache: 'no-store',
        }
      );

      if (embedRes.ok) {
        const html = await embedRes.text();
        const imgMatch = html.match(/class="EmbeddedMediaImage"[^>]+src="([^"]+)"/);
        const userMatch = html.match(/class="UsernameText"[^>]*>([^<]+)</);
        if (imgMatch?.[1]) {
          imageUrl = decodeHtmlEntities(imgMatch[1]);
        }
        if (userMatch?.[1]) {
          username = userMatch[1].trim().replace(/^@/, '');
        }
      }
    } catch {
      // val terug op OpenGraph crawler-methode
    }

    // 2. Fallback: haal OpenGraph og:image op voor o.a. Reels of afwijkende post-layouts
    if (!imageUrl) {
      try {
        const ogRes = await fetch(
          `https://www.instagram.com/p/${encodeURIComponent(shortcode)}/`,
          {
            headers: {
              'User-Agent':
                'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
              Accept: 'text/html',
            },
            cache: 'no-store',
          }
        );

        if (ogRes.ok) {
          const ogHtml = await ogRes.text();
          const ogImgMatch = ogHtml.match(/property="og:image"\s+content="([^"]+)"/);
          const ogDescMatch = ogHtml.match(/name="description"\s+content="([^"]+)"/);
          if (ogImgMatch?.[1]) {
            imageUrl = decodeHtmlEntities(ogImgMatch[1]);
          }
          if (!username && ogDescMatch?.[1]) {
            const handleMatch = decodeHtmlEntities(ogDescMatch[1]).match(/-\s*([A-Za-z0-9._]+)\s+on\s+Instagram/i);
            if (handleMatch?.[1]) {
              username = handleMatch[1].trim();
            }
          }
        }
      } catch {
        // ignore
      }
    }

    if (!imageUrl || !isAllowedInstagramCdnHost(imageUrl)) {
      return NextResponse.json(
        {
          error:
            'Kon geen openbare foto vinden op deze Instagram-link. Controleer of het Instagram-account openbaar staat.',
        },
        { status: 422 }
      );
    }

    // 3. Download de afbeeldingsbytes en sla permanent op in Supabase Storage (zodat de link nooit verloopt)
    const imgRes = await fetch(imageUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
      },
      cache: 'no-store',
    });

    if (!imgRes.ok) {
      return NextResponse.json(
        { error: 'Kon de afbeelding niet downloaden van Instagram.' },
        { status: 502 }
      );
    }

    const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return NextResponse.json(
        { error: 'Geen geldige afbeelding gevonden op deze Instagram-post.' },
        { status: 422 }
      );
    }

    const arrayBuffer = await imgRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.byteLength > 12 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'Afbeelding is te groot (max. 12 MB).' },
        { status: 413 }
      );
    }

    const ext = contentType.includes('webp')
      ? 'webp'
      : contentType.includes('png')
      ? 'png'
      : 'jpg';

    const supabase = getServerSupabase();
    if (supabase) {
      const filePath = `${cleanPlate}/ig-${shortcode}-${Date.now()}.${ext}`;
      const { data, error } = await supabase.storage
        .from('p80-legacy-media')
        .upload(filePath, buffer, {
          contentType,
          cacheControl: '3600',
          upsert: false,
        });

      if (!error && data?.path) {
        const { data: publicUrlData } = supabase.storage
          .from('p80-legacy-media')
          .getPublicUrl(data.path);

        return NextResponse.json({
          ok: true,
          url: publicUrlData.publicUrl,
          username: username || undefined,
          shortcode,
        });
      }
    }

    // Lokale fallback zonder Supabase Storage
    const dataUrl = `data:${contentType};base64,${buffer.toString('base64')}`;
    return NextResponse.json({
      ok: true,
      url: dataUrl,
      username: username || undefined,
      shortcode,
    });
  } catch (err) {
    console.error('Instagram import error:', err);
    return NextResponse.json(
      { error: 'Er ging iets mis bij het ophalen van de Instagram-foto.' },
      { status: 500 }
    );
  }
}
