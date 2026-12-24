import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  P80_COLORS,
  RDW_KLEUREN,
  formatVerifiedColorDisplay,
  getP80ColorsForRdw,
  getP80ColorsForVehicle,
  getP80ColorByCode,
  normalizeColorDisplayLabel,
  resolveVehicleColor
} from '../src/data/p80Colors.ts';
import { getCompleteSurvivalRegister } from '../src/data/rdwSurvivalRegister.ts';

describe('P80 Colors & RDW Color Mapping', () => {
  it('maps all primary RDW colors to at least one P80 OEM color', () => {
    assert.ok(P80_COLORS.length >= 25, 'P80 palette must contain all factory colors');
    const requiredRdwColors = [
      'BLAUW',
      'ROOD',
      'ZWART',
      'GRIJS',
      'GROEN',
      'WIT',
      'GEEL',
      'SAFFRAAN',
      'ORANJE',
      'BRUIN',
      'BEIGE',
      'PAARS'
    ];

    for (const rdw of requiredRdwColors) {
      assert.ok(RDW_KLEUREN[rdw as keyof typeof RDW_KLEUREN], `RDW color ${rdw} must be defined`);
      const p80List = getP80ColorsForRdw(rdw);
      assert.ok(p80List.length > 0, `RDW color ${rdw} must map to at least one P80 color`);
    }
  });

  it('correctly maps iconic P80 colors (T-Gul, Saffron, Laser Blue, Dark Olive)', () => {
    // 607 T-Gul Cream Yellow -> GEEL (850 only)
    const yellow = getP80ColorByCode('607');
    assert.ok(yellow);
    assert.equal(yellow.rdwKleur, 'GEEL');
    assert.equal(yellow.naam, 'Cream Yellow');
    assert.deepEqual(yellow.modellen, ['850']);

    // Geen enkele P80 kleur heeft nog dubbele haakjes in naam
    for (const c of P80_COLORS) {
      assert.equal(c.naam.includes('('), false, `Color ${c.code} (${c.naam}) should not contain parentheses`);
    }
    assert.equal(
      normalizeColorDisplayLabel('Saffron Pearl (Saffraan) (435)', '435'),
      'Saffron Pearl · 435'
    );
    assert.equal(
      formatVerifiedColorDisplay('Ember black', undefined, true),
      'Ember Black · custom'
    );
    assert.equal(
      formatVerifiedColorDisplay('Nautic Blue / Polarctic Blue · 417 / 444', undefined, true),
      'Nautic Blue / Polarctic Blue · 417 / 444'
    );

    // 435 Saffron Pearl -> SAFFRAAN (S70, V70, C70 only - never 850)
    const saffron = getP80ColorByCode('435');
    assert.ok(saffron);
    assert.equal(saffron.rdwKleur, 'SAFFRAAN');
    assert.ok(!saffron.modellen.includes('850'), 'Saffron 435 was never offered on 850');

    // 423 Autumn Gold Pearl -> BRUIN (850 1995-1997)
    const autumnGold = getP80ColorByCode('423');
    assert.ok(autumnGold);
    assert.equal(autumnGold.rdwKleur, 'BRUIN');
    assert.deepEqual(autumnGold.modellen, ['850']);

    // 441 Laser Blue Metallic -> BLAUW (uitsluitend MY1999-2000 V70 R AWD, NOOIT S70 R)
    const laserBlue = getP80ColorByCode('441');
    assert.ok(laserBlue);
    assert.equal(laserBlue.rdwKleur, 'BLAUW');
    assert.deepEqual(laserBlue.modellen, ['V70']);
    assert.deepEqual(laserBlue.jaren, [1999, 2000]);

    // 417 Nautic Blue Pearl -> BLAUW
    const nauticBlue = getP80ColorByCode('417');
    assert.ok(nauticBlue);
    assert.equal(nauticBlue.rdwKleur, 'BLAUW');

    // 421 Dark Olive Pearl -> GROEN
    const darkOlive = getP80ColorByCode('421');
    assert.ok(darkOlive);
    assert.equal(darkOlive.rdwKleur, 'GROEN');
  });

  it('resolveVehicleColor identifies color accurately by RDW color, model, trim, and build year', () => {
    // 850 T-5R with yellow (including RDW spacing "850T 5-R")
    const gulRes = resolveVehicleColor('GEEL', '850 T-5R ESTATE', '850', 1995);
    assert.equal(gulRes.rdwKleur, 'GEEL');
    assert.equal(gulRes.p80Kleur?.code, '607');

    const gulSpacedRes = resolveVehicleColor('GEEL', '850T 5-R', '850', 1995);
    assert.equal(gulSpacedRes.p80Kleur?.code, '607');

    // Single-color 1996 850 in ORANJE maps to BRUIN / Autumn Gold Pearl · 423, NEVER Saffron (435)!
    const orange850 = resolveVehicleColor('ORANJE', '850 2.5 T AUT.', '850', 1996);
    assert.equal(orange850.rdwKleur, 'BRUIN');
    assert.equal(orange850.p80Kleur?.code, '423');
    assert.equal(orange850.displayName, 'Autumn Gold Pearl · 423');

    // Two-tone 1996 850 (ORANJE + GROEN) stays ORANJE as non-standard company/two-tone color
    const twoTone850 = resolveVehicleColor('ORANJE', '850 2.5 T AUT.', '850', 1996, 'GROEN');
    assert.equal(twoTone850.rdwKleur, 'ORANJE');
    assert.equal(twoTone850.displayName, 'Oranje · tweekleurig / bedrijfskleur');

    // Vehicle-specific picker for 1996 850 ORANJE excludes 435 Saffron
    const picker850Orange = getP80ColorsForVehicle('ORANJE', '850', 1996).map((c) => c.code);
    assert.deepEqual(picker850Orange, ['423']);

    // Laser Blue explicit vs V70 R by build year (1998 vs 1999-2000)
    const blueRes = resolveVehicleColor('BLAUW', 'V70 R AWD LASER BLUE', 'V70', 1999);
    assert.equal(blueRes.rdwKleur, 'BLAUW');
    assert.equal(blueRes.p80Kleur?.code, '441');

    const v70rBlue98 = resolveVehicleColor('BLAUW', 'V70 R', 'V70', 1998);
    assert.equal(v70rBlue98.p80Kleur?.code, '417');
    assert.equal(v70rBlue98.displayName, 'Nautic Blue Pearl · 417');

    const v70rBlue00 = resolveVehicleColor('BLAUW', 'V70 R AWD', 'V70', 2000);
    assert.equal(v70rBlue00.displayName, 'Laser Blue / Nautic Blue · 441 / 417');

    // S70 R (sedan, zoals XN-HR-12) is NOOIT in Laser Blue geleverd; altijd 417 Nautic Blue Pearl
    const s70rBlue99 = resolveVehicleColor('BLAUW', 'S70 2.3 R', 'S70', 1999);
    assert.equal(s70rBlue99.p80Kleur?.code, '417');
    assert.equal(s70rBlue99.displayName, 'Nautic Blue Pearl · 417');

    // Standard RDW Blauw on 850 (1992 vs 1995)
    const earlyBlue850 = resolveVehicleColor('BLAUW', '850 GLT', '850', 1992);
    assert.equal(earlyBlue850.displayName, 'Dark Blue / Fjord Blue · 406 / 415');

    const genBlue850 = resolveVehicleColor('BLAUW', '850 2.0 I 20V', '850', 1995);
    assert.equal(genBlue850.rdwKleur, 'BLAUW');
    assert.equal(genBlue850.displayName, 'Nautic Blue / Midnight Blue · 417 / 604');
    assert.equal(genBlue850.p80Kleur, undefined);
    assert.ok(genBlue850.hex);

    // Standard RDW Groen on V70 (1998 vs 2000)
    const genGreenV7098 = resolveVehicleColor('GROEN', 'V70 2.5', 'V70', 1998);
    assert.equal(genGreenV7098.displayName, 'Dark Olive / Tropic Green · 421 / 412');

    const genGreenV7000 = resolveVehicleColor('GROEN', 'V70 2.4', 'V70', 2000);
    assert.equal(genGreenV7000.displayName, 'Dark Olive / Scarab Green · 421 / 447');

    // Green 850 T-5R is uniquely Dark Olive Pearl · 421
    const greenT5r = resolveVehicleColor('GROEN', '850 T5 R 2.3', '850', 1995);
    assert.equal(greenT5r.rdwKleur, 'GROEN');
    assert.equal(greenT5r.p80Kleur?.code, '421');
    assert.equal(greenT5r.displayName, 'Dark Olive Pearl · 421');

    // C70 1998-2000 registered as GEEL or BRUIN maps to SAFFRAAN / Saffron Pearl · 435,
    // whereas 2002 C70 registered as GEEL maps to Maya Yellow Pearl · 451
    const c70Geel98 = resolveVehicleColor('GEEL', 'C70', 'C70', 1998);
    assert.equal(c70Geel98.rdwKleur, 'SAFFRAAN');
    assert.equal(c70Geel98.p80Kleur?.code, '435');
    assert.equal(c70Geel98.displayName, 'Saffron Pearl · 435');

    const c70Geel02 = resolveVehicleColor('GEEL', 'C70', 'C70', 2002);
    assert.equal(c70Geel02.rdwKleur, 'GEEL');
    assert.equal(c70Geel02.p80Kleur?.code, '451');
    assert.equal(c70Geel02.displayName, 'Maya Yellow Pearl · 451');

    const c70Bruin99 = resolveVehicleColor('BRUIN', 'C70', 'C70', 1999);
    assert.equal(c70Bruin99.rdwKleur, 'SAFFRAAN');
    assert.equal(c70Bruin99.p80Kleur?.code, '435');

    // Non-R base V70 2.5 10V in GEEL stays GEEL (not Saffron 435)
    const baseV70Geel = resolveVehicleColor('GEEL', 'V70 2.5 10V (144 pk)', 'V70', 1998);
    assert.equal(baseV70Geel.rdwKleur, 'GEEL');
    assert.ok(!baseV70Geel.displayName.includes('Saffron'));

    // C70 registered as BEIGE in RDW stays BEIGE and displays champagne/sandstone factory codes (437 / 425)
    const c70Beige = resolveVehicleColor('BEIGE', 'C70 COUPE', 'C70', 1999);
    assert.equal(c70Beige.rdwKleur, 'BEIGE');
    assert.equal(c70Beige.displayName, 'Sandstone / Champagne Metallic · 437 / 425');
    assert.equal(c70Beige.hex, '#D4B996');

    const beigeOptions = getP80ColorsForRdw('BEIGE').map((c) => c.code);
    assert.ok(beigeOptions.includes('425'), '425 Champagne Metallic must be selectable under BEIGE');
    assert.ok(beigeOptions.includes('437'), '437 Sandstone Pearl must be selectable under BEIGE');
    assert.ok(beigeOptions.includes('446'), '446 Ash Gold Pearl must be selectable under BEIGE');
  });
});

