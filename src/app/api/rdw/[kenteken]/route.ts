import { NextResponse } from 'next/server';
import { cleanKenteken, formatKenteken, getTodayYyyyMmDd } from '@/utils/kenteken';
import {
  mapFullRdwVehicleToVolvoCar,
  RawRdwFuelRow,
  RawRdwFullVehicleRow,
} from '@/utils/rdwRegister';
import { getCompleteSurvivalRegister } from '@/data/rdwSurvivalRegister';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kenteken: string }> }
) {
  const { kenteken } = await params;
  const clean = cleanKenteken(kenteken);

  if (!clean || clean.length < 4) {
    return NextResponse.json({ error: 'Ongeldig kenteken opgegeven' }, { status: 400 });
  }

  const headers: Record<string, string> = {};
  if (process.env.RDW_APP_TOKEN) {
    headers['X-App-Token'] = process.env.RDW_APP_TOKEN;
  }

  try {
    const rdwVoertuigUrl = `https://opendata.rdw.nl/resource/m9d7-ebf2.json?kenteken=${clean}`;
    const rdwBrandstofUrl = `https://opendata.rdw.nl/resource/8ys7-d773.json?kenteken=${clean}`;

    const [voertuigRes, brandstofRes] = await Promise.all([
      fetch(rdwVoertuigUrl, { headers, next: { revalidate: 3600 } }),
      fetch(rdwBrandstofUrl, { headers, next: { revalidate: 3600 } }),
    ]);

    if (!voertuigRes.ok) {
      throw new Error(`RDW status ${voertuigRes.status}`);
    }

    const voertuigData = (await voertuigRes.json()) as RawRdwFullVehicleRow[];
    if (!voertuigData || voertuigData.length === 0) {
      return NextResponse.json(
        { error: `Geen RDW-gegevens gevonden voor kenteken ${formatKenteken(clean)}` },
        { status: 404 }
      );
    }

    const brandstofData: RawRdwFuelRow[] = brandstofRes.ok ? await brandstofRes.json() : [];
    const mapped = mapFullRdwVehicleToVolvoCar(
      voertuigData[0],
      brandstofData,
      getTodayYyyyMmDd()
    );

    if (!mapped.ok) {
      return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    }

    return NextResponse.json({
      bron: 'rdw_open_data',
      car: mapped.car,
    });
  } catch (err) {
    const fallback = getCompleteSurvivalRegister().find((c) => c.cleanKenteken === clean);
    if (fallback) {
      return NextResponse.json({
        bron: 'lokaal_fallback',
        car: fallback,
      });
    }

    console.error('Fout bij bevragen RDW API:', err);
    return NextResponse.json(
      { error: 'Fout bij communicatie met RDW voertuigregister' },
      { status: 502 }
    );
  }
}
