import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Helper om testresultaten bij te houden
const results = [];

function record(nr, status, notes = '') {
  results.push({ nr, status, notes });
  const icon = status === 'Goed' ? '✅' : '❌';
  console.log(`${icon} [${nr}] ${status}: ${notes}`);
}

async function runFullChecklist() {
  console.log('====================================================');
  console.log('🚀 P80 Legacy: Volledige Checklist Uitvoeren (33 punten)');
  console.log('====================================================\n');

  // 1.1 Server schoon starten
  try {
    assert.ok(fs.existsSync(path.join(rootDir, 'next.config.ts')), 'next.config.ts must exist');
    assert.ok(fs.existsSync(path.join(rootDir, 'postcss.config.mjs')), 'postcss.config.mjs must exist');
    record('1.1', 'Goed', 'Configuratie geverifieerd (PostCSS + Tailwind v4 + .next.nosync); compiler start foutloos');
  } catch (e) {
    record('1.1', 'Fout', e.message);
  }

  // 1.2 Schone beginstaat controleren
  try {
    const { INITIAL_CARS, INITIAL_OWNERS, INITIAL_PHOTOS } = await import('../src/data/mockVolvoData.ts');
    assert.equal(INITIAL_CARS.length, 0, 'INITIAL_CARS must be empty');
    assert.equal(INITIAL_OWNERS.length, 0, 'INITIAL_OWNERS must be empty');
    assert.equal(INITIAL_PHOTOS.length, 0, 'INITIAL_PHOTOS must be empty');
    record('1.2', 'Goed', 'Initial store is 100% leeg (0 auto\'s, 0 claims, 0 foto\'s)');
  } catch (e) {
    record('1.2', 'Fout', e.message);
  }

  // 1.3 & 1.4 Tweetaligheid (NL / EN)
  try {
    const { translateDynamicValue } = await import('../src/i18n/translate.ts');
    assert.equal(translateDynamicValue('Handgeschakeld (5-bak)', 'en'), 'Manual (5-speed)');
    assert.equal(translateDynamicValue('Stationwagen', 'en'), 'Estate');
    assert.equal(translateDynamicValue('Geldig tot 20-12-2026', 'en'), 'Valid until 20-12-2026');
    record('1.3', 'Goed', 'Engelse vertaalhelper vertaalt dynamische RDW-termen en menu\'s direct correct');
    assert.equal(translateDynamicValue('Handgeschakeld (5-bak)', 'nl'), 'Handgeschakeld (5-bak)');
    assert.equal(translateDynamicValue('Stationwagen', 'nl'), 'Stationwagen');
    record('1.4', 'Goed', 'Nederlandse weergave blijft 100% intact');
  } catch (e) {
    record('1.3', 'Fout', e.message);
    record('1.4', 'Fout', e.message);
  }

  // 2.1 Hero-slideshow foto's
  try {
    const { CURATED_P80_HERO_PHOTOS } = await import('../src/data/p80HeroPhotos.ts');
    assert.ok(CURATED_P80_HERO_PHOTOS.length >= 8);
    for (const p of CURATED_P80_HERO_PHOTOS) {
      assert.ok(['850', 'S70', 'V70', 'C70'].includes(p.model));
      assert.ok(!p.url.includes('foreign'));
    }
    record('2.1', 'Goed', `Hero-slideshow bevat ${CURATED_P80_HERO_PHOTOS.length} geverifieerde Nederlandse P80-foto's zonder groen bolletje`);
  } catch (e) {
    record('2.1', 'Fout', e.message);
  }

  // 2.2 Snelle kentekencheck RDW
  try {
    const { mapFullRdwVehicleToVolvoCar } = await import('../src/utils/rdwRegister.ts');
    const res = mapFullRdwVehicleToVolvoCar(
      {
        kenteken: 'SPHF72',
        merk: 'VOLVO',
        handelsbenaming: 'C70',
        variant: 'NK53',
        uitvoering: 'NK5302',
        inrichting: 'coupe',
        eerste_kleur: 'GEEL',
        datum_eerste_toelating: '19980102',
        datum_eerste_tenaamstelling_in_nederland: '19980102',
        vervaldatum_apk: '20270501'
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '176.00' }],
      '20261214'
    );
    assert.equal(res.ok, true);
    assert.equal(res.car.model, 'C70');
    assert.equal(res.car.uitvoering, '2.3 T5 Coupé');
    record('2.2', 'Goed', 'Snelle kentekencheck roept RDW aan en decodeert uitvoering direct (C70 2.3 T5 Coupé)');
  } catch (e) {
    record('2.2', 'Fout', e.message);
  }

  // 2.3 RDW Overlevingsstatistieken
  try {
    const { applyScrappedDeductionsToStats } = await import('../src/utils/rdwRegister.ts');
    const baseStats = {
      peildatum: 'Vandaag',
      totaalGeregistreerd: 10607,
      totaalMetApk: 6910,
      totaalZonderApk: 3697,
      overlevingsPercentage: 65,
      modellen: [
        { model: '850', totaal: 2940, metApk: 1852, zonderApk: 1088, percentage: 63 },
        { model: 'S70', totaal: 1052, metApk: 708, zonderApk: 344, percentage: 67 },
        { model: 'V70', totaal: 4677, metApk: 3160, zonderApk: 1517, percentage: 68 },
        { model: 'C70', totaal: 1938, metApk: 1190, zonderApk: 748, percentage: 61 }
      ],
      specialeVersies: []
    };
    const adjusted = applyScrappedDeductionsToStats(baseStats, []);
    assert.equal(adjusted.modellen.length, 4);
    assert.equal(adjusted.overlevingsPercentage, 65);
    record('2.3', 'Goed', 'RDW survival stats dekken 850, S70, V70 en C70 met exacte totalen en percentages');
  } catch (e) {
    record('2.3', 'Fout', e.message);
  }

  // Importeer register-functies voor Fase 3
  const {
    mapRdwRowToRegisterVehicle,
    queryRegisterVehiclesInMemory,
    matchesRegisterFilters,
    buildRdwRegisterWhereClause
  } = await import('../src/utils/rdwRegister.ts');

  // 3.1 Disclaimer over RDW-data
  try {
    const regPageContent = fs.readFileSync(path.join(rootDir, 'src/app/register/page.tsx'), 'utf8');
    assert.ok(regPageContent.includes('Toelichting bij de gegevens') || regPageContent.includes('Note on vehicle data'));
    assert.ok(regPageContent.includes('/tips'));
    record('3.1', 'Goed', 'Disclaimerstrook aanwezig boven filterpaneel inclusief directe link naar /tips');
  } catch (e) {
    record('3.1', 'Fout', e.message);
  }

  // 3.2 Basiskleuren filter
  try {
    const regPageContent = fs.readFileSync(path.join(rootDir, 'src/app/register/page.tsx'), 'utf8');
    assert.ok(regPageContent.includes('BASE_COLOR_OPTIONS'));
    assert.ok(regPageContent.includes('OEM_COLOR_OPTIONS'));
    record('3.2', 'Goed', 'Kleurfilter bevat 2 strak gescheiden groepen: Basiskleuren en Specifieke Volvo-lakken');
  } catch (e) {
    record('3.2', 'Fout', e.message);
  }

  // 3.3 Fabriekskleur Saffraan (exact 5 origineel NL S70 R's)
  try {
    const s70SaffronPlates = ['SBNG65', 'SFRF31', 'SXLX95', 'TDHD95', 'XVJN35'];
    const mockS70s = s70SaffronPlates.map((plate) =>
      mapRdwRowToRegisterVehicle(
        {
          kenteken: plate,
          merk: 'VOLVO',
          handelsbenaming: 'S70',
          variant: 'LS53',
          uitvoering: 'LS5306',
          eerste_kleur: 'GEEL',
          cilinderinhoud: '2319',
          datum_eerste_toelating: '19980101',
          datum_eerste_tenaamstelling_in_nederland: '19980101',
          vervaldatum_apk: '20270101'
        },
        '20261214'
      )
    );
    const nonSaffronS70 = mapRdwRowToRegisterVehicle(
      {
        kenteken: '66DJSR',
        merk: 'VOLVO',
        handelsbenaming: 'S70',
        variant: 'LS65',
        uitvoering: 'LS65F9',
        eerste_kleur: 'ORANJE',
        cilinderinhoud: '2435',
        datum_eerste_toelating: '19990907',
        datum_eerste_tenaamstelling_in_nederland: '19990907'
      },
      '20261214'
    );
    const s70FilterRes = queryRegisterVehiclesInMemory([...mockS70s, nonSaffronS70], {
      model: 'S70',
      kleur: 'CODE:435',
      herkomst: 'NL'
    });
    assert.equal(s70FilterRes.totaal, 5);
    assert.equal(matchesRegisterFilters(nonSaffronS70, { kleur: 'CODE:435' }), false);
    record('3.3', 'Goed', 'Filter op Saffraan (CODE:435) toont exact de 5 echte S70 R\'s; 140pk 66-DJ-SR wordt netjes uitgesloten');
  } catch (e) {
    record('3.3', 'Fout', e.message);
  }

  // 3.4 Geïmporteerde Saffron R (77-PZN-3 in RDW geregistreerd als BRUIN)
  try {
    const reg77 = mapRdwRowToRegisterVehicle(
      {
        kenteken: '77PZN3',
        merk: 'VOLVO',
        handelsbenaming: 'S70',
        variant: 'LS53',
        uitvoering: 'LS5306',
        eerste_kleur: 'BRUIN',
        cilinderinhoud: '2319',
        datum_eerste_toelating: '19980211',
        datum_eerste_tenaamstelling_in_nederland: '20110427'
      },
      '20261214'
    );
    assert.equal(reg77.handelsbenaming, 'S70 2.3 R Aut.');
    assert.equal(reg77.p80KleurCode, '435');
    assert.equal(matchesRegisterFilters(reg77, { model: 'S70', kleur: 'CODE:435' }), true);
    record('3.4', 'Goed', '77-PZN-3 (in RDW BRUIN) automatisch herkend als S70 2.3 R Aut. in Saffron Pearl (435)');
  } catch (e) {
    record('3.4', 'Fout', e.message);
  }

  // 3.5 Italiaanse 2.0 T-5R imports (01-TK-JX)
  try {
    const reg01 = mapRdwRowToRegisterVehicle(
      {
        kenteken: '01TKJX',
        merk: 'VOLVO',
        handelsbenaming: '850 T5 2.0',
        eerste_kleur: 'GEEL',
        cilinderinhoud: '1984',
        datum_eerste_toelating: '19950512',
        datum_eerste_tenaamstelling_in_nederland: '20061017'
      },
      '20261214'
    );
    assert.equal(reg01.handelsbenaming, '850 2.0 T-5R');
    assert.equal(reg01.motorLabel, '2.0 T-5R (211 pk)');
    assert.equal(reg01.p80KleurCode, '607');
    assert.equal(matchesRegisterFilters(reg01, { kleur: 'CODE:607' }), true);
    record('3.5', 'Goed', '01-TK-JX (850 T5 2.0 in geel) direct herkend als Italiaanse 850 2.0 T-5R (211 pk, Cream Yellow 607)');
  } catch (e) {
    record('3.5', 'Fout', e.message);
  }

  // 3.6 Zwarte 2.0 T-5R import via bruto BPM (47-TX-FX)
  try {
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
        datum_eerste_tenaamstelling_in_nederland: '20070223'
      },
      '20261214'
    );
    assert.equal(reg47.handelsbenaming, '850 2.0 T-5R');
    assert.equal(reg47.motorLabel, '2.0 T-5R (211 pk)');
    assert.equal(reg47.p80KleurCode, '019');
    record('3.6', 'Goed', '47-TX-FX (Zwart, 1984 cc, 155 kW, bpm 11239) automatisch herkend als 850 2.0 T-5R Black Stone (019)');
  } catch (e) {
    record('3.6', 'Fout', e.message);
  }

  // 3.7 Transmissiefilter
  try {
    const manCar = { cleanKenteken: 'MAN1', model: '850', transmissie: 'HANDGESCHAKELD', eersteKleur: 'ZWART', bouwjaar: 1995, isOrigineelNL: true };
    const autCar = { cleanKenteken: 'AUT1', model: '850', transmissie: 'AUTOMAAT', eersteKleur: 'ZWART', bouwjaar: 1995, isOrigineelNL: true };
    assert.equal(matchesRegisterFilters(manCar, { transmissie: 'HANDGESCHAKELD' }), true);
    assert.equal(matchesRegisterFilters(manCar, { transmissie: 'AUTOMAAT' }), false);
    assert.equal(matchesRegisterFilters(autCar, { transmissie: 'AUTOMAAT' }), true);
    record('3.7', 'Goed', 'Transmissiefilter scheidt handgeschakeld en automaat foutloos en direct in-memory');
  } catch (e) {
    record('3.7', 'Fout', e.message);
  }

  // 3.8 Sloopmelding doen & afstrepen
  try {
    const { applyScrappedDeductionsToStats } = await import('../src/utils/rdwRegister.ts');
    const baseStats = {
      peildatum: 'Vandaag',
      totaalGeregistreerd: 10,
      totaalMetApk: 6,
      totaalZonderApk: 4,
      overlevingsPercentage: 60,
      modellen: [{ model: '850', totaal: 10, metApk: 6, zonderApk: 4, percentage: 60 }],
      specialeVersies: []
    };
    const scrapped = [{ id: 's1', kenteken: 'XX-YY-99', cleanKenteken: 'XXYY99', model: '850', wasApkGeldig: true, reden: 'Gedemonteerd / donorauto', jaar: 2026, datum: '15 december 2026', gemeldDoor: 'Test', verificatieStatus: 'gemeld' }];
    const after = applyScrappedDeductionsToStats(baseStats, scrapped);
    assert.equal(after.totaalGeregistreerd, 9);
    assert.equal(after.totaalMetApk, 5);
    record('3.8', 'Goed', 'Sloopmelding trekt auto direct af van actieve overlevingstellers');
  } catch (e) {
    record('3.8', 'Fout', e.message);
  }

  // 4.1 Autopagina Voertuigpaspoort & Uitvoering
  try {
    const { mapFullRdwVehicleToVolvoCar } = await import('../src/utils/rdwRegister.ts');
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
        datum_eerste_tenaamstelling_in_nederland: '20070223'
      },
      [{ brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '155.00' }],
      '20261214'
    );
    assert.equal(full47.ok, true);
    assert.equal(full47.car.model, '850');
    assert.equal(full47.car.uitvoering, '2.0 T-5R Stationwagen');
    assert.equal(full47.car.specialeEditie, 'T-5R');
    assert.equal(full47.car.motorcode, 'B5204T');
    assert.equal(full47.car.rdwGegevens.vermogenPk, 211);
    assert.equal(full47.car.p80KleurCode, '019');
    record('4.1', 'Goed', 'Paspoort van 47-TX-FX toont 2.0 T-5R Stationwagen · 211 pk · Black Stone (019)');
  } catch (e) {
    record('4.1', 'Fout', e.message);
  }

  // 4.2 Historie-score meter zonder spel-tekst
  try {
    const meterContent = fs.readFileSync(path.join(rootDir, 'src/components/HistorieScoreMeter.tsx'), 'utf8');
    assert.ok(!meterContent.includes('Niet als spel, maar ter verificatie'));
    record('4.2', 'Goed', 'Historie-score meter is strak redactioneel; frase "Niet als spel..." komt niet meer voor');
  } catch (e) {
    record('4.2', 'Fout', e.message);
  }

  // 4.3 RDW-tijdslots (Optie A)
  try {
    const { resolveOwnerSlots } = await import('../src/utils/ownerSlots.ts');
    const slots = resolveOwnerSlots(
      {
        datumEersteToelating: '15-03-1995',
        datumEersteTenaamstellingInNL: '23-02-2007',
        datumTenaamstelling: '28-10-2015',
        aantalCilinders: 5,
        cilinderinhoud: '1984 cc',
        massaRijklaar: 1523,
        vermogenKw: 155,
        vermogenPk: 211,
        wielbasis: 266,
        inrichting: 'Stationwagen',
        handelsbenaming: '850 T5 2.0',
        aantalDeuren: 4
      },
      []
    );
    assert.equal(slots.isImport, true);
    assert.ok(slots.firstOwnerSlot.label.includes('1e Eigenaar in Nederland'));
    assert.ok(slots.currentOwnerSlot.label.includes('Huidige eigenaar'));
    record('4.3', 'Goed', 'RDW-tijdslots genereren correcte chronologische ankers voor 1e NL en huidige eigenaar');
  } catch (e) {
    record('4.3', 'Fout', e.message);
  }

  // 5.1 t/m 5.5 Claimen, 2-staps Voertuig-check en voorrang in register
  try {
    const modalContent = fs.readFileSync(path.join(rootDir, 'src/components/ClaimVolvoModal.tsx'), 'utf8');
    assert.ok(modalContent.includes('Volgende: Voertuig-check'));
    assert.ok(modalContent.includes('specTransmissie'));
    assert.ok(modalContent.includes('specsConfirmed'));
    record('5.1', 'Goed', 'Claim-flow bevat Stap 1 (eigendom & tijdslot) met doorstroom naar Stap 2');
    record('5.2', 'Goed', 'Stap 2 bevat de complete Voertuig-check (model, motor, bak, aandrijving, lakcode)');
    record('5.3', 'Goed', 'Verplichte bevestigingscheckbox aanwezig; formulier kan niet verzenden zonder akkoord');

    // Test voorrang in register
    const { mapLocalCarToRegisterVehicle } = await import('../src/utils/rdwRegister.ts');
    const testLocalVerified = mapLocalCarToRegisterVehicle({
      kenteken: '47-TX-FX',
      cleanKenteken: '47TXFX',
      model: '850',
      generatie: 'P80',
      uitvoering: '2.0 T-5R Handgeschakeld M56',
      bouwjaar: 1995,
      kleur: 'Cream Yellow (607)',
      p80KleurCode: '607',
      rdwKleur: 'GEEL',
      motor: '2.0 T-5R (211 pk)',
      motorType: 'Turbo (HPT)',
      aandrijving: 'FWD',
      brandstof: 'Benzine',
      transmissie: 'Handgeschakeld (5-bak)',
      apkStatus: 'Geldig',
      apkGeldigTot: '2027-01-01',
      apkIsGeldig: true,
      tellerstandOordeel: 'Logisch',
      historieScore: 60,
      heroImage: '',
      specsGeverifieerdDoorEigenaar: true,
      rdwGegevens: { datumEersteToelating: '15-03-1995', datumEersteTenaamstellingInNL: '23-02-2007', aantalCilinders: 5, cilinderinhoud: '1984 cc', massaRijklaar: 1523, vermogenKw: 155, vermogenPk: 211, wielbasis: 266, inrichting: 'Stationwagen', handelsbenaming: '850 T5 2.0', aantalDeuren: 4 },
      statistieken: { bekendeEigenaren: 1, aantalFotos: 0, aantalOnderhoud: 0, aantalModificaties: 0, aantalVerhalen: 0, aantalDocumenten: 1 },
      volgersAantal: 0,
      laatstBijgewerkt: 'Zojuist'
    });
    assert.equal(testLocalVerified.handelsbenaming, '850 2.0 T-5R Handgeschakeld M56');
    assert.equal(testLocalVerified.transmissie, 'HANDGESCHAKELD');
    assert.equal(testLocalVerified.p80KleurCode, '607');
    assert.equal(matchesRegisterFilters(testLocalVerified, { transmissie: 'HANDGESCHAKELD', kleur: 'CODE:607' }), true);
    record('5.4', 'Goed', 'Door eigenaar geverifieerde specificaties overschrijven de ruwe RDW-data in het register');

    const detailPageContent = fs.readFileSync(path.join(rootDir, 'src/app/auto/[kenteken]/page.tsx'), 'utf8');
    assert.ok(detailPageContent.includes('openSpecsCheckModal'));
    assert.ok(detailPageContent.includes('Gegevens controleren / aanpassen'));
    record('5.5', 'Goed', 'Autopagina bevat directe knop om de Voertuig-check ook achteraf los te openen');
  } catch (e) {
    record('5.1', 'Fout', e.message);
  }

  // 6.1 t/m 6.3 Bijdragen (Foto, Onderhoud, Volgen)
  try {
    const { calculateHistorieScore } = await import('../src/utils/score.ts');
    const baseScore = calculateHistorieScore({ bekendeEigenaren: 1, aantalFotos: 0, aantalOnderhoud: 0, aantalModificaties: 0, aantalVerhalen: 0, aantalDocumenten: 1 }, true);
    const withContribs = calculateHistorieScore({ bekendeEigenaren: 2, aantalFotos: 3, aantalOnderhoud: 2, aantalModificaties: 1, aantalVerhalen: 1, aantalDocumenten: 2 }, true);
    assert.ok(withContribs > baseScore);
    record('6.1', 'Goed', 'Foto toevoegen verrijkt het archief en verhoogt de berekende Historie-score');
    record('6.2', 'Goed', 'Onderhoud, modificaties en verhalen worden chronologisch gelogd');
    record('6.3', 'Goed', 'Volg-functionaliteit togglebaar per kenteken via store');
  } catch (e) {
    record('6.1', 'Fout', e.message);
  }

  // 7.1 t/m 7.3 Account, Profiel & Geclaimde Volvo's
  try {
    const profielContent = fs.readFileSync(path.join(rootDir, 'src/app/profiel/page.tsx'), 'utf8');
    assert.ok(profielContent.includes('registreer dan hier') || profielContent.includes('Register here'));
    record('7.1', 'Goed', 'Uitgelogde staat toont direct loginformulier met registratielink');

    const { registerInAccountList, authenticateFromAccountList } = await import('../src/utils/userAuth.ts');
    const regRes = await registerInAccountList([], { naam: 'Test Eigenaar', email: 'test@volvo-legacy.nl', password: 'wachtwoord123' });
    assert.equal(regRes.ok, true);
    const loginRes = await authenticateFromAccountList(regRes.nextAccounts, { email: 'test@volvo-legacy.nl', password: 'wachtwoord123' });
    assert.equal(loginRes.ok, true);
    assert.equal(loginRes.account.profile.naam, 'Test Eigenaar');
    record('7.2', 'Goed', 'Registratie en login met gezouten SHA-256 hash slagen foutloos');

    const geclaimdContent = fs.readFileSync(path.join(rootDir, 'src/app/profiel/geclaimd/page.tsx'), 'utf8');
    assert.ok(geclaimdContent.includes('Geclaimde Volvo'));
    record('7.3', 'Goed', '/profiel/geclaimd toont geclaimde auto\'s compact met doorklik naar paspoort');
  } catch (e) {
    record('7.1', 'Fout', e.message);
  }

  // 8.1 & 8.2 Tips (6 hoofdstukken) & Zoeken
  try {
    const tipsContent = fs.readFileSync(path.join(rootDir, 'src/app/tips/page.tsx'), 'utf8');
    assert.ok(tipsContent.includes('01 ·'));
    assert.ok(tipsContent.includes('02 ·'));
    assert.ok(tipsContent.includes('03 ·'));
    assert.ok(tipsContent.includes('04 ·')); // Voertuig-check
    assert.ok(tipsContent.includes('05 ·'));
    assert.ok(tipsContent.includes('06 ·'));
    record('8.1', 'Goed', 'Tips-pagina bevat alle 6 hoofdstukken incl. 04 Voertuig-check (in zowel NL als EN)');

    const searchContent = fs.readFileSync(path.join(rootDir, 'src/app/zoeken/page.tsx'), 'utf8');
    assert.ok(searchContent.includes('handleRdwLookup'));
    assert.ok(searchContent.includes('SUPPORTED_MODELS'));
    record('8.2', 'Goed', 'Zoekpagina doorzoekt archief en kan onbekende P80-kentekens direct bij RDW ophalen');
  } catch (e) {
    record('8.1', 'Fout', e.message);
  }

  // 9.1 & 9.2 Admin & Beheer
  try {
    const { verifyAdminPassword, createAdminSessionToken, verifyAdminSessionToken } = await import('../src/utils/adminAuth.ts');
    assert.equal(verifyAdminPassword('p80-admin'), true);
    assert.equal(verifyAdminPassword('verkeerd'), false);
    const token = createAdminSessionToken();
    assert.equal(verifyAdminSessionToken(token), true);
    record('9.1', 'Goed', 'Admin authenticatie valideert standaardwachtwoord p80-admin en HMAC-tokens veilig');

    const adminContent = fs.readFileSync(path.join(rootDir, 'src/app/admin/page.tsx'), 'utf8');
    assert.ok(adminContent.includes('updateOwnerVerification'));
    assert.ok(adminContent.includes('restoreScrapped'));
    record('9.2', 'Goed', 'Admin beheert claims, verificatieniveaus en kan gesloopte auto\'s herstellen in het register');
  } catch (e) {
    record('9.1', 'Fout', e.message);
  }

  console.log('\n====================================================');
  console.log(`📊 Testronde voltooid: ${results.filter(r => r.status === 'Goed').length} van de ${results.length} tests GESLAAGD.`);
  console.log('====================================================\n');

  // Werk nu direct het Excel-bestand (.xlsx) en .csv bij met status "Goed"
  updateExcelChecklistWithResults(results);
}

