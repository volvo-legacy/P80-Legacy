import { cache } from 'react';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';
import { normalizeColorDisplayLabel } from '@/data/p80Colors';
import { getTodayYyyyMmDd } from '@/utils/kenteken';
import {
  mapFullRdwVehicleToVolvoCar,
  RawRdwFullVehicleRow,
  RawRdwFuelRow,
} from '@/utils/rdwRegister';

export interface ServerCarPreviewInfo {
  cleanKenteken: string;
  kenteken: string;
  model: string;
  uitvoering: string;
  bouwjaar?: number;
  kleur?: string;
  kleurHex?: string;
  apkStatus?: string;
  heroPhotoUrl?: string;
}

export const getServerCarPreview = cache(
  async (rawKenteken: string): Promise<ServerCarPreviewInfo | null> => {
    const clean = cleanKenteken(rawKenteken);
    if (!clean || clean.length < 4 || clean.length > 8) return null;

    const formatted = formatKenteken(clean);
    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const sbKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    let heroPhotoUrl: string | undefined;

    // 1. Controleer Supabase archief (inclusief geüploade foto's met publieke https:// URL)
    if (sbUrl && sbKey) {
      try {
        const headers = {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
        };

        const [carRes, photoRes] = await Promise.all([
          fetch(
            `${sbUrl}/rest/v1/cars?clean_kenteken=eq.${encodeURIComponent(clean)}&select=kenteken,model,uitvoering,bouwjaar,kleur,kleurcode,p80_kleur_code,apk_status,hero_image&limit=1`,
            { headers, next: { revalidate: 300 } }
          ),
          fetch(
            `${sbUrl}/rest/v1/photos?clean_kenteken=eq.${encodeURIComponent(clean)}&select=url&order=created_at.desc&limit=5`,
            { headers, next: { revalidate: 300 } }
          ),
        ]);

        if (photoRes.ok) {
          const photoRows = (await photoRes.json()) as { url?: string }[];
          const publicPhoto = photoRows.find((p) => p.url && p.url.startsWith('https://'));
          if (publicPhoto?.url) {
            heroPhotoUrl = publicPhoto.url;
          }
        }

        if (carRes.ok) {
          const carRows = (await carRes.json()) as {
            kenteken?: string;
            model?: string;
            uitvoering?: string;
            bouwjaar?: number;
            kleur?: string;
            kleurcode?: string;
            p80_kleur_code?: string;
            apk_status?: string;
            hero_image?: string;
          }[];

          if (carRows.length > 0) {
            const c = carRows[0];
            if (!heroPhotoUrl && c.hero_image && c.hero_image.startsWith('https://')) {
              heroPhotoUrl = c.hero_image;
            }
            return {
              cleanKenteken: clean,
              kenteken: c.kenteken || formatted,
              model: c.model || 'P80',
              uitvoering: c.uitvoering || '',
              bouwjaar: c.bouwjaar,
              kleur: normalizeColorDisplayLabel(c.kleur, c.p80_kleur_code),
              kleurHex: c.kleurcode || '#94A3B8',
              apkStatus: c.apk_status,
              heroPhotoUrl,
            };
          }
        }
      } catch {
        // Fallback naar RDW
      }
    }

    // 2. Fallback: raadpleeg live RDW Open Data
    try {
      const rdwVoertuigUrl = `https://opendata.rdw.nl/resource/m9d7-ebf2.json?kenteken=${encodeURIComponent(clean)}`;
      const rdwBrandstofUrl = `https://opendata.rdw.nl/resource/8ys7-d773.json?kenteken=${encodeURIComponent(clean)}`;

      const [vRes, fRes] = await Promise.all([
        fetch(rdwVoertuigUrl, { next: { revalidate: 3600 } }),
        fetch(rdwBrandstofUrl, { next: { revalidate: 3600 } }),
      ]);

      if (vRes.ok) {
        const vList = (await vRes.json()) as RawRdwFullVehicleRow[];
        const fList = fRes.ok ? ((await fRes.json()) as RawRdwFuelRow[]) : [];
        if (vList.length > 0) {
          const mapped = mapFullRdwVehicleToVolvoCar(vList[0], fList, getTodayYyyyMmDd());
          if (mapped.ok) {
            return {
              cleanKenteken: clean,
              kenteken: mapped.car.kenteken,
              model: mapped.car.model,
              uitvoering: mapped.car.uitvoering,
              bouwjaar: mapped.car.bouwjaar,
              kleur: mapped.car.kleur,
              kleurHex: mapped.car.kleurcode || '#94A3B8',
              apkStatus: mapped.car.apkStatus,
              heroPhotoUrl,
            };
          }
        }
      }
    } catch {
      // ignore
    }

    return null;
  }
);
