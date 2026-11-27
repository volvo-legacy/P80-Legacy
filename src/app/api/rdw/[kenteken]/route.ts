import { NextResponse } from 'next/server';
import { cleanKenteken, formatKenteken, isClassicVolvoModel, getTodayYyyyMmDd } from '@/utils/kenteken';
import { getCompleteSurvivalRegister } from '@/data/rdwSurvivalRegister';
import { resolveVehicleColor } from '@/data/p80Colors';
import { VolvoCar } from '@/types/volvo';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ kenteken: string }> }
) {
  const { kenteken } = await params;
  const clean = cleanKenteken(kenteken);

  if (!clean || clean.length < 4) {
    return NextResponse.json(
      { error: 'Ongeldig kenteken opgegeven' },
      { status: 400 }
    );
  }

  // 1. Eerst controleren of deze al in ons complete survival register zit
  const allRegisterCars = getCompleteSurvivalRegister();
  const existing = allRegisterCars.find((c) => c.cleanKenteken === clean);
  if (existing) {
    return NextResponse.json({
      bron: 'p80legacy_archief',
      car: existing
    });
  }

  // 2. Bevraging van RDW Open Data (Socrata API)
  try {
    const rdwVoertuigUrl = `https://opendata.rdw.nl/resource/m9d7-ebf2.json?kenteken=${clean}`;
    const rdwBrandstofUrl = `https://opendata.rdw.nl/resource/8ys7-d773.json?kenteken=${clean}`;

    const [voertuigRes, brandstofRes] = await Promise.all([
      fetch(rdwVoertuigUrl, { next: { revalidate: 3600 } }),
      fetch(rdwBrandstofUrl, { next: { revalidate: 3600 } })
    ]);

    if (!voertuigRes.ok) {
      return NextResponse.json(
        { error: 'Kon RDW niet bereiken' },
        { status: 502 }
      );
    }

    const voertuigData = await voertuigRes.json();
    if (!voertuigData || voertuigData.length === 0) {
      return NextResponse.json(
        { error: `Geen RDW-gegevens gevonden voor kenteken ${formatKenteken(clean)}` },
        { status: 404 }
      );
    }

    const rdw = voertuigData[0];
    const brandstofData = brandstofRes.ok ? await brandstofRes.json() : [];
    const brandstof = brandstofData[0]?.brandstof_omschrijving || 'Benzine';

    const check = isClassicVolvoModel(rdw.handelsbenaming, rdw.merk);

    if (!check.isVolvo) {
      return NextResponse.json(
        {
          error: `Kenteken ${formatKenteken(clean)} is een ${rdw.merk || 'onbekend merk'} (${rdw.handelsbenaming || ''}), geen Volvo.`
        },
        { status: 422 }
      );
    }

    if (!check.isSupportedModel || !check.detectedModel) {
      return NextResponse.json(
        {
          error: `Kenteken ${formatKenteken(clean)} is een ${rdw.handelsbenaming}. P80 Legacy richt zich specifiek op het P80-platform (850, S70, V70 en C70 1e generatie).`
        },
        { status: 422 }
      );
    }

    // Bouwjaar extraheren uit datum_eerste_toelating (formaat: YYYYMMDD)
    const datumToelating = rdw.datum_eerste_toelating || '';
    const bouwjaar = datumToelating.length >= 4
      ? parseInt(datumToelating.slice(0, 4), 10)
      : 1996;

    // Formatteer datum DD-MM-YYYY
    const geformatteerdeDatum = datumToelating.length === 8
      ? `${datumToelating.slice(6, 8)}-${datumToelating.slice(4, 6)}-${datumToelating.slice(0, 4)}`
      : 'Onbekend';

    // APK datum & geldigheid toetsen aan de actuele datum
    const todayStr = getTodayYyyyMmDd();
    const apkVervaldatum = rdw.vervaldatum_apk || '';
    const geformatteerdeApk = apkVervaldatum.length === 8
      ? `${apkVervaldatum.slice(6, 8)}-${apkVervaldatum.slice(4, 6)}-${apkVervaldatum.slice(0, 4)}`
      : 'N.v.t.';
    const apkIsGeldig = Boolean(apkVervaldatum && apkVervaldatum >= todayStr);
    const apkStatus = apkIsGeldig
      ? `Geldig tot ${geformatteerdeApk}`
      : apkVervaldatum
      ? `APK verlopen sinds ${geformatteerdeApk}`
      : 'Geen geldige APK (Geschorst / Project)';

    const vermogenKw = parseInt(rdw.vermogen_netto_max || '100', 10);
    const vermogenPk = Math.round(vermogenKw * 1.36);

    // Liefhebbers classificatie
    const hName = (rdw.handelsbenaming || '').toUpperCase();
    const specialeEditie = (
      hName.includes('T-5R') || hName.includes('T5-R') || hName.includes('T5 R')
        ? 'T-5R'
        : hName.includes('V70 R') || hName.includes('850 R') || hName.includes('S70 R')
        ? 'R'
        : hName.includes('T5') || hName.includes('T-5')
        ? 'T5'
        : hName.includes('XC') || hName.includes('CROSS COUNTRY') || hName.includes('AWD')
        ? 'AWD / Cross Country'
        : 'Classic'
    );

    const aandrijving = (hName.includes('AWD') || hName.includes('XC') || hName.includes('CROSS COUNTRY')) ? 'AWD' : 'FWD';

    const motorType = (
      brandstof.toLowerCase().includes('diesel')
        ? 'Diesel (TDI)'
        : vermogenPk >= 210 || hName.includes('TURBO') || hName.includes('T5') || hName.includes('T-5') || hName.includes(' R')
        ? 'Turbo (HPT)'
        : vermogenPk >= 180 && vermogenPk < 210
        ? 'Turbo (LPT)'
        : 'Atmosferisch'
    );

    const resolvedColor = resolveVehicleColor(rdw.eerste_kleur, rdw.handelsbenaming);

    const newCar: VolvoCar = {
      kenteken: formatKenteken(clean),
      cleanKenteken: clean,
      model: check.detectedModel,
      generatie: 'P80',
      uitvoering: rdw.handelsbenaming?.replace(/^VOLVO\s+/i, '') || `${check.detectedModel} Classic`,
      bouwjaar,
      kleur: resolvedColor.displayName,
      kleurcode: resolvedColor.hex,
      rdwKleur: resolvedColor.rdwKleur,
      p80KleurCode: resolvedColor.p80Kleur?.code,
      isRdwRegisterOnly: true,
      motor: `${rdw.aantal_cilinders || 5}-cilinder (${vermogenPk} pk)`,
      motorType,
      aandrijving,
      specialeEditie,
      brandstof,
      transmissie: 'Handgeschakeld (5-bak)',
      apkStatus,
      apkGeldigTot: apkVervaldatum,
      apkIsGeldig,
      tellerstandOordeel: 'Logisch',
      historieScore: 35, // Startscore op basis van alleen RDW-data
      heroImage: 'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=1600&q=80',
      rdwGegevens: {
        datumEersteToelating: geformatteerdeDatum,
        datumEersteTenaamstellingInNL: geformatteerdeDatum,
        aantalCilinders: parseInt(rdw.aantal_cilinders || '5', 10),
        cilinderinhoud: rdw.cilinderinhoud ? `${rdw.cilinderinhoud} cc` : 'Onbekend',
        massaRijklaar: parseInt(rdw.massa_rijklaar || '1450', 10),
        vermogenKw,
        vermogenPk,
        wielbasis: parseInt(rdw.wielbasis || '266', 10),
        inrichting: rdw.inrichting || 'Personenauto',
        handelsbenaming: rdw.handelsbenaming || `VOLVO ${check.detectedModel}`,
        aantalDeuren: parseInt(rdw.aantal_deuren || '5', 10)
      },
      statistieken: {
        bekendeEigenaren: 1,
        aantalFotos: 0,
        aantalOnderhoud: 0,
        aantalModificaties: 0,
        aantalVerhalen: 0,
        aantalDocumenten: 1
      },
      volgersAantal: 1,
      laatstBijgewerkt: 'Zojuist ingeladen uit RDW Open Data'
    };

    return NextResponse.json({
      bron: 'rdw_open_data',
      car: newCar
    });
  } catch (err) {
    console.error('Fout bij bevragen RDW API:', err);
    return NextResponse.json(
      { error: 'Fout bij communicatie met RDW voertuigregister' },
      { status: 500 }
    );
  }
}
