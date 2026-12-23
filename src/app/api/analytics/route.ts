import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/utils/adminAuth';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';

const ANALYTICS_BUCKET = 'p80-analytics';
const BOT_REGEX =
  /bot|crawler|spider|crawling|facebookexternalhit|whatsapp|telegrambot|discordbot|slurp|bingpreview|headlesschrome|lighthouse|internet\.nl/i;

interface DailyStatsFile {
  date: string;
  views: number;
  visitors: string[];
  pages: Record<string, number>;
  plates: Record<string, number>;
  referrers: Record<string, number>;
  updatedAt: string;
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

let bucketChecked = false;
async function ensureAnalyticsBucket(supabase: NonNullable<ReturnType<typeof getServerSupabase>>) {
  if (bucketChecked) return;
  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    const exists = (buckets || []).some((b) => b.name === ANALYTICS_BUCKET);
    if (!exists) {
      await supabase.storage.createBucket(ANALYTICS_BUCKET, {
        public: false,
        fileSizeLimit: 5 * 1024 * 1024,
      });
    }
    bucketChecked = true;
  } catch {
    // ignore
  }
}

function getAmsterdamDateStr(d = new Date()): string {
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Europe/Amsterdam',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function classifyReferrer(rawRef?: string | null, rawQuery?: string | null, ua = ''): string {
  const q = (rawQuery || '').toLowerCase();
  if (q.includes('fbclid=') || q.includes('utm_source=facebook') || q.includes('utm_source=fb')) {
    return 'Facebook';
  }
  if (q.includes('igsh=') || q.includes('utm_source=instagram') || q.includes('utm_source=ig')) {
    return 'Instagram';
  }
  if (q.includes('gclid=') || q.includes('utm_source=google')) {
    return 'Google';
  }
  if (q.includes('utm_source=whatsapp')) {
    return 'WhatsApp';
  }

  if (rawRef) {
    try {
      const u = new URL(rawRef);
      const h = u.hostname.toLowerCase().replace(/^www\./, '');
      if (!h || h === 'p80legacy.nl') return 'Direct / Intern';
      if (
        h.includes('facebook.com') ||
        h.includes('fb.com') ||
        h === 'm.facebook.com' ||
        h === 'l.facebook.com'
      ) {
        return 'Facebook';
      }
      if (h.includes('instagram.com')) return 'Instagram';
      if (h.includes('google.')) return 'Google';
      if (h.includes('bing.com') || h.includes('duckduckgo.com')) return 'Zoekmachine (Bing/DDG)';
      if (h.includes('whatsapp.com')) return 'WhatsApp';
      if (h.includes('volvo850forum') || h.includes('volvo-forum') || h.includes('volvoforum')) {
        return 'Volvo Forum';
      }
      return h;
    } catch {
      // val terug op UA/direct
    }
  }

  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook';
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/WhatsApp/i.test(ua)) return 'WhatsApp';

  return 'Direct / Onbekend';
}

// Serialiseer schrijfoperaties binnen dezelfde serverless instance zodat gelijktijdige bezoeken niet botsen
let writeChain: Promise<void> = Promise.resolve();

