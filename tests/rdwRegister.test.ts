import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyScrappedDeductionsToStats,
  buildRdwRegisterWhereClause,
  mapFullRdwVehicleToVolvoCar,
  mapLocalCarToRegisterVehicle,
  mapRdwRowToRegisterVehicle,
  matchesRegisterFilters,
  queryRegisterVehiclesInMemory,
} from '../src/utils/rdwRegister.ts';
import { getCompleteSurvivalRegister } from '../src/data/rdwSurvivalRegister.ts';
import {
  expandCompactInspections,
  mergeCompactInspections,
} from '../src/lib/apkArchive.ts';
import { VolvoStore } from '../src/lib/store.ts';
import type { RdwP80Stats, SloopMelding } from '../src/types/volvo.ts';

describe('P80 Overlevingsregister RDW Query & Mapping', () => {
  it('builds safe SoQL where clauses for models, colors, APK and origin', () => {
    const clause850 = buildRdwRegisterWhereClause(
      {
        model: '850',
        kleur: 'GEEL',
        apk: 'MET_APK',
        carrosserie: 'stationwagen',
        herkomst: 'NL',
      },
      '20261201'
    );

    assert.ok(clause850.includes("merk='VOLVO'"));
    assert.ok(clause850.includes("handelsbenaming like '%850%'"));
    assert.ok(clause850.includes("eerste_kleur='GEEL'"));
    assert.ok(clause850.includes('vervaldatum_apk >= 20261201'));
    assert.ok(clause850.includes("inrichting='stationwagen'"));
    assert.ok(clause850.includes('datum_eerste_toelating = datum_eerste_tenaamstelling_in_nederland'));
  });

  it('excludes XC70 from C70 queries and restricts V70 to P80 wheelbase', () => {
    const clauseC70 = buildRdwRegisterWhereClause({ model: 'C70' }, '20261201');
    assert.ok(clauseC70.includes("handelsbenaming not like '%XC70%'"));

    const clauseV70 = buildRdwRegisterWhereClause({ model: 'V70' }, '20261201');
    assert.ok(clauseV70.includes('wielbasis between 264 and 268'));
  });

  it('maps raw RDW Socrata rows accurately including Dutch sidecodes and APK validity', () => {
    const mapped = mapRdwRowToRegisterVehicle(
      {
        kenteken: '19HND3',
        merk: 'VOLVO',
        handelsbenaming: '850 T5 R 2.3',
        inrichting: 'sedan',
        eerste_kleur: 'GEEL',
        cilinderinhoud: '2319',
        aantal_cilinders: '5',
        datum_eerste_toelating: '19951002',
        datum_eerste_tenaamstelling_in_nederland: '20090105',
        vervaldatum_apk: '20270516',
      },
      '20261201'
    );

    assert.equal(mapped.kenteken, '19-HND-3');
    assert.equal(mapped.cleanKenteken, '19HND3');
    assert.equal(mapped.model, '850');
    assert.equal(mapped.carrosserie, 'Sedan');
    assert.equal(mapped.bouwjaar, 1995);
    assert.equal(mapped.apkIsGeldig, true);
    assert.equal(mapped.isOrigineelNL, false);
    assert.equal(mapped.cilinderinhoud, 2319);

    assert.equal(matchesRegisterFilters(mapped, { model: '850', q: 'T-5R', herkomst: 'IMPORT' }), true);
    assert.equal(matchesRegisterFilters(mapped, { model: 'V70' }), false);

    // C70 in het Overlevingsregister met RDW-kleur GEEL en variant NK5306 -> Saffron Pearl (ORANJE) + Automaat
    const c70Mapped = mapRdwRowToRegisterVehicle(
      {
        kenteken: 'STRD76',
        merk: 'VOLVO',
        handelsbenaming: 'C70',
        variant: 'NK53',
        uitvoering: 'NK5306',
        inrichting: 'coupe',
        eerste_kleur: 'GEEL',
        cilinderinhoud: undefined,
        aantal_cilinders: '5',
        datum_eerste_toelating: '19980115',
        datum_eerste_tenaamstelling_in_nederland: '19980115',
        vervaldatum_apk: '20270601',
      },
      '20261201'
    );

    assert.equal(c70Mapped.model, 'C70');
    assert.equal(c70Mapped.handelsbenaming, 'C70 2.3 T5 Aut.');
    assert.equal(c70Mapped.motorLabel, '2.3 T5 (240 pk)');
    assert.equal(c70Mapped.transmissie, 'AUTOMAAT');
    assert.equal(c70Mapped.eersteKleur, 'SAFFRAAN');
    assert.equal(c70Mapped.kleurLabel, 'Saffron Pearl · 435');
    assert.equal(c70Mapped.cilinderinhoud, 2319);
    assert.equal(
      matchesRegisterFilters(c70Mapped, {
        model: 'C70',
        motor: '2.3',
        kleur: 'SAFFRAAN',
        transmissie: 'AUTOMAAT',
      }),
      true
    );
    assert.equal(matchesRegisterFilters(c70Mapped, { kleur: 'GEEL' }), false);
    assert.equal(matchesRegisterFilters(c70Mapped, { kleur: 'ORANJE' }), false);
    assert.equal(matchesRegisterFilters(c70Mapped, { transmissie: 'HANDGESCHAKELD' }), false);
  });

  it('excludes scrapped vehicles from RDW SoQL queries and local fallback filters', () => {
    const clause = buildRdwRegisterWhereClause(
      {
        model: '850',
        excludePlates: ['LS-NB-44', '19-hnd-3', 'LSNB44'],
      },
      '20261201'
    );

    assert.ok(clause.includes("kenteken not in ('LSNB44','19HND3')"));

    const mapped = mapRdwRowToRegisterVehicle(
      {
        kenteken: 'LSNB44',
        merk: 'VOLVO',
        handelsbenaming: '850 T-5R',
        inrichting: 'stationwagen',
        eerste_kleur: 'GEEL',
        datum_eerste_toelating: '19950414',
        datum_eerste_tenaamstelling_in_nederland: '19950414',
        vervaldatum_apk: '20270518',
      },
      '20261201'
    );

    assert.equal(matchesRegisterFilters(mapped, {}), true);
    assert.equal(matchesRegisterFilters(mapped, { excludePlates: ['LS-NB-44'] }), false);
  });

  it('subtracts scrapped vehicles accurately from survival stats per model and APK bucket', () => {
    const baseStats: RdwP80Stats = {
      peildatum: 'Vandaag',
      totaalGeregistreerd: 100,
      totaalMetApk: 60,
      totaalZonderApk: 40,
      overlevingsPercentage: 60,
      modellen: [
        { model: '850', totaal: 50, metApk: 30, zonderApk: 20, percentage: 60 },
        { model: 'S70', totaal: 10, metApk: 6, zonderApk: 4, percentage: 60 },
        { model: 'V70', totaal: 30, metApk: 18, zonderApk: 12, percentage: 60 },
        { model: 'C70', totaal: 10, metApk: 6, zonderApk: 4, percentage: 60 },
      ],
      specialeVersies: [],
    };

    const scrapped: SloopMelding[] = [
      {
        id: 's1',
        kenteken: 'LS-NB-44',
        cleanKenteken: 'LSNB44',
        model: '850',
        wasApkGeldig: false,
        reden: 'Gedemonteerd / donorauto',
        jaar: 2026,
        datum: '10 december 2026',
        gemeldDoor: 'Test',
        verificatieStatus: 'gemeld',
      },
      {
        id: 's2',
        kenteken: 'TJ-FD-82',
        cleanKenteken: 'TJFD82',
        model: 'V70',
        wasApkGeldig: true,
        reden: 'Total loss na schade',
        jaar: 2026,
        datum: '10 december 2026',
        gemeldDoor: 'Test',
        verificatieStatus: 'geverifieerd',
      },
    ];

    const adjusted = applyScrappedDeductionsToStats(baseStats, scrapped);
    assert.equal(adjusted.totaalGeregistreerd, 98);
    assert.equal(adjusted.totaalMetApk, 59);
    assert.equal(adjusted.totaalZonderApk, 39);

    const m850 = adjusted.modellen.find((m) => m.model === '850')!;
    assert.equal(m850.totaal, 49);
    assert.equal(m850.metApk, 30);
    assert.equal(m850.zonderApk, 19);

    const mV70 = adjusted.modellen.find((m) => m.model === 'V70')!;
    assert.equal(mV70.totaal, 29);
    assert.equal(mV70.metApk, 17);
    assert.equal(mV70.zonderApk, 12);
  });

  it('filters, counts, and sorts cached register vehicles in memory instantaneously', () => {
    const dataset = getCompleteSurvivalRegister().map(mapLocalCarToRegisterVehicle);

    const resAsc = queryRegisterVehiclesInMemory(dataset, {
      model: '850',
      sort: 'bouwjaar_asc',
    });
    assert.ok(resAsc.totaal >= 4);
    assert.equal(resAsc.metApk + resAsc.zonderApk, resAsc.totaal);
    assert.ok(resAsc.matched[0].bouwjaar <= resAsc.matched[resAsc.matched.length - 1].bouwjaar);

    const resDesc = queryRegisterVehiclesInMemory(dataset, {
      model: '850',
      sort: 'bouwjaar_desc',
    });
    assert.ok(resDesc.matched[0].bouwjaar >= resDesc.matched[resDesc.matched.length - 1].bouwjaar);

    const excludedPlate = resAsc.matched[0].kenteken;
    const resAfterScrap = queryRegisterVehiclesInMemory(dataset, {
      model: '850',
      excludePlates: [excludedPlate],
    });
    assert.equal(resAfterScrap.totaal, resAsc.totaal - 1);
  });

  it('maps full RDW vehicle + fuel rows without duplicate model names, fake 136 pk, or wrong colors', async () => {
    // 1. 850 2.0 I 20V AUT. in BLAUW (105 kW = 143 pk)
    const r1 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: '07XJS3',
        merk: 'VOLVO',
        handelsbenaming: '850 2.0 I 20V AUT.',
        inrichting: 'sedan',
        eerste_kleur: 'BLAUW',
        cilinderinhoud: '1984',
        aantal_cilinders: '5',
        datum_eerste_toelating: '19950612',
        datum_eerste_tenaamstelling_in_nederland: '20120801',
        datum_tenaamstelling: '20240510',
        vervaldatum_apk: '20270801',
        tellerstandoordeel: 'Geen oordeel',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '105.00' }],
      '20261211'
    );
    assert.equal(r1.ok, true);
    if (!r1.ok) return;
    assert.equal(r1.car.model, '850');
    assert.equal(r1.car.uitvoering, '2.0i 20V AUT');
    assert.ok(!r1.car.uitvoering.startsWith('850'), 'Uitvoering must not repeat 850');
    assert.equal(r1.car.rdwGegevens.vermogenKw, 105);
    assert.equal(r1.car.rdwGegevens.vermogenPk, 143);
    assert.equal(r1.car.motor, '2.0 5-cilinder (143 pk)');
    assert.equal(r1.car.transmissie, 'Automaat (4-traps)');
    assert.equal(r1.car.kleur, 'Nautic Blue / Midnight Blue · 417 / 604');
    assert.equal(r1.car.tellerstandOordeel, 'Geen oordeel');

    // 2. V70 met enkel "V70" als handelsbenaming (184 kW = 250 pk, 2319 cc)
    const r2 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: 'XBJD69',
        merk: 'VOLVO',
        handelsbenaming: 'V70',
        inrichting: 'stationwagen',
        eerste_kleur: 'GEEL',
        cilinderinhoud: '2319',
        aantal_cilinders: '5',
        datum_eerste_toelating: '19980923',
        datum_eerste_tenaamstelling_in_nederland: '19980923',
        vervaldatum_apk: '20271218',
        tellerstandoordeel: 'Logisch',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '184.00' }],
      '20261211'
    );
    assert.equal(r2.ok, true);
    if (!r2.ok) return;
    assert.equal(r2.car.model, 'V70');
    assert.notEqual(r2.car.uitvoering.toUpperCase(), 'V70', 'Must not repeat V70 as uitvoering');
    assert.equal(r2.car.uitvoering, '2.3 R Stationwagen');
    assert.equal(r2.car.specialeEditie, 'R');
    assert.equal(r2.car.motor, '2.3 B5234T4 5-cilinder Turbo (250 pk)');
    assert.equal(r2.car.kleur, 'Saffron Pearl · 435');

    // 3. SP-HF-72: C70 waarbij RDW cilinderinhoud & vermogen leeglaat, maar variant NK53 + uitvoering NK5302 meegeeft
    const r3 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: 'SPHF72',
        merk: 'VOLVO',
        handelsbenaming: 'C70',
        variant: 'NK53',
        uitvoering: 'NK5302',
        inrichting: 'coupe',
        eerste_kleur: 'GEEL',
        cilinderinhoud: undefined,
        aantal_cilinders: '5',
        datum_eerste_toelating: '19980102',
        datum_eerste_tenaamstelling_in_nederland: '19980102',
        datum_tenaamstelling: '20240414',
        vervaldatum_apk: '20180424',
        tellerstandoordeel: 'Logisch',
      },
      [{ brandstof_omschrijving: 'Benzine' }],
      '20261211'
    );
    assert.equal(r3.ok, true);
    if (!r3.ok) return;
    assert.equal(r3.car.model, 'C70');
    assert.equal(r3.car.uitvoering, '2.3 T5 Coupé');
    assert.equal(r3.car.motorcode, 'B5234T3');
    assert.equal(r3.car.rdwGegevens.cilinderinhoud, '2319 cc');
    assert.equal(r3.car.rdwGegevens.vermogenKw, 176);
    assert.equal(r3.car.rdwGegevens.vermogenPk, 240);
    assert.equal(r3.car.motor, '2.3 B5234T3 5-cilinder Turbo (240 pk)');
    assert.equal(r3.car.transmissie, 'Handgeschakeld (5-bak)');
    assert.equal(r3.car.specialeEditie, 'T5');
    assert.equal(r3.car.rdwKleur, 'SAFFRAAN');
    assert.equal(r3.car.p80KleurCode, '435');
    assert.equal(r3.car.kleur, 'Saffron Pearl · 435');

    // 4. PP-RZ-97: 1996 850 2.5T in ORANJE + tweede_kleur GROEN wordt tweekleurig Oranje (nooit Saffron!),
    //    en enkelkleurig 45-LRV-7 valt onder BRUIN / Autumn Gold Pearl (423)
    const r4 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: 'PPRZ97',
        merk: 'VOLVO',
        handelsbenaming: '850 2.5 T AUT.',
        inrichting: 'stationwagen',
        eerste_kleur: 'ORANJE',
        tweede_kleur: 'GROEN',
        cilinderinhoud: '2435',
        aantal_cilinders: '5',
        datum_eerste_toelating: '19960923',
        datum_eerste_tenaamstelling_in_nederland: '19960923',
        vervaldatum_apk: '20270501',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '142.00' }],
      '20261211'
    );
    assert.equal(r4.ok, true);
    if (!r4.ok) return;
    assert.equal(r4.car.model, '850');
    assert.equal(r4.car.rdwKleur, 'ORANJE');
    assert.equal(r4.car.kleur, 'Oranje · tweekleurig / bedrijfskleur');

    // 5. SX-JJ-98: 1998 V70 met variant LZ56 + uitvoering LZ5603 wordt herkend als V70 XC AWD Handgeschakeld in Sandstone Pearl (437)
    const r5 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: 'SXJJ98',
        merk: 'VOLVO',
        handelsbenaming: 'V70',
        variant: 'LZ56',
        uitvoering: 'LZ5603',
        inrichting: 'stationwagen',
        eerste_kleur: 'BRUIN',
        cilinderinhoud: '2435',
        aantal_cilinders: '5',
        datum_eerste_toelating: '19980205',
        datum_eerste_tenaamstelling_in_nederland: '19980205',
        vervaldatum_apk: '20270205',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '142.00' }],
      '20261211'
    );
    assert.equal(r5.ok, true);
    if (!r5.ok) return;
    assert.equal(r5.car.aandrijving, 'AWD');
    assert.equal(r5.car.specialeEditie, 'AWD / Cross Country');
    assert.equal(r5.car.transmissie, 'Handgeschakeld (5-bak)');
    assert.equal(r5.car.p80KleurCode, '437');
    assert.equal(r5.car.kleur, 'Sandstone Pearl · 437');

    // 6. 77-PZN-3: Geïmporteerde MY1998 S70 R Automaat (handelsbenaming enkel "S70", variant LS53, uitvoering LS5306, eerste_kleur BRUIN)
    //    wordt zowel in het Overlevingsregister (S70 + Oranje/Saffraan) als op de kentekenpagina herkend als S70 2.3 R in Saffron Pearl (435)!
    const reg77 = mapRdwRowToRegisterVehicle(
      {
        kenteken: '77PZN3',
        merk: 'VOLVO',
        handelsbenaming: 'S70',
        variant: 'LS53',
        uitvoering: 'LS5306',
        inrichting: 'sedan',
        eerste_kleur: 'BRUIN',
        cilinderinhoud: '2319',
        aantal_cilinders: '5',
        datum_eerste_toelating: '19980211',
        datum_eerste_tenaamstelling_in_nederland: '20110427',
        vervaldatum_apk: '20261220',
      },
      '20261211'
    );
    assert.equal(reg77.kenteken, '77-PZN-3');
    assert.equal(reg77.model, 'S70');
    assert.equal(reg77.handelsbenaming, 'S70 2.3 R Aut.');
    assert.equal(reg77.motorLabel, '2.3 R (240 pk)');
    assert.equal(reg77.eersteKleur, 'SAFFRAAN');
    assert.equal(reg77.kleurLabel, 'Saffron Pearl · 435');

    // N-890-RN: Geïmporteerde MY1998 Saffron S70 R met handbak-code LS5302 en eerste_kleur BRUIN -> S70 2.3 R (rode R badge!)
    const regN890rn = mapRdwRowToRegisterVehicle(
      {
        kenteken: 'N890RN',
        merk: 'VOLVO',
        handelsbenaming: 'S70',
        variant: 'LS53',
        uitvoering: 'LS5302',
        inrichting: 'sedan',
        eerste_kleur: 'BRUIN',
        tweede_kleur: 'Niet geregistreerd',
        cilinderinhoud: '2319',
        bruto_bpm: '15478',
        datum_eerste_toelating: '19971014',
        datum_eerste_tenaamstelling_in_nederland: '20211209',
        vervaldatum_apk: '20261229',
      },
      '20261226'
    );
    assert.equal(regN890rn.kenteken, 'N-890-RN');
    assert.equal(regN890rn.handelsbenaming, 'S70 2.3 R');
    assert.equal(regN890rn.specialeEditie, 'R');
    assert.equal(regN890rn.transmissie, 'HANDGESCHAKELD');
    assert.equal(regN890rn.kleurLabel, 'Saffron Pearl · 435');

    // 66-DJ-SR: Origineel Nederlandse 1999 S70 2.4 140pk Aut. met RDW eerste_kleur ORANJE
    // mag NOOIT onder SAFFRAAN verschijnen, maar staat onder afwijkend ORANJE!
    const reg66 = mapRdwRowToRegisterVehicle(
      {
        kenteken: '66DJSR',
        merk: 'VOLVO',
        handelsbenaming: 'S70',
        variant: 'LS65',
        uitvoering: 'LS65F9',
        inrichting: 'sedan',
        eerste_kleur: 'ORANJE',
        tweede_kleur: 'Niet geregistreerd',
        cilinderinhoud: '2435',
        aantal_cilinders: '5',
        datum_eerste_toelating: '19990907',
        datum_eerste_tenaamstelling_in_nederland: '19990907',
        vervaldatum_apk: '20270907',
      },
      '20261211'
    );
    assert.equal(reg66.eersteKleur, 'ORANJE');
    assert.equal(reg66.kleurLabel, 'Oranje · afwijkend / bedrijfskleur');

    // MY1999 ME7 T5 (LW53C6) in BRUIN mag daarentegen NIET op Saffron komen, maar blijft BRUIN / Sandstone Pearl (437)
    const regMe7T5 = mapRdwRowToRegisterVehicle(
      {
        kenteken: 'XGPD44',
        merk: 'VOLVO',
        handelsbenaming: 'V70',
        variant: 'LW53',
        uitvoering: 'LW53C6',
        inrichting: 'stationwagen',
        eerste_kleur: 'BRUIN',
        cilinderinhoud: '2319',
        aantal_cilinders: '5',
        datum_eerste_toelating: '19981104',
        datum_eerste_tenaamstelling_in_nederland: '19981104',
        vervaldatum_apk: '20271104',
      },
      '20261211'
    );
    assert.equal(regMe7T5.eersteKleur, 'BRUIN');
    assert.equal(regMe7T5.kleurLabel, 'Sandstone Pearl · 437');

    const filteredS70Saffron = queryRegisterVehiclesInMemory([reg77, reg66, regMe7T5], {
      model: 'S70',
      kleur: 'SAFFRAAN',
    });
    assert.equal(filteredS70Saffron.totaal, 1);
    assert.equal(filteredS70Saffron.matched[0].kenteken, '77-PZN-3');

    const r6 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: '77PZN3',
        merk: 'VOLVO',
        handelsbenaming: 'S70',
        variant: 'LS53',
        uitvoering: 'LS5306',
        inrichting: 'sedan',
        eerste_kleur: 'BRUIN',
        cilinderinhoud: '2319',
        aantal_cilinders: '5',
        datum_eerste_toelating: '19980211',
        datum_eerste_tenaamstelling_in_nederland: '20110427',
        vervaldatum_apk: '20261220',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '176.00' }],
      '20261211'
    );
    assert.equal(r6.ok, true);
    if (!r6.ok) return;
    assert.equal(r6.car.uitvoering, '2.3 R Sedan');
    assert.equal(r6.car.specialeEditie, 'R');
    assert.equal(r6.car.rdwKleur, 'SAFFRAAN');
    assert.equal(r6.car.p80KleurCode, '435');
    assert.equal(r6.car.kleur, 'Saffron Pearl · 435');

    // 7. Eigenaar-geverifieerde specificaties (bv. handbak-ombouw of gecorrigeerde lakcode/uitvoering)
    //    overschrijven de ruwe RDW-gegevens ook voor het Overlevingsregister
    const ownerVerified = mapLocalCarToRegisterVehicle({
      ...r6.car,
      uitvoering: '2.3 R Handgeschakeld (M59)',
      transmissie: 'Handgeschakeld (5-bak)',
      kleur: 'Laser Blue Metallic (441)',
      p80KleurCode: '441',
      rdwKleur: 'BLAUW',
      specsGeverifieerdDoorEigenaar: true,
      isRdwRegisterOnly: false,
    });
    assert.equal(ownerVerified.handelsbenaming, 'S70 2.3 R Handgeschakeld (M59)');
    assert.equal(ownerVerified.transmissie, 'HANDGESCHAKELD');
    assert.equal(ownerVerified.eersteKleur, 'BLAUW');
    assert.equal(ownerVerified.kleurLabel, 'Laser Blue Metallic · 441');
    assert.equal(
      matchesRegisterFilters(ownerVerified, {
        model: 'S70',
        kleur: 'BLAUW',
        transmissie: 'HANDGESCHAKELD',
      }),
      true
    );
    assert.equal(matchesRegisterFilters(ownerVerified, { kleur: 'SAFFRAAN' }), false);
    assert.equal(matchesRegisterFilters(ownerVerified, { kleur: 'CODE:435' }), false);

    const t5rGreenMapped = mapLocalCarToRegisterVehicle({
      ...r6.car,
      model: '850',
      specialeEditie: 'T-5R',
      uitvoering: '2.0 T-5R Stationwagen',
      rdwKleur: 'GROEN',
      kleur: 'Dark Olive / Tropic Green · 421 / 412',
      p80KleurCode: undefined,
    });
    assert.equal(t5rGreenMapped.kleurLabel, 'Dark Olive Pearl · 421');
    assert.equal(t5rGreenMapped.p80KleurCode, '421');
    assert.equal(t5rGreenMapped.kleurHex, '#14532D');

    // Custom / overgespoten lak (bv. SP-HF-73 in "Ember black") krijgt automatisch " · custom" zonder OEM-lakcode
    const customResprayed = mapLocalCarToRegisterVehicle({
      ...r6.car,
      model: 'C70',
      kleur: 'Ember black',
      p80KleurCode: undefined,
      rdwKleur: 'ZWART',
      specsGeverifieerdDoorEigenaar: true,
      isRdwRegisterOnly: false,
    });
    assert.equal(customResprayed.kleurLabel, 'Ember Black · custom');
    assert.equal(customResprayed.p80KleurCode, undefined);

    // 8. Specifieke Volvo-lakken filter (CODE:435, CODE:607, etc.) scheidt echte fabriekslakken van bedrijfskleuren
    assert.equal(matchesRegisterFilters(reg77, { kleur: 'CODE:435' }), true);
    assert.equal(matchesRegisterFilters(reg66, { kleur: 'CODE:435' }), false);
    assert.equal(matchesRegisterFilters(reg66, { kleur: 'ORANJE' }), true);

    const regGul = mapRdwRowToRegisterVehicle(
      {
        kenteken: '19HND3',
        merk: 'VOLVO',
        handelsbenaming: '850 T5 R 2.3',
        inrichting: 'stationwagen',
        eerste_kleur: 'GEEL',
        cilinderinhoud: '2319',
        datum_eerste_toelating: '19950310',
        datum_eerste_tenaamstelling_in_nederland: '19950310',
      },
      '20261211'
    );
    const regServiceGeel = mapRdwRowToRegisterVehicle(
      {
        kenteken: 'SRNN31',
        merk: 'VOLVO',
        handelsbenaming: 'S70',
        variant: 'LS51',
        uitvoering: 'LS5102',
        inrichting: 'sedan',
        eerste_kleur: 'GEEL',
        cilinderinhoud: '2435',
        datum_eerste_toelating: '19980105',
        datum_eerste_tenaamstelling_in_nederland: '19980105',
      },
      '20261211'
    );
    assert.equal(matchesRegisterFilters(regGul, { kleur: 'CODE:607' }), true);
    assert.equal(matchesRegisterFilters(regServiceGeel, { kleur: 'CODE:607' }), false);
    assert.equal(matchesRegisterFilters(regGul, { kleur: 'GEEL' }), true);
    assert.equal(matchesRegisterFilters(regServiceGeel, { kleur: 'GEEL' }), true);

    // 9. Italiaanse 2.0-liter T-5R import waarbij RDW alleen "850 T5 2.0" heeft opgeslagen (01-TK-JX)
    const regItT5r = mapRdwRowToRegisterVehicle(
      {
        kenteken: '01TKJX',
        merk: 'VOLVO',
        handelsbenaming: '850 T5 2.0',
        inrichting: 'stationwagen',
        eerste_kleur: 'GEEL',
        cilinderinhoud: '1984',
        datum_eerste_toelating: '19950512',
        datum_eerste_tenaamstelling_in_nederland: '20061017',
      },
      '20261211'
    );
    assert.equal(regItT5r.handelsbenaming, '850 2.0 T-5R');
    assert.equal(regItT5r.motorLabel, '2.0 T-5R (211 pk)');
    assert.equal(regItT5r.p80KleurCode, '607');
    assert.equal(regItT5r.kleurLabel, 'Cream Yellow · 607');
    assert.equal(matchesRegisterFilters(regItT5r, { motor: '2.0', q: 'T5R', kleur: 'CODE:607' }), true);
    assert.equal(matchesRegisterFilters(regItT5r, { motor: '2.3' }), false);

    const fullItT5r = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: '01TKJX',
        merk: 'VOLVO',
        handelsbenaming: '850 T5 2.0',
        inrichting: 'stationwagen',
        eerste_kleur: 'GEEL',
        cilinderinhoud: '1984',
        datum_eerste_toelating: '19950512',
        datum_eerste_tenaamstelling_in_nederland: '20061017',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '155.00' }],
      '20261211'
    );
    assert.equal(fullItT5r.ok, true);
    if (!fullItT5r.ok) return;
    assert.equal(fullItT5r.car.uitvoering, '2.0 T-5R Stationwagen');
    assert.equal(fullItT5r.car.specialeEditie, 'T-5R');
    assert.equal(fullItT5r.car.motorcode, 'B5204T');
    assert.equal(fullItT5r.car.rdwGegevens.vermogenPk, 211);
    assert.equal(fullItT5r.car.p80KleurCode, '607');

    // 10. Italiaanse 2.0 V70 R AWD (LW4303) & Italiaanse 2.0 V70 XC AWD (LZ4303)
    const regItV70R = mapRdwRowToRegisterVehicle(
      {
        kenteken: '72ZSR8',
        merk: 'VOLVO',
        handelsbenaming: 'V70',
        variant: 'LW43',
        uitvoering: 'LW4303',
        inrichting: 'stationwagen',
        eerste_kleur: 'GRIJS',
        cilinderinhoud: '1984',
        datum_eerste_toelating: '19971015',
        datum_eerste_tenaamstelling_in_nederland: '20130131',
      },
      '20261211'
    );
    assert.equal(regItV70R.handelsbenaming, 'V70 2.0 R AWD');
    assert.equal(regItV70R.motorLabel, '2.0 R AWD (226 pk)');
    assert.equal(regItV70R.transmissie, 'HANDGESCHAKELD');

    const regItV70Xc = mapRdwRowToRegisterVehicle(
      {
        kenteken: '86KFP7',
        merk: 'VOLVO',
        handelsbenaming: 'V70',
        variant: 'LZ43',
        uitvoering: 'LZ4303',
        inrichting: 'stationwagen',
        eerste_kleur: 'GRIJS',
        cilinderinhoud: '1984',
        datum_eerste_toelating: '19980410',
        datum_eerste_tenaamstelling_in_nederland: '20091027',
      },
      '20261211'
    );
    assert.equal(regItV70Xc.handelsbenaming, 'V70 2.0T XC AWD');
    assert.equal(regItV70Xc.motorLabel, '2.0T XC AWD (226 pk)');

    // 11. 1996 850 LW5806 in ROOD is 850 R Automaat (240 pk, Bright Red 609), NIET T-5R!
    const reg850RAuto = mapRdwRowToRegisterVehicle(
      {
        kenteken: 'TF756G',
        merk: 'VOLVO',
        handelsbenaming: '850',
        variant: 'LW58',
        uitvoering: 'LW5806',
        inrichting: 'stationwagen',
        eerste_kleur: 'ROOD',
        cilinderinhoud: '2319',
        datum_eerste_toelating: '19960601',
        datum_eerste_tenaamstelling_in_nederland: '20180901',
      },
      '20261211'
    );
    assert.equal(reg850RAuto.handelsbenaming, '850 2.3 R Aut.');
    assert.equal(reg850RAuto.motorLabel, '2.3 R (240 pk)');
    assert.equal(reg850RAuto.p80KleurCode, '609');
    assert.equal(reg850RAuto.kleurLabel, 'Bright Red · 609');

    // 12. Variantloze MY2000 V70 R AWD (195 kW = 265 pk, wb 265, BLAUW) -> 2.4 R AWD + Laser Blue / Nautic Blue
    const regNoVarV70R = mapRdwRowToRegisterVehicle(
      {
        kenteken: '81DDDT',
        merk: 'VOLVO',
        handelsbenaming: 'V70',
        inrichting: 'stationwagen',
        eerste_kleur: 'BLAUW',
        cilinderinhoud: '2435',
        wielbasis: '265',
        nettomaximumvermogen: '195.00',
        datum_eerste_toelating: '19991005',
        datum_eerste_tenaamstelling_in_nederland: '19991005',
      },
      '20261211'
    );
    assert.equal(regNoVarV70R.handelsbenaming, 'V70 2.4 R AWD');
    assert.equal(regNoVarV70R.motorLabel, '2.4 R AWD (265 pk)');
    assert.equal(regNoVarV70R.kleurLabel, 'Laser Blue / Nautic Blue · 441 / 417');

    // 13. 47-TX-FX: Zwarte Italiaanse 2.0 T-5R import (15-03-1995, ZWART, 1984 cc, 155 kW, bruto_bpm 11239)
    //     wordt herkend als 850 2.0 T-5R (211 pk, Black Stone 019), terwijl een standaard zwarte 850 T-5 2.0 (14-SX-RX, bpm 8992) gewoon T-5 2.0 blijft!
    const reg47 = mapRdwRowToRegisterVehicle(
      {
        kenteken: '47TXFX',
        merk: 'VOLVO',
        handelsbenaming: '850 T5 2.0',
        inrichting: 'stationwagen',
        eerste_kleur: 'ZWART',
        cilinderinhoud: '1984',
        bruto_bpm: '11239',
        nettomaximumvermogen: '155.00',
        datum_eerste_toelating: '19950315',
        datum_eerste_tenaamstelling_in_nederland: '20070223',
      },
      '20261211'
    );
    assert.equal(reg47.kenteken, '47-TX-FX');
    assert.equal(reg47.handelsbenaming, '850 2.0 T-5R');
    assert.equal(reg47.motorLabel, '2.0 T-5R (211 pk)');
    assert.equal(reg47.p80KleurCode, '019');

    const full47 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: '47TXFX',
        merk: 'VOLVO',
        handelsbenaming: '850 T5 2.0',
        inrichting: 'stationwagen',
        eerste_kleur: 'ZWART',
        cilinderinhoud: '1984',
        bruto_bpm: '11239',
        datum_eerste_toelating: '19950315',
        datum_eerste_tenaamstelling_in_nederland: '20070223',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '155.00' }],
      '20261211'
    );
    assert.equal(full47.ok, true);
    if (!full47.ok) return;
    assert.equal(full47.car.uitvoering, '2.0 T-5R Stationwagen');
    assert.equal(full47.car.specialeEditie, 'T-5R');
    assert.equal(full47.car.motorcode, 'B5204T');
    assert.equal(full47.car.rdwGegevens.vermogenPk, 211);
    assert.equal(full47.car.p80KleurCode, '019');

    const regRegular20T5 = mapRdwRowToRegisterVehicle(
      {
        kenteken: '14SXRX',
        merk: 'VOLVO',
        handelsbenaming: '850 T-5 2.0',
        inrichting: 'stationwagen',
        eerste_kleur: 'ZWART',
        cilinderinhoud: '1984',
        bruto_bpm: '8992',
        nettomaximumvermogen: '155.00',
        datum_eerste_toelating: '19950118',
        datum_eerste_tenaamstelling_in_nederland: '20060201',
      },
      '20261211'
    );
    assert.equal(regRegular20T5.handelsbenaming, '850 T-5 2.0');
    assert.equal(regRegular20T5.motorLabel, '2.0 T-5 (211 pk)');

    // 14. MY1996 Italiaanse 850 2.0 R import (05-03-1996, ZWART, 1984 cc, 155 kW, bruto_bpm 11415) -> 850 2.0 R
    const regIt850R = mapRdwRowToRegisterVehicle(
      {
        kenteken: '80PGTK',
        merk: 'VOLVO',
        handelsbenaming: '850 T-5 2.0',
        inrichting: 'stationwagen',
        eerste_kleur: 'ZWART',
        cilinderinhoud: '1984',
        bruto_bpm: '11415',
        nettomaximumvermogen: '155.00',
        datum_eerste_toelating: '19960305',
        datum_eerste_tenaamstelling_in_nederland: '20040510',
      },
      '20261211'
    );
    assert.equal(regIt850R.handelsbenaming, '850 2.0 R');
    assert.equal(regIt850R.motorLabel, '2.0 R (211 pk)');

    // 15. TJ-FN-04: C70 Saffron (RDW handelsbenaming enkel "C70", variant NK56, uitvoering NK5606)
    //     behoudt ook na lokale opslag / sloop-herstel of eigenaar-check volledig "C70 2.5T Aut."
    const fullTjfn04 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: 'TJFN04',
        merk: 'VOLVO',
        handelsbenaming: 'C70',
        variant: 'NK56',
        uitvoering: 'NK5606',
        inrichting: 'coupe',
        eerste_kleur: 'GEEL',
        cilinderinhoud: '2435',
        datum_eerste_toelating: '19980506',
        datum_eerste_tenaamstelling_in_nederland: '19980506',
        vervaldatum_apk: '20240609',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '142.00' }],
      '20261216'
    );
    assert.equal(fullTjfn04.ok, true);
    if (!fullTjfn04.ok) return;

    const localUnverifiedTjfn04 = mapLocalCarToRegisterVehicle({
      ...fullTjfn04.car,
      isRdwRegisterOnly: false,
    });
    assert.equal(localUnverifiedTjfn04.handelsbenaming, 'C70 2.5T Aut.');
    assert.equal(localUnverifiedTjfn04.p80KleurCode, '435');
    assert.equal(localUnverifiedTjfn04.transmissie, 'AUTOMAAT');

    const localVerifiedTjfn04 = mapLocalCarToRegisterVehicle({
      ...fullTjfn04.car,
      isRdwRegisterOnly: false,
      specsGeverifieerdDoorEigenaar: true,
    });
    assert.equal(localVerifiedTjfn04.handelsbenaming, 'C70 2.5T Aut.');
    assert.equal(
      matchesRegisterFilters(localVerifiedTjfn04, { model: 'C70', kleur: 'CODE:435' }),
      true
    );

    // 16. Projectauto filter (apk: 'PROJECT' + onlyPlates): toont exact geregistreerde auto's zonder geldige APK
    assert.equal(
      matchesRegisterFilters(localVerifiedTjfn04, {
        apk: 'PROJECT',
        onlyPlates: ['TJFN04'],
      }),
      true
    );
    assert.equal(
      matchesRegisterFilters(localVerifiedTjfn04, {
        apk: 'PROJECT',
        onlyPlates: [],
      }),
      false
    );
    assert.equal(
      matchesRegisterFilters(reg77, {
        apk: 'PROJECT',
        onlyPlates: ['77PZN3'],
      }),
      false
    );

    // 17. Beveiliging projectauto tegen sloopmelding door onbevoegden
    // (A) Wanneer GEEN projectauto: iedereen mag sloop melden
    assert.equal(VolvoStore.canReportScrapped('XX-YY-00').allowed, true);

    // (B) Wanneer WEL geregistreerd als projectauto: geblokkeerd voor derden
    VolvoStore.reportProject({
      kenteken: 'TJ-FN-04',
      model: 'C70',
      fase: 'Technisch herstel (motor / bak / onderstel)',
      gemeldDoor: 'C70 Eigenaar',
      jaar: 2026,
      datum: '17 december 2026',
    });
    assert.ok(VolvoStore.getProjectRecord('TJ-FN-04') !== null);

    // Zonder actieve sessie van 'C70 Eigenaar' is sloopmelding verboden:
    const blockedCheck = VolvoStore.canReportScrapped('TJ-FN-04');
    assert.equal(blockedCheck.allowed, false);
    assert.equal(blockedCheck.project?.gemeldDoor, 'C70 Eigenaar');

    // Aanroepen van reportScrapped door derde gooit een duidelijke foutmelding:
    assert.throws(
      () => {
        VolvoStore.reportScrapped({
          kenteken: 'TJ-FN-04',
          model: 'C70',
          wasApkGeldig: false,
          reden: 'Gedemonteerd / donorauto',
          jaar: 2026,
          datum: '17 december 2026',
          gemeldDoor: 'Vreemde Gebruiker',
        });
      },
      /geregistreerd als actief project/
    );

    // Opruimen teststate
    VolvoStore.removeProject('TJ-FN-04');
    assert.equal(VolvoStore.getProjectRecord('TJ-FN-04'), null);
    assert.equal(VolvoStore.canReportScrapped('TJ-FN-04').allowed, true);

    // 18. Huidige eigenaar meldingen worden direct geverifieerd zonder admin review
    const ownerReg = await VolvoStore.registerUser({
      naam: 'C70 Bezitter',
      email: 'c70.bezitter@example.com',
      password: 'veilig-wachtwoord',
    });
    assert.equal(ownerReg.ok, true);

    VolvoStore.claimVolvo({
      kenteken: 'TJ-FN-04',
      naam: 'C70 Bezitter',
      periode: '2022 - heden',
      isHuidig: true,
      slotType: 'huidig',
      verificatieNiveau: 3,
    });
    assert.equal(VolvoStore.isCurrentCarOwner('TJ-FN-04'), true);

    const autoVerifiedProject = VolvoStore.reportProject({
      kenteken: 'TJ-FN-04',
      model: 'C70',
      fase: 'Technisch herstel (motor / bak / onderstel)',
      gemeldDoor: 'C70 Bezitter',
      jaar: 2026,
      datum: '17 december 2026',
    });
    assert.equal(autoVerifiedProject.verificatieStatus, 'geverifieerd');

    const autoVerifiedScrap = VolvoStore.reportScrapped({
      kenteken: 'TJ-FN-04',
      model: 'C70',
      wasApkGeldig: false,
      reden: 'Gedemonteerd / donorauto',
      jaar: 2026,
      datum: '17 december 2026',
      gemeldDoor: 'C70 Bezitter',
    });
    assert.equal(autoVerifiedScrap.verificatieStatus, 'geverifieerd');

    VolvoStore.restoreScrapped('TJ-FN-04');

    // 19. GFK-60-N: 1994 850 Turbo (06-05-1994) met 184 kW op kenteken
    //     mag NOOIT als 850 R geclassificeerd worden (de 850 R bestond pas vanaf MY1996), maar als 2.3 Turbo
    const fullGfk = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: 'GFK60N',
        merk: 'VOLVO',
        handelsbenaming: '850 TURBO',
        inrichting: 'stationwagen',
        eerste_kleur: 'ROOD',
        cilinderinhoud: '2319',
        datum_eerste_toelating: '19940506',
        datum_eerste_tenaamstelling_in_nederland: '20240704',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '184.00' }],
      '20261218'
    );
    assert.equal(fullGfk.ok, true);
    if (!fullGfk.ok) return;
    assert.equal(fullGfk.car.model, '850');
    assert.equal(fullGfk.car.uitvoering, '2.3 Turbo Stationwagen');
    assert.notEqual(fullGfk.car.specialeEditie, 'R', '1994 850 can never be an R');
    assert.equal(fullGfk.car.specialeEditie, 'T5');
    assert.equal(fullGfk.car.motorcode, 'B5234T');

    // 20. Uitvoering / Editie filters: zuiver onderscheid tussen T-5R, R en T5
    assert.equal(matchesRegisterFilters(regItT5r, { editie: 'T-5R' }), true);
    assert.equal(matchesRegisterFilters(regItT5r, { editie: 'R' }), false);
    assert.equal(matchesRegisterFilters(regItT5r, { editie: 'T5' }), false);

    assert.equal(matchesRegisterFilters(reg850RAuto, { editie: 'R' }), true);
    assert.equal(matchesRegisterFilters(reg850RAuto, { editie: 'T-5R' }), false);
    assert.equal(matchesRegisterFilters(reg850RAuto, { editie: 'T5' }), false);

    assert.equal(matchesRegisterFilters(regRegular20T5, { editie: 'T5' }), true);
    assert.equal(matchesRegisterFilters(regRegular20T5, { editie: 'T-5R' }), false);
    assert.equal(matchesRegisterFilters(regRegular20T5, { editie: 'R' }), false);

    // 21. SX-JL-95: kale RDW "C70" waarbij LPG-inbouw variant/cc/kW heeft gewist,
    //     wordt via toelatingsdatum (04-02-1998), bruto_bpm (13251 EUR) en max. massa (1870 kg = handbak, 1890 kg = Aut.)
    //     exact verrijkt met motorinhoud én versnellingsbak!
    const regSxjl95 = mapRdwRowToRegisterVehicle(
      {
        kenteken: 'SXJL95',
        merk: 'VOLVO',
        handelsbenaming: 'C70',
        inrichting: 'coupe',
        eerste_kleur: 'ZWART',
        aantal_cilinders: '5',
        bruto_bpm: '13251',
        toegestane_maximum_massa_voertuig: '1870',
        datum_eerste_toelating: '19980204',
        datum_eerste_tenaamstelling_in_nederland: '19980204',
      },
      '20261220'
    );
    assert.equal(regSxjl95.handelsbenaming, 'C70 2.3 T5');
    assert.equal(regSxjl95.motorLabel, '2.3 T5 (240 pk)');
    assert.equal(regSxjl95.transmissie, 'HANDGESCHAKELD');
    assert.equal(regSxjl95.transmissieLabel, 'Handgeschakeld');
    assert.equal(regSxjl95.cilinderinhoud, 2319);

    const regBareAutoC70 = mapRdwRowToRegisterVehicle(
      {
        kenteken: 'K367LK',
        merk: 'VOLVO',
        handelsbenaming: 'C70',
        inrichting: 'coupe',
        eerste_kleur: 'ZWART',
        cilinderinhoud: '2435',
        bruto_bpm: '11513',
        toegestane_maximum_massa_voertuig: '1910',
        datum_eerste_toelating: '19991215',
        datum_eerste_tenaamstelling_in_nederland: '20210522',
      },
      '20261220'
    );
    assert.equal(regBareAutoC70.handelsbenaming, 'C70 2.5T Aut.');
    assert.equal(regBareAutoC70.transmissie, 'AUTOMAAT');

    const fullSxjl95 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: 'SXJL95',
        merk: 'VOLVO',
        handelsbenaming: 'C70',
        inrichting: 'coupe',
        eerste_kleur: 'ZWART',
        aantal_cilinders: '5',
        bruto_bpm: '13251',
        toegestane_maximum_massa_voertuig: '1870',
        datum_eerste_toelating: '19980204',
        datum_eerste_tenaamstelling_in_nederland: '19980204',
      },
      [{ brandstof_omschrijving: 'Benzine' }, { brandstof_omschrijving: 'LPG' }],
      '20261220'
    );
    assert.equal(fullSxjl95.ok, true);
    if (!fullSxjl95.ok) return;
    assert.equal(fullSxjl95.car.uitvoering, '2.3 T5 Coupé');
    assert.equal(fullSxjl95.car.motor, '2.3 B5234T3 5-cilinder Turbo (240 pk)');
    assert.equal(fullSxjl95.car.transmissie, 'Handgeschakeld (5-bak)');

    // 22. RH-PF-72: kale RDW "S70" met 2435 cc maar leeg vermogen (0 kW), bruto_bpm 8076 en max. massa 1890 kg
    //     wordt herkend als S70 2.5 10V Handgeschakeld (144 pk), en RHBZ96 (max. massa 1930 kg, bpm 11498) als S70 2.5T Aut.!
    const regRhpf72 = mapRdwRowToRegisterVehicle(
      {
        kenteken: 'RHPF72',
        merk: 'VOLVO',
        handelsbenaming: 'S70',
        inrichting: 'sedan',
        eerste_kleur: 'GROEN',
        cilinderinhoud: '2435',
        bruto_bpm: '8076',
        toegestane_maximum_massa_voertuig: '1890',
        datum_eerste_toelating: '19970312',
        datum_eerste_tenaamstelling_in_nederland: '19970312',
      },
      '20261220'
    );
    assert.equal(regRhpf72.handelsbenaming, 'S70 2.5 10V');
    assert.equal(regRhpf72.motorLabel, '2.5 10V (144 pk)');
    assert.equal(regRhpf72.transmissie, 'HANDGESCHAKELD');
    assert.equal(regRhpf72.transmissieLabel, 'Handgeschakeld');

    const regRhbz96 = mapRdwRowToRegisterVehicle(
      {
        kenteken: 'RHBZ96',
        merk: 'VOLVO',
        handelsbenaming: 'S70',
        inrichting: 'sedan',
        eerste_kleur: 'GRIJS',
        cilinderinhoud: '2435',
        bruto_bpm: '11498',
        toegestane_maximum_massa_voertuig: '1930',
        datum_eerste_toelating: '19970305',
        datum_eerste_tenaamstelling_in_nederland: '19970305',
      },
      '20261220'
    );
    assert.equal(regRhbz96.handelsbenaming, 'S70 2.5T Aut.');
    assert.equal(regRhbz96.motorLabel, '2.5T (193 pk)');
    assert.equal(regRhbz96.transmissie, 'AUTOMAAT');

    // 23. XN-844-K: 1997 geïmporteerde S70 (kale RDW naam "S70", 1984 cc, 93 kW = 126 pk, max. massa 1890 kg, foutieve RDW bpm 45681)
    //     wordt zowel in het register als op de kentekenpagina herkend als S70 2.0 10V Handgeschakeld (126 pk)!
    const regXn844k = mapRdwRowToRegisterVehicle(
      {
        kenteken: 'XN844K',
        merk: 'VOLVO',
        handelsbenaming: 'S70',
        inrichting: 'sedan',
        eerste_kleur: 'BLAUW',
        cilinderinhoud: '1984',
        nettomaximumvermogen: '93.00',
        bruto_bpm: '45681',
        toegestane_maximum_massa_voertuig: '1890',
        datum_eerste_toelating: '19970324',
        datum_eerste_tenaamstelling_in_nederland: '20191116',
      },
      '20261220'
    );
    assert.equal(regXn844k.handelsbenaming, 'S70 2.0 10V');
    assert.equal(regXn844k.motorLabel, '2.0 10V (126 pk)');
    assert.equal(regXn844k.transmissie, 'HANDGESCHAKELD');
    assert.equal(regXn844k.transmissieLabel, 'Handgeschakeld');

    const fullXn844k = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: 'XN844K',
        merk: 'VOLVO',
        handelsbenaming: 'S70',
        inrichting: 'sedan',
        eerste_kleur: 'BLAUW',
        cilinderinhoud: '1984',
        bruto_bpm: '45681',
        toegestane_maximum_massa_voertuig: '1890',
        datum_eerste_toelating: '19970324',
        datum_eerste_tenaamstelling_in_nederland: '20191116',
      },
      [
        { brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '93.00' },
        { brandstof_omschrijving: 'LPG', nettomaximumvermogen: '93.00' },
      ],
      '20261220'
    );
    assert.equal(fullXn844k.ok, true);
    if (!fullXn844k.ok) return;
    assert.equal(fullXn844k.car.uitvoering, '2.0 10V Sedan');
    assert.equal(fullXn844k.car.motor, '2.0 B5202S 5-cilinder (126 pk)');
    assert.equal(fullXn844k.car.transmissie, 'Handgeschakeld (5-bak)');
  });

  it('strictly blocks non-P80 platforms (P1 C70 II, P2 V70N, P3 V70) while allowing genuine late P80s', () => {
    // 1. 46-TF-VH: 2006 Volvo C70 2e generatie (P1-onderstel met stalen klapdak, MC66, wb 264, lengte 458) -> GEWEIGERD (422)
    const p1C70 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: '46TFVH',
        merk: 'VOLVO',
        handelsbenaming: 'C70',
        variant: 'MC66',
        uitvoering: 'MC6652??',
        inrichting: 'cabriolet',
        wielbasis: '264',
        lengte: '458',
        typegoedkeuringsnummer: 'e4*2001/116*0076*10',
        datum_eerste_toelating: '20060810',
        datum_eerste_tenaamstelling_in_nederland: '20060810',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '103.00' }],
      '20261224'
    );
    assert.equal(p1C70.ok, false);
    if (!p1C70.ok) {
      assert.equal(p1C70.status, 422);
      assert.ok(p1C70.error.includes('P1-onderstel'));
    }

    // 2. 28-GR-TS: 2001 Volvo V70N 2e generatie (P2-onderstel, SW58, wielbasis 276 cm) -> GEWEIGERD (422)
    const p2V70 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: '28GRTS',
        merk: 'VOLVO',
        handelsbenaming: 'V70',
        variant: 'SW58',
        uitvoering: 'SW58K9',
        inrichting: 'stationwagen',
        wielbasis: '276',
        typegoedkeuringsnummer: 'e4*98/14*0040*02',
        datum_eerste_toelating: '20010316',
        datum_eerste_tenaamstelling_in_nederland: '20010316',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '147.00' }],
      '20261224'
    );
    assert.equal(p2V70.ok, false);
    if (!p2V70.ok) {
      assert.equal(p2V70.status, 422);
      assert.ok(p2V70.error.includes('P2-onderstel'));
    }

    // 3. SV-687-X: 2003 geïmporteerde V70N zonder variantcode maar met wielbasis 276 cm -> GEWEIGERD (422)
    const p2ImportV70 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: 'SV687X',
        merk: 'VOLVO',
        handelsbenaming: 'V70',
        inrichting: 'stationwagen',
        wielbasis: '276',
        datum_eerste_toelating: '20030303',
        datum_eerste_tenaamstelling_in_nederland: '20180501',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '103.00' }],
      '20261224'
    );
    assert.equal(p2ImportV70.ok, false);

    // 4. 38-FD-HH: 2000 Volvo V70 Classic op echt P80-onderstel (LW65, wielbasis 266 cm) -> TOEGESTAAN!
    const lateP80V70 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: '38FDHH',
        merk: 'VOLVO',
        handelsbenaming: 'V70',
        variant: 'LW65',
        uitvoering: 'LW65F2',
        inrichting: 'stationwagen',
        wielbasis: '266',
        typegoedkeuringsnummer: 'e9*93/81*0002*13',
        datum_eerste_toelating: '20000214',
        datum_eerste_tenaamstelling_in_nederland: '20000214',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '103.00' }],
      '20261224'
    );
    assert.equal(lateP80V70.ok, true);

    // 5. 94-XF-VZ: Laat geregistreerde P80 C70 Softtop uit april 2006 (NC48, wielbasis 266 cm, lengte 472 cm) -> TOEGESTAAN!
    const lateP80C70 = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: '94XFVZ',
        merk: 'VOLVO',
        handelsbenaming: 'C70',
        variant: 'NC48',
        uitvoering: 'NC48K9??',
        inrichting: 'cabriolet',
        wielbasis: '266',
        lengte: '472',
        typegoedkeuringsnummer: 'e4*2001/116*0015*14',
        datum_eerste_toelating: '20060428',
        datum_eerste_tenaamstelling_in_nederland: '20060428',
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '120.00' }],
      '20261224'
    );
    assert.equal(lateP80C70.ok, true);
  });

  it('permanently preserves historical APK inspections older than RDW 3-year window and appends new ones', () => {
    const archivedOld = [
      { k: '20220410-1015', d: '20220410', v: '20230410', a: [['391', 1]] as [string, number][] },
      { k: '20230408-1400', d: '20230408', v: '20240410' },
    ];
    // RDW heeft 2022 inmiddels gewist en levert alleen 2023, 2024 en 2025 terug:
    const liveRdw = [
      { k: '20230408-1400', d: '20230408', v: '20240410' },
      { k: '20240405-0930', d: '20240405', v: '20250410', a: [['178', 2]] as [string, number][] },
      { k: '20250409-1600', d: '20250409', v: '20260410' },
    ];

    const { merged, changed } = mergeCompactInspections(archivedOld, liveRdw);
    assert.equal(changed, true);
    assert.equal(merged.length, 4, 'All 4 years (2022, 2023, 2024, 2025) must be retained');
    assert.deepEqual(
      merged.map((m) => m.d),
      ['20250409', '20240405', '20230408', '20220410']
    );

    const expanded = expandCompactInspections(
      merged,
      { '178': 'Stofhoes aandrijfas beschadigd en dicht niet af', '391': 'Olielekkage motor' },
      new Set(liveRdw.map((l) => l.k))
    );
    assert.equal(expanded[0].fromArchiveOnly, false);
    assert.equal(expanded[3].datumFormatted, '10-04-2022');
    assert.equal(expanded[3].fromArchiveOnly, true, '2022 inspection purged from RDW is flagged as preserved');
    assert.equal(expanded[3].aandachtspunten[0].omschrijving, 'Olielekkage motor');
  });
});