describe('Complete P80 RDW Survival Register', () => {
  it('contains a rich set of cars covering all P80 models with unique plates', () => {
    const register = getCompleteSurvivalRegister();
    assert.ok(register.length >= 18, 'Offline RDW fallback register must contain at least 18 cars');

    const plates = register.map((c) => c.cleanKenteken);
    const unique = new Set(plates);
    assert.equal(plates.length, unique.size, 'All license plates must be unique');

    // Models present
    const models = new Set(register.map((c) => c.model));
    assert.ok(models.has('850'), 'Must contain 850');
    assert.ok(models.has('S70'), 'Must contain S70');
    assert.ok(models.has('V70'), 'Must contain V70');
    assert.ok(models.has('C70'), 'Must contain C70');
  });

  it('covers both active APK and expired/project survival statuses', () => {
    const register = getCompleteSurvivalRegister();
    const withApk = register.filter((c) => c.apkIsGeldig);
    const withoutApk = register.filter((c) => !c.apkIsGeldig);

    assert.ok(withApk.length > 0, 'Must have cars with valid APK');
    assert.ok(withoutApk.length > 0, 'Must have cars without APK (survivors/projects)');
  });

  it('covers all main RDW colors across the register', () => {
    const register = getCompleteSurvivalRegister();
    const colors = new Set(register.map((c) => c.rdwKleur));

    assert.ok(colors.has('GEEL'), 'Must include Yellow');
    assert.ok(colors.has('BLAUW'), 'Must include Blue');
    assert.ok(colors.has('SAFFRAAN'), 'Must include Saffron');
    assert.ok(colors.has('ROOD'), 'Must include Red');
    assert.ok(colors.has('GROEN'), 'Must include Green');
    assert.ok(colors.has('ZWART'), 'Must include Black');
    assert.ok(colors.has('GRIJS'), 'Must include Grey');
    assert.ok(colors.has('WIT'), 'Must include White');
  });

  it('starts with pure RDW-register vehicles only (zero pre-filled community cars)', () => {
    const register = getCompleteSurvivalRegister();
    const community = register.filter((c) => !c.isRdwRegisterOnly);
    const rdwOnly = register.filter((c) => c.isRdwRegisterOnly);

    assert.equal(community.length, 0, 'Must start with zero pre-filled community cars');
    assert.ok(rdwOnly.length >= 18, 'Must include RDW register fallback cars');
  });
});