export async function POST(request: NextRequest) {
  try {
    const ua = request.headers.get('user-agent') || '';
    if (!ua || BOT_REGEX.test(ua)) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const purpose = request.headers.get('purpose') || request.headers.get('sec-purpose') || '';
    if (purpose.includes('prefetch')) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const body = (await request.json().catch(() => ({}))) as {
      path?: string;
      referrer?: string;
      query?: string;
      isEntry?: boolean;
    };

    const rawPath = String(body.path || '/').split('?')[0].trim() || '/';
    if (rawPath.startsWith('/admin') || rawPath.startsWith('/api/')) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const supabase = getServerSupabase();
    if (!supabase) {
      return NextResponse.json({ ok: true });
    }

    const today = getAmsterdamDateStr();
    const forwardedFor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
    const salt = process.env.ADMIN_PASSWORD || 'p80-avg-daily-salt';
    // AVG-proof daghash: nooit IP-adres opslaan, enkel niet-herleidbare daggroepering
    const visitorHash = createHash('sha256')
      .update(`${today}:${forwardedFor}:${ua}:${salt}`)
      .digest('hex')
      .slice(0, 12);

    const autoMatch = rawPath.match(/^\/auto\/([A-Za-z0-9-]+)/);
    const cleanPlate = autoMatch ? cleanKenteken(autoMatch[1]) : '';
    const trackEntrySource = body.isEntry !== false;
    const refSource = trackEntrySource ? classifyReferrer(body.referrer, body.query, ua) : 'Direct / Intern';

    writeChain = writeChain
      .then(async () => {
        await ensureAnalyticsBucket(supabase);
        const filename = `stats-${today}.json`;

        let current: DailyStatsFile = {
          date: today,
          views: 0,
          visitors: [],
          pages: {},
          plates: {},
          referrers: {},
          updatedAt: new Date().toISOString(),
        };

        const { data: existingBlob } = await supabase.storage
          .from(ANALYTICS_BUCKET)
          .download(filename);

        if (existingBlob) {
          try {
            const parsed = JSON.parse(await existingBlob.text()) as DailyStatsFile;
            if (parsed && parsed.date === today) {
              current = parsed;
            }
          } catch {
            // start vers bestand indien corrupt
          }
        }

        current.views += 1;
        if (!current.visitors.includes(visitorHash) && current.visitors.length < 50000) {
          current.visitors.push(visitorHash);
        }

        const normPage = cleanPlate ? `/auto/${cleanPlate}` : rawPath;
        current.pages[normPage] = (current.pages[normPage] || 0) + 1;

        if (cleanPlate && cleanPlate.length >= 4 && cleanPlate.length <= 8) {
          current.plates[cleanPlate] = (current.plates[cleanPlate] || 0) + 1;
        }

        if (refSource !== 'Direct / Intern') {
          current.referrers[refSource] = (current.referrers[refSource] || 0) + 1;
        }

        current.updatedAt = new Date().toISOString();

        const bytes = new TextEncoder().encode(JSON.stringify(current));
        await supabase.storage.from(ANALYTICS_BUCKET).upload(filename, bytes, {
          contentType: 'application/json',
          upsert: true,
        });
      })
      .catch((err) => {
        console.error('Analytics write error:', err);
      });

    await writeChain;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}

export async function GET(request: NextRequest) {
  const adminToken = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!verifyAdminSessionToken(adminToken)) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  const supabase = getServerSupabase();
  if (!supabase) {
    return NextResponse.json({
      today: { views: 0, uniques: 0 },
      last7Days: { views: 0, uniques: 0 },
      last30Days: { views: 0, uniques: 0 },
      dailySeries: [],
      topPlates: [],
      topPages: [],
      topReferrers: [],
    });
  }

  try {
    await ensureAnalyticsBucket(supabase);
    const { data: files } = await supabase.storage.from(ANALYTICS_BUCKET).list('', {
      limit: 35,
      sortBy: { column: 'name', order: 'desc' },
    });

    const statFiles = (files || [])
      .filter((f) => /^stats-\d{4}-\d{2}-\d{2}\.json$/.test(f.name))
      .slice(0, 30);

    const downloaded = await Promise.all(
      statFiles.map(async (f) => {
        const { data } = await supabase.storage.from(ANALYTICS_BUCKET).download(f.name);
        if (!data) return null;
        try {
          return JSON.parse(await data.text()) as DailyStatsFile;
        } catch {
          return null;
        }
      })
    );

    const validDays = downloaded
      .filter((d): d is DailyStatsFile => d !== null)
      .sort((a, b) => b.date.localeCompare(a.date));

    const todayStr = getAmsterdamDateStr();
    const date7Ago = getAmsterdamDateStr(new Date(Date.now() - 6 * 86400_000));

    let todayViews = 0;
    let todayUniques = 0;
    let views7 = 0;
    let uniques7 = 0;
    let views30 = 0;
    let uniques30 = 0;

    const plateTotals: Record<string, number> = {};
    const pageTotals: Record<string, number> = {};
    const refTotals: Record<string, number> = {};

    for (const day of validDays) {
      const dayUniques = Array.isArray(day.visitors) ? day.visitors.length : 0;
      views30 += day.views || 0;
      uniques30 += dayUniques;

      if (day.date === todayStr) {
        todayViews = day.views || 0;
        todayUniques = dayUniques;
      }
      if (day.date >= date7Ago) {
        views7 += day.views || 0;
        uniques7 += dayUniques;
      }

      for (const [plate, cnt] of Object.entries(day.plates || {})) {
        plateTotals[plate] = (plateTotals[plate] || 0) + cnt;
      }
      for (const [pg, cnt] of Object.entries(day.pages || {})) {
        pageTotals[pg] = (pageTotals[pg] || 0) + cnt;
      }
      for (const [rf, cnt] of Object.entries(day.referrers || {})) {
        refTotals[rf] = (refTotals[rf] || 0) + cnt;
      }
    }

    // Bouw een nette 14-daagse reeks (ook voor dagen met 0 bezoekers)
    const byDate = new Map(validDays.map((d) => [d.date, d]));
    const dailySeries = [];
    for (let i = 13; i >= 0; i--) {
      const ds = getAmsterdamDateStr(new Date(Date.now() - i * 86400_000));
      const found = byDate.get(ds);
      dailySeries.push({
        date: ds,
        views: found?.views || 0,
        uniques: found?.visitors?.length || 0,
      });
    }

    const topPlates = Object.entries(plateTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([clean, views]) => ({
        cleanKenteken: clean,
        kenteken: formatKenteken(clean),
        views,
      }));

    const topPages = Object.entries(pageTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([path, views]) => ({ path, views }));

    const topReferrers = Object.entries(refTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([source, views]) => ({ source, views }));

    return NextResponse.json({
      today: { views: todayViews, uniques: todayUniques },
      last7Days: { views: views7, uniques: uniques7 },
      last30Days: { views: views30, uniques: uniques30 },
      dailySeries,
      topPlates,
      topPages,
      topReferrers,
    });
  } catch (err) {
    console.error('Analytics GET error:', err);
    return NextResponse.json({ error: 'Kon bezoekersstatistieken niet laden.' }, { status: 500 });
  }
}
