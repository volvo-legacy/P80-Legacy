import { NextRequest, NextResponse } from 'next/server';
import { getTodayYyyyMmDd } from '@/utils/kenteken';
import {
  buildRdwRegisterOrderClause,
  buildRdwRegisterWhereClause,
  mapLocalCarToRegisterVehicle,
  mapRdwRowToRegisterVehicle,
  matchesRegisterFilters,
  RawSocrataVehicleRow,
} from '@/utils/rdwRegister';
import { getCompleteSurvivalRegister } from '@/data/rdwSurvivalRegister';
import { RdwRegisterFilters, RdwRegisterResponse } from '@/types/volvo';

const RDW_ENDPOINT = 'https://opendata.rdw.nl/resource/m9d7-ebf2.json';

const SELECT_FIELDS = [
  'kenteken',
  'merk',
  'handelsbenaming',
  'inrichting',
  'eerste_kleur',
  'cilinderinhoud',
  'aantal_cilinders',
  'datum_eerste_toelating',
  'datum_eerste_tenaamstelling_in_nederland',
  'vervaldatum_apk',
].join(',');

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;

  const filters: RdwRegisterFilters = {
    q: sp.get('q') || '',
    model: sp.get('model') || 'ALL',
    carrosserie: sp.get('carrosserie') || 'ALL',
    apk: sp.get('apk') || 'ALL',
    kleur: sp.get('kleur') || 'ALL',
    motor: sp.get('motor') || 'ALL',
    bouwjaarVan: sp.get('bouwjaarVan') || '',
    bouwjaarTot: sp.get('bouwjaarTot') || '',
    herkomst: sp.get('herkomst') || 'ALL',
    sort: sp.get('sort') || 'bouwjaar_asc',
  };

  const page = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1);
  const limit = Math.min(100, Math.max(10, parseInt(sp.get('limit') || '50', 10) || 50));
  const offset = (page - 1) * limit;

  const todayStr = getTodayYyyyMmDd();
  const todayInt = parseInt(todayStr, 10);

  const headers: Record<string, string> = {};
  if (process.env.RDW_APP_TOKEN) {
    headers['X-App-Token'] = process.env.RDW_APP_TOKEN;
  }

  try {
    const whereClause = buildRdwRegisterWhereClause(filters, todayStr);
    const orderClause = buildRdwRegisterOrderClause(filters.sort);

    // Voor APK-telling binnen de huidige zoekopdracht (los van eventueel apk-filter)
    const whereWithApk =
      filters.apk === 'ZONDER_APK'
        ? null
        : filters.apk === 'MET_APK'
        ? whereClause
        : `${whereClause} and vervaldatum_apk >= ${todayInt}`;

    const rowsUrl = `${RDW_ENDPOINT}?$select=${encodeURIComponent(SELECT_FIELDS)}&$where=${encodeURIComponent(whereClause)}&$order=${encodeURIComponent(orderClause)}&$limit=${limit}&$offset=${offset}`;
    const countUrl = `${RDW_ENDPOINT}?$select=count(*)&$where=${encodeURIComponent(whereClause)}`;

    const requests: Promise<Response>[] = [
      fetch(rowsUrl, { headers }),
      fetch(countUrl, { headers }),
    ];

    if (whereWithApk && whereWithApk !== whereClause) {
      const apkCountUrl = `${RDW_ENDPOINT}?$select=count(*)&$where=${encodeURIComponent(whereWithApk)}`;
      requests.push(fetch(apkCountUrl, { headers }));
    }

    const responses = await Promise.all(requests);
    const [rowsRes, countRes, apkCountRes] = responses;

    if (!rowsRes.ok || !countRes.ok) {
      throw new Error(`RDW status ${rowsRes.status}`);
    }

    const [rawRows, countData, apkCountData] = await Promise.all([
      rowsRes.json() as Promise<RawSocrataVehicleRow[]>,
      countRes.json() as Promise<{ count?: string }[]>,
      apkCountRes && apkCountRes.ok
        ? (apkCountRes.json() as Promise<{ count?: string }[]>)
        : Promise.resolve(null),
    ]);

    const totaal = parseInt(countData[0]?.count || '0', 10);
    let metApk = 0;
    if (filters.apk === 'MET_APK') {
      metApk = totaal;
    } else if (filters.apk === 'ZONDER_APK') {
      metApk = 0;
    } else if (apkCountData) {
      metApk = parseInt(apkCountData[0]?.count || '0', 10);
    }

    const zonderApk = Math.max(0, totaal - metApk);
    const vehicles = rawRows.map((r) => mapRdwRowToRegisterVehicle(r, todayStr));

    const payload: RdwRegisterResponse = {
      bron: 'rdw_live',
      totaal,
      metApk,
      zonderApk,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(totaal / limit)),
      vehicles,
    };

    return NextResponse.json(payload);
  } catch {
    // Nette lokale fallback indien RDW Open Data tijdelijk onbereikbaar is
    const allLocal = getCompleteSurvivalRegister()
      .map(mapLocalCarToRegisterVehicle)
      .filter((v) => matchesRegisterFilters(v, filters));

    const totaal = allLocal.length;
    const metApk = allLocal.filter((v) => v.apkIsGeldig).length;
    const zonderApk = totaal - metApk;
    const paged = allLocal.slice(offset, offset + limit);

    const fallbackPayload: RdwRegisterResponse = {
      bron: 'lokaal_fallback',
      totaal,
      metApk,
      zonderApk,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(totaal / limit)),
      vehicles: paged,
    };

    return NextResponse.json(fallbackPayload);
  }
}
