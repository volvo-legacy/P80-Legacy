import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  P80_COLORS,
  RDW_KLEUREN,
  getP80ColorsForRdw,
  getP80ColorByCode,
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
      'ORANJE',
      'BRUIN',
      'PAARS'
    ];

    for (const rdw of requiredRdwColors) {
      assert.ok(RDW_KLEUREN[rdw as keyof typeof RDW_KLEUREN], `RDW color ${rdw} must be defined`);
      const p80List = getP80ColorsForRdw(rdw);
      assert.ok(p80List.length > 0, `RDW color ${rdw} must map to at least one P80 color`);
    }
  });

  it('correctly maps iconic P80 colors (T-Gul, Saffron, Laser Blue, Dark Olive)', () => {
    // 607 T-Gul Cream Yellow -> GEEL
    const yellow = getP80ColorByCode('607');
    assert.ok(yellow);
    assert.equal(yellow.rdwKleur, 'GEEL');
    assert.equal(yellow.naam, 'Cream Yellow (T-Gul)');

    // 435 Saffron Pearl -> ORANJE
    const saffron = getP80ColorByCode('435');
    assert.ok(saffron);
    assert.equal(saffron.rdwKleur, 'ORANJE');

    // 417 Laser Blue Pearl -> BLAUW
    const laserBlue = getP80ColorByCode('417');
    assert.ok(laserBlue);
    assert.equal(laserBlue.rdwKleur, 'BLAUW');

    // 421 Dark Olive Pearl -> GROEN
    const darkOlive = getP80ColorByCode('421');
    assert.ok(darkOlive);
    assert.equal(darkOlive.rdwKleur, 'GROEN');
  });

  it('resolveVehicleColor identifies color from RDW string and context', () => {
    // 850 T-5R with yellow
    const gulRes = resolveVehicleColor('GEEL', '850 T-5R ESTATE');
    assert.equal(gulRes.rdwKleur, 'GEEL');
    assert.equal(gulRes.p80Kleur?.code, '607');

    // Laser Blue
    const blueRes = resolveVehicleColor('BLAUW', 'V70 R AWD LASER BLUE');
    assert.equal(blueRes.rdwKleur, 'BLAUW');
    assert.equal(blueRes.p80Kleur?.code, '417');

    // Generic RDW Blauw
    const genBlue = resolveVehicleColor('BLAUW');
    assert.equal(genBlue.rdwKleur, 'BLAUW');
    assert.ok(genBlue.hex);
  });
});

describe('Complete P80 RDW Survival Register', () => {
  it('contains a rich set of cars covering all P80 models with unique plates', () => {
    const register = getCompleteSurvivalRegister();
    assert.ok(register.length >= 20, 'Register must contain at least 20 cars');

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
    assert.ok(colors.has('ORANJE'), 'Must include Orange');
    assert.ok(colors.has('ROOD'), 'Must include Red');
    assert.ok(colors.has('GROEN'), 'Must include Green');
    assert.ok(colors.has('ZWART'), 'Must include Black');
    assert.ok(colors.has('GRIJS'), 'Must include Grey');
    assert.ok(colors.has('WIT'), 'Must include White');
  });

  it('includes both community-enriched and pure RDW-register vehicles', () => {
    const register = getCompleteSurvivalRegister();
    const community = register.filter((c) => !c.isRdwRegisterOnly);
    const rdwOnly = register.filter((c) => c.isRdwRegisterOnly);

    assert.ok(community.length >= 6, 'Must include community enriched cars');
    assert.ok(rdwOnly.length >= 10, 'Must include RDW register only cars');
  });
});
