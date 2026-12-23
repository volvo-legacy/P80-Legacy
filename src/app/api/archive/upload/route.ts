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

export async function POST(request: NextRequest) {
  const supabase = getServerSupabase();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Cloud opslag is niet geconfigureerd.' },
      { status: 500 }
    );
  }

  const caller = await verifyArchiveCaller(request, supabase);
  if (!caller.authorized) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const rawKenteken = String(formData.get('kenteken') || 'archief');
    const cleanPlate = cleanKenteken(rawKenteken).toLowerCase() || 'archief';

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ error: 'Geen geldig afbeeldingsbestand ontvangen.' }, { status: 400 });
    }

    const mime = file.type || 'image/jpeg';
    if (!mime.startsWith('image/')) {
      return NextResponse.json({ error: 'Alleen afbeeldingsbestanden zijn toegestaan.' }, { status: 400 });
    }

    const ext =
      mime === 'image/png'
        ? 'png'
        : mime === 'image/webp'
        ? 'webp'
        : 'jpg';

    const filePath = `${cleanPlate}/${Date.now()}-${Math.random()
      .toString(36)
      .substring(2, 9)}.${ext}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { data, error } = await supabase.storage
      .from('p80-legacy-media')
      .upload(filePath, buffer, {
        contentType: mime,
        cacheControl: '3600',
        upsert: false,
      });

    if (error || !data?.path) {
      console.error('Server storage upload error:', error?.message);
      return NextResponse.json(
        { error: error?.message || 'Opslaan in mediabucket mislukt.' },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from('p80-legacy-media')
      .getPublicUrl(data.path);

    return NextResponse.json({
      ok: true,
      url: publicUrlData.publicUrl,
    });
  } catch (err) {
    console.error('Upload route error:', err);
    return NextResponse.json(
      { error: 'Fout bij verwerken van afbeeldingsupload.' },
      { status: 500 }
    );
  }
}
