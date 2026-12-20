import { NextRequest, NextResponse } from 'next/server';
import {
  mapLocalCarToRegisterVehicle,
  queryRegisterVehiclesInMemory,
} from '@/utils/rdwRegister';
import { getCompleteSurvivalRegister } from '@/data/rdwSurvivalRegister';
import { getCachedRdwP80Vehicles } from '@/lib/rdwRegisterCache';
import { RdwRegisterFilters, RdwRegisterResponse } from '@/types/volvo';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;

  const rawExclude = sp.get('exclude') || '';
  const excludePlates = rawExclude
    ? rawExclude
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  const hasOnlyPlatesParam = sp.has('onlyPlates');
  const rawOnlyPlates = sp.get('onlyPlates') || '';
  const onlyPlates = hasOnlyPlatesParam
    ? rawOnlyPlates
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  const filters: RdwRegisterFilters = {
    q: sp.get('q') || '',
    model: sp.get('model') || 'ALL',
    carrosserie: sp.get('carrosserie') || 'ALL',
    apk: sp.get('apk') || 'ALL',
    kleur: sp.get('kleur') || 'ALL',
    motor: sp.get('motor') || 'ALL',
    transmissie: sp.get('transmissie') || 'ALL',
    editie: sp.get('editie') || 'ALL',
    bouwjaarVan: sp.get('bouwjaarVan') || '',
    bouwjaarTot: sp.get('bouwjaarTot') || '',
    herkomst: sp.get('herkomst') || 'ALL',
    sort: sp.get('sort') || 'bouwjaar_asc',
    excludePlates,
    onlyPlates,
  };

  const isExport = sp.get('export') === 'all';
  const page = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1);
  const limit = isExport
    ? 15000
    : Math.min(100, Math.max(10, parseInt(sp.get('limit') || '50', 10) || 50));
  const offset = isExport ? 0 : (page - 1) * limit;

  try {
    const allVehicles = await getCachedRdwP80Vehicles();
    const { matched, totaal, metApk, zonderApk } = queryRegisterVehiclesInMemory(
      allVehicles,
      filters
    );

    const payload: RdwRegisterResponse = {
      bron: 'rdw_live',
      totaal,
      metApk,
      zonderApk,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(totaal / limit)),
      vehicles: matched.slice(offset, offset + limit),
    };

    return NextResponse.json(payload);
  } catch {
    const allLocal = getCompleteSurvivalRegister().map(mapLocalCarToRegisterVehicle);
    const { matched, totaal, metApk, zonderApk } = queryRegisterVehiclesInMemory(allLocal, filters);

    const fallbackPayload: RdwRegisterResponse = {
      bron: 'lokaal_fallback',
      totaal,
      metApk,
      zonderApk,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(totaal / limit)),
      vehicles: matched.slice(offset, offset + limit),
    };

    return NextResponse.json(fallbackPayload);
  }
}