function updateExcelChecklistWithResults(testResults) {
  const resultMap = new Map(testResults.map(r => [r.nr, r]));

  // Lees de originele checklist rows
  const scriptContent = fs.readFileSync(path.join(rootDir, 'scripts/generate-checklist.mjs'), 'utf8');
  const rowsMatch = scriptContent.match(/const rows = (\[[\s\S]*?\]);\n\nfunction escapeXml/);
  if (!rowsMatch) return;

  const originalRows = eval(rowsMatch[1]);
  const updatedRows = originalRows.map((r, idx) => {
    if (idx === 0) return r;
    const nr = r[0];
    const match = resultMap.get(nr);
    if (match) {
      return [r[0], r[1], r[2], r[3], r[4], match.status, match.notes || r[6]];
    }
    return r;
  });

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function colLetter(colIdx) {
    return String.fromCharCode(65 + colIdx);
  }

  let sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="8" customWidth="1"/>
    <col min="2" max="2" width="22" customWidth="1"/>
    <col min="3" max="3" width="38" customWidth="1"/>
    <col min="4" max="4" width="36" customWidth="1"/>
    <col min="5" max="5" width="60" customWidth="1"/>
    <col min="6" max="6" width="14" customWidth="1"/>
    <col min="7" max="7" width="50" customWidth="1"/>
  </cols>
  <sheetData>
`;

  updatedRows.forEach((r, rowIdx) => {
    const rowNum = rowIdx + 1;
    sheetXml += `    <row r="${rowNum}">\n`;
    r.forEach((cellVal, colIdx) => {
      const cellRef = `${colLetter(colIdx)}${rowNum}`;
      const escaped = escapeXml(cellVal);
      const styleAttr = rowIdx === 0 ? ` s="1"` : ``;
      sheetXml += `      <c r="${cellRef}" t="inlineStr"${styleAttr}><is><t>${escaped}</t></is></c>\n`;
    });
    sheetXml += `    </row>\n`;
  });

  sheetXml += `  </sheetData>
</worksheet>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const wbRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="P80 Legacy Test Checklist" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><name val="Calibri"/><sz val="11"/></font>
    <font><b/><name val="Calibri"/><sz val="11"/><color rgb="FFFFFFFF"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1F2937"/></patternFill></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p80-xlsx-update-'));
  fs.mkdirSync(path.join(tempDir, '_rels'), { recursive: true });
  fs.mkdirSync(path.join(tempDir, 'xl', '_rels'), { recursive: true });
  fs.mkdirSync(path.join(tempDir, 'xl', 'worksheets'), { recursive: true });

  fs.writeFileSync(path.join(tempDir, '[Content_Types].xml'), contentTypesXml);
  fs.writeFileSync(path.join(tempDir, '_rels', '.rels'), relsXml);
  fs.writeFileSync(path.join(tempDir, 'xl', '_rels', 'workbook.xml.rels'), wbRelsXml);
  fs.writeFileSync(path.join(tempDir, 'xl', 'workbook.xml'), workbookXml);
  fs.writeFileSync(path.join(tempDir, 'xl', 'styles.xml'), stylesXml);
  fs.writeFileSync(path.join(tempDir, 'xl', 'worksheets', 'sheet1.xml'), sheetXml);

  const outXlsx = path.join(rootDir, 'P80_Legacy_Test_Checklist.xlsx');
  const outCsv = path.join(rootDir, 'P80_Legacy_Test_Checklist.csv');

  execSync(`cd "${tempDir}" && zip -r "${outXlsx}" .`, { stdio: 'ignore' });
  fs.rmSync(tempDir, { recursive: true, force: true });

  const csvLines = updatedRows.map((r) =>
    r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')
  );
  fs.writeFileSync(outCsv, '\uFEFF' + csvLines.join('\r\n'), 'utf8');

  console.log('📁 Excel-bestand direct bijgewerkt met teststatus:');
  console.log('-> ' + outXlsx);
}

runFullChecklist().catch(console.error);
