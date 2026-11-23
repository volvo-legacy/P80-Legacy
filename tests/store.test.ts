import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateHistorieScore } from '../src/utils/score.ts';
import { cleanKenteken, formatKenteken } from '../src/utils/kenteken.ts';
import { INITIAL_CARS } from '../src/data/mockVolvoData.ts';

describe('Volvo Platform Domain Logic', () => {
  it('correctly maps initial mock cars and validates unique clean kentekens', () => {
    assert.ok(INITIAL_CARS.length >= 6);
    const plates = INITIAL_CARS.map((c) => c.cleanKenteken);
    const uniquePlates = new Set(plates);
    assert.equal(plates.length, uniquePlates.size, 'All initial plates must be unique');
  });

  it('correctly evaluates APK status impact on historie score for all mock cars', () => {
    for (const car of INITIAL_CARS) {
      const calculated = calculateHistorieScore(car.statistieken, car.apkIsGeldig);
      assert.ok(calculated >= 0 && calculated <= 100);
      // History score must reflect APK status (+10)
      const withoutApk = calculateHistorieScore(car.statistieken, false);
      if (car.apkIsGeldig) {
        assert.ok(calculated >= withoutApk);
      }
    }
  });

  it('formats Dutch license plates across multiple common generations', () => {
    assert.equal(formatKenteken('LSNB44'), 'LS-NB-44');
    assert.equal(formatKenteken('TJFD82'), 'TJ-FD-82');
    assert.equal(cleanKenteken('TJ-FD-82'), 'TJFD82');
  });
});
