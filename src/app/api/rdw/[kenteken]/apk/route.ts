import { NextResponse } from 'next/server';
import { cleanKenteken } from '@/utils/kenteken';

interface RawRdwKeuringRow {
  kenteken: string;
  meld_datum_door_keuringsinstantie?: string;
  meld_tijd_door_keuringsinstantie?: string;
  soort_erkenning_omschrijving?: string;
  soort_melding_ki_omschrijving?: string;
  vervaldatum_keuring?: string;
}

interface RawRdwGebrekConstateringRow {
  meld_datum_door_keuringsinstantie?: string;
  meld_tijd_door_keuringsinstantie?: string;
  gebrek_identificatie?: string;
  aantal_gebreken_geconstateerd?: string;
}

interface RawRdwGebrekDefRow {
  gebrek_identificatie?: string;
  gebrek_omschrijving?: string;
}

export interface RdwApkInspectionItem {
  key: string;
  datumFormatted: string;
  datumRaw: string;
  vervaldatumFormatted: string;
  soortMelding: string;
  aandachtspunten: {
    code: string;
    omschrijving: string;
    aantal: number;
  }[];
}

function formatYyyyMmDd(raw?: string): string {
  if (!raw || raw.length !== 8) return raw || 'Onbekend';
  return `${raw.slice(6, 8)}-${raw.slice(4, 6)}-${raw.slice(0, 4)}`;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kenteken: string }> }
) {
  const { kenteken } = await params;
  const clean = cleanKenteken(kenteken);

  if (!clean || clean.length < 4 || clean.length > 8) {
    return NextResponse.json({ inspections: [] });
  }

  try {
    const appToken = process.env.RDW_APP_TOKEN;
    const headers: HeadersInit = appToken ? { 'X-App-Token': appToken } : {};

    const keuringenUrl = `https://opendata.rdw.nl/resource/sgfe-77wx.json?kenteken=${encodeURIComponent(
      clean
    )}&$order=meld_datum_door_keuringsinstantie%20DESC&$limit=15`;
    const gebrekenUrl = `https://opendata.rdw.nl/resource/a34c-vvps.json?kenteken=${encodeURIComponent(
      clean
    )}&$limit=60`;

    const [kRes, gRes] = await Promise.all([
      fetch(keuringenUrl, { headers, next: { revalidate: 3600 } }),
      fetch(gebrekenUrl, { headers, next: { revalidate: 3600 } }),
    ]);

    if (!kRes.ok) {
      return NextResponse.json({ inspections: [] });
    }

    const keuringRows = (await kRes.json()) as RawRdwKeuringRow[];
    if (!Array.isArray(keuringRows) || keuringRows.length === 0) {
      return NextResponse.json({ inspections: [] });
    }

    const gebrekRows: RawRdwGebrekConstateringRow[] = gRes.ok
      ? ((await gRes.json()) as RawRdwGebrekConstateringRow[])
      : [];

    // Haal Nederlandse omschrijvingen op voor gevonden gebrekcodes
    const uniqueCodes = Array.from(
      new Set(
        gebrekRows
          .map((g) => (g.gebrek_identificatie || '').trim())
          .filter((c) => /^[A-Za-z0-9]+$/.test(c))
      )
    );

    const descByCode = new Map<string, string>();
    if (uniqueCodes.length > 0) {
      const inList = uniqueCodes.map((c) => `'${c}'`).join(',');
      const defUrl = `https://opendata.rdw.nl/resource/hx2c-gt7k.json?$where=${encodeURIComponent(
        `gebrek_identificatie in(${inList})`
      )}&$limit=100`;
      const defRes = await fetch(defUrl, { headers, next: { revalidate: 86400 } });
      if (defRes.ok) {
        const defs = (await defRes.json()) as RawRdwGebrekDefRow[];
        for (const d of defs) {
          const code = (d.gebrek_identificatie || '').trim();
          const desc = (d.gebrek_omschrijving || '').trim();
          if (code && desc && !descByCode.has(code)) {
            descByCode.set(code, desc);
          }
        }
      }
    }

    const grouped = new Map<string, RdwApkInspectionItem>();
    for (const k of keuringRows) {
      const dRaw = (k.meld_datum_door_keuringsinstantie || '').trim();
      const tRaw = (k.meld_tijd_door_keuringsinstantie || '').trim();
      if (!dRaw) continue;
      const key = `${dRaw}-${tRaw}`;
      if (grouped.has(key)) continue;

      const matchedDefects = gebrekRows.filter(
        (g) =>
          (g.meld_datum_door_keuringsinstantie || '').trim() === dRaw &&
          (!tRaw || (g.meld_tijd_door_keuringsinstantie || '').trim() === tRaw)
      );

      grouped.set(key, {
        key,
        datumRaw: dRaw,
        datumFormatted: formatYyyyMmDd(dRaw),
        vervaldatumFormatted: k.vervaldatum_keuring
          ? formatYyyyMmDd(k.vervaldatum_keuring.trim())
          : '',
        soortMelding: k.soort_melding_ki_omschrijving || 'Periodieke APK-controle',
        aandachtspunten: matchedDefects.map((m) => {
          const code = (m.gebrek_identificatie || '').trim();
          return {
            code,
            omschrijving: descByCode.get(code) || `Aandachtspunt code ${code}`,
            aantal: parseInt(m.aantal_gebreken_geconstateerd || '1', 10) || 1,
          };
        }),
      });
    }

    const inspections = Array.from(grouped.values()).sort((a, b) =>
      b.datumRaw.localeCompare(a.datumRaw)
    );

    return NextResponse.json({ inspections });
  } catch {
    return NextResponse.json({ inspections: [] });
  }
}
