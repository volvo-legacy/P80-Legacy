import { NextResponse } from 'next/server';
import { RdwP80Stats, RdwKleurStat, RdwColor, VolvoModel } from '@/types/volvo';
import { RDW_KLEUREN, getP80ColorsForRdw } from '@/data/p80Colors';
import { getCachedRdwP80Vehicles } from '@/lib/rdwRegisterCache';

const PRIMARY_RDW_COLORS: RdwColor[] = [
  'GRIJS',
  'BLAUW',
  'ZWART',
  'GROEN',
  'ROOD',
  'WIT',
  'SAFFRAAN',
  'GEEL',
  'BRUIN',
  'BEIGE',
  'PAARS',
  'ORANJE',
];

const FALLBACK_KLEUREN: RdwKleurStat[] = PRIMARY_RDW_COLORS.map((c) => ({
  rdwKleur: c,
  naam: RDW_KLEUREN[c].label,
  hex: RDW_KLEUREN[c].representativeHex,
  totaal: 0,
  metApk: 0,
  zonderApk: 0,
  percentage: 0,
  p80Kleuren: getP80ColorsForRdw(c),
}));

export async function GET() {
  const fallbackStats: RdwP80Stats = {
    peildatum: 'Vandaag (RDW Open Data)',
    totaalGeregistreerd: 10607,
    totaalMetApk: 6910,
    totaalZonderApk: 3697,
    overlevingsPercentage: 65,
    modellen: [
      { model: '850', totaal: 2940, metApk: 1852, zonderApk: 1088, percentage: 63 },
      { model: 'S70', totaal: 1052, metApk: 708, zonderApk: 344, percentage: 67 },
      { model: 'V70', totaal: 4677, metApk: 3160, zonderApk: 1517, percentage: 68 },
      { model: 'C70', totaal: 1938, metApk: 1190, zonderApk: 748, percentage: 61 },
    ],
    specialeVersies: [
      { naam: 'Volvo V70 R (AWD / FWD)', code: 'V70 R', totaal: 68, metApk: 52, percentage: 76 },
      { naam: 'Volvo 850 T-5R (T-Gul)', code: 'T-5R', totaal: 399, metApk: 257, percentage: 64 },
      { naam: 'Volvo 850 R', code: '850 R', totaal: 171, metApk: 114, percentage: 67 },
      {
        naam: 'Volvo V70 XC (Cross Country AWD)',
        code: 'V70 XC',
        totaal: 195,
        metApk: 132,
        percentage: 68,
      },
    ],
    kleuren: FALLBACK_KLEUREN,
  };

  try {
    const vehicles = await getCachedRdwP80Vehicles();

    const modelCounts: Record<VolvoModel, { totaal: number; metApk: number }> = {
      '850': { totaal: 0, metApk: 0 },
      S70: { totaal: 0, metApk: 0 },
      V70: { totaal: 0, metApk: 0 },
      C70: { totaal: 0, metApk: 0 },
    };

    const colorCounts: Record<string, { totaal: number; metApk: number }> = {};
    let v70rTotal = 0,
      v70rApk = 0;
    let t5rTotal = 0,
      t5rApk = 0;
    let r850Total = 0,
      r850Apk = 0;
    let v70xcTotal = 0,
      v70xcApk = 0;

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const mc = modelCounts[v.model];
      if (mc) {
        mc.totaal += 1;
        if (v.apkIsGeldig) mc.metApk += 1;
      }

      const ck = v.eersteKleur || 'DIVERSEN';
      if (!colorCounts[ck]) colorCounts[ck] = { totaal: 0, metApk: 0 };
      colorCounts[ck].totaal += 1;
      if (v.apkIsGeldig) colorCounts[ck].metApk += 1;

      const hb = v.handelsbenaming.toUpperCase();
      const ml = v.motorLabel.toUpperCase();
      if (
        v.model === 'V70' &&
        (hb.includes('V70 R') || hb.includes('V70R') || /\b2\.[034]\s+R\b/.test(ml))
      ) {
        v70rTotal += 1;
        if (v.apkIsGeldig) v70rApk += 1;
      }
      if (
        v.model === '850' &&
        (/(?:^|[\s0-9\-])T[\s\-]*5[\s\-]*R\b/.test(hb) || ml.includes('T-5R'))
      ) {
        t5rTotal += 1;
        if (v.apkIsGeldig) t5rApk += 1;
      }
      if (
        v.model === '850' &&
        (hb.includes('850 R') || hb.includes('850R') || /\b2\.[03]\s+R\b/.test(ml))
      ) {
        r850Total += 1;
        if (v.apkIsGeldig) r850Apk += 1;
      }
      if (
        v.model === 'V70' &&
        (hb.includes('XC') || hb.includes('CROSS COUNTRY') || ml.includes('XC'))
      ) {
        v70xcTotal += 1;
        if (v.apkIsGeldig) v70xcApk += 1;
      }
    }

    const modellen = (['850', 'S70', 'V70', 'C70'] as VolvoModel[]).map((m) => {
      const { totaal, metApk } = modelCounts[m];
      return {
        model: m,
        totaal,
        metApk,
        zonderApk: totaal - metApk,
        percentage: totaal > 0 ? Math.round((metApk / totaal) * 100) : 0,
      };
    });

    const totaalGeregistreerd = vehicles.length;
    const totaalMetApk = modellen.reduce((s, m) => s + m.metApk, 0);
    const totaalZonderApk = totaalGeregistreerd - totaalMetApk;

    const kleuren: RdwKleurStat[] = PRIMARY_RDW_COLORS.map((c) => {
      const stat = colorCounts[c] || { totaal: 0, metApk: 0 };
      return {
        rdwKleur: c,
        naam: RDW_KLEUREN[c].label,
        hex: RDW_KLEUREN[c].representativeHex,
        totaal: stat.totaal,
        metApk: stat.metApk,
        zonderApk: stat.totaal - stat.metApk,
        percentage: stat.totaal > 0 ? Math.round((stat.metApk / stat.totaal) * 100) : 0,
        p80Kleuren: getP80ColorsForRdw(c),
      };
    }).sort((a, b) => b.totaal - a.totaal);

    const pct = (apk: number, tot: number) => (tot > 0 ? Math.round((apk / tot) * 100) : 0);

    const liveStats: RdwP80Stats = {
      peildatum: 'Vandaag (Live RDW Open Data)',
      totaalGeregistreerd,
      totaalMetApk,
      totaalZonderApk,
      overlevingsPercentage: pct(totaalMetApk, totaalGeregistreerd),
      modellen,
      specialeVersies: [
        {
          naam: 'Volvo V70 R (AWD / FWD)',
          code: 'V70 R',
          totaal: v70rTotal,
          metApk: v70rApk,
          percentage: pct(v70rApk, v70rTotal),
        },
        {
          naam: 'Volvo 850 T-5R (T-Gul)',
          code: 'T-5R',
          totaal: t5rTotal,
          metApk: t5rApk,
          percentage: pct(t5rApk, t5rTotal),
        },
        {
          naam: 'Volvo 850 R',
          code: '850 R',
          totaal: r850Total,
          metApk: r850Apk,
          percentage: pct(r850Apk, r850Total),
        },
        {
          naam: 'Volvo V70 XC (Cross Country AWD)',
          code: 'V70 XC',
          totaal: v70xcTotal,
          metApk: v70xcApk,
          percentage: pct(v70xcApk, v70xcTotal),
        },
      ],
      kleuren,
    };

    return NextResponse.json(liveStats);
  } catch {
    return NextResponse.json(fallbackStats);
  }
}
