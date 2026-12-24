import { MetadataRoute } from 'next';
import { cacheLife } from 'next/cache';
import { getCompleteSurvivalRegister } from '@/data/rdwSurvivalRegister';
import { cleanKenteken } from '@/utils/kenteken';
import { validateP80Platform } from '@/utils/rdwRegister';
import { VolvoModel } from '@/types/volvo';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  'use cache';
  cacheLife('hours');
  const baseUrl = 'https://p80legacy.nl';
  const now = new Date();

  // 1. Hoofdpagina's
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/register`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/zoeken`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/tips`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ];

  // 2. Verzamel actieve community-auto's live uit Supabase + vaste registerauto's
  const plateLastMod = new Map<string, Date>();

  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (sbUrl && sbKey) {
    try {
      const res = await fetch(
        `${sbUrl}/rest/v1/cars?select=clean_kenteken,model,bouwjaar,rdw_gegevens,updated_at&limit=2000`,
        {
          headers: {
            apikey: sbKey,
            Authorization: `Bearer ${sbKey}`,
          },
        }
      );
      if (res.ok) {
        const rows = (await res.json()) as {
          clean_kenteken?: string;
          model?: string;
          bouwjaar?: number;
          rdw_gegevens?: { datumEersteToelating?: string; wielbasis?: number };
          updated_at?: string;
        }[];
        for (const r of rows) {
          const ck = cleanKenteken(r.clean_kenteken || '');
          if (!ck) continue;
          const isP80 = validateP80Platform({
            cleanKenteken: ck,
            model: ((r.model || '850') as VolvoModel) || '850',
            bouwjaar: r.bouwjaar,
            datumEersteToelating: r.rdw_gegevens?.datumEersteToelating,
            wielbasis: r.rdw_gegevens?.wielbasis,
          }).valid;
          if (isP80) {
            plateLastMod.set(ck, r.updated_at ? new Date(r.updated_at) : now);
          }
        }
      }
    } catch {
      // Fallback naar lokale lijst bij netwerkonderbreking
    }
  }

  for (const car of getCompleteSurvivalRegister()) {
    if (!plateLastMod.has(car.cleanKenteken)) {
      plateLastMod.set(car.cleanKenteken, now);
    }
  }

  const carRoutes: MetadataRoute.Sitemap = Array.from(plateLastMod.entries()).map(
    ([ck, modDate]) => ({
      url: `${baseUrl}/auto/${ck}`,
      lastModified: modDate,
      changeFrequency: 'weekly',
      priority: 0.85,
    })
  );

  return [...staticRoutes, ...carRoutes];
}
