import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateHistorieScore } from '../src/utils/score.ts';
import { cleanKenteken, formatKenteken } from '../src/utils/kenteken.ts';
import {
  INITIAL_CARS,
  INITIAL_PHOTOS,
  INITIAL_OWNERS,
  INITIAL_TIMELINE_EVENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_USER_PROFILE,
} from '../src/data/mockVolvoData.ts';
import { getCompleteSurvivalRegister } from '../src/data/rdwSurvivalRegister.ts';

describe('Volvo Platform Domain Logic', () => {
  it('starts with a clean empty archive and zero pre-filled contributions or profile stats', () => {
    assert.equal(INITIAL_CARS.length, 0, 'INITIAL_CARS must start empty');
    assert.equal(INITIAL_PHOTOS.length, 0, 'INITIAL_PHOTOS must start empty');
    assert.equal(INITIAL_OWNERS.length, 0, 'INITIAL_OWNERS must start empty');
    assert.equal(INITIAL_TIMELINE_EVENTS.length, 0, 'INITIAL_TIMELINE_EVENTS must start empty');
    assert.equal(INITIAL_NOTIFICATIONS.length, 0, 'INITIAL_NOTIFICATIONS must start empty');

    assert.equal(INITIAL_USER_PROFILE.volvosGehad, 0);
    assert.equal(INITIAL_USER_PROFILE.fotosToegevoegd, 0);
    assert.equal(INITIAL_USER_PROFILE.verhalenGeschreven, 0);
    assert.equal(INITIAL_USER_PROFILE.onderhoudsActies, 0);
    assert.equal(INITIAL_USER_PROFILE.gevolgdeKentekens.length, 0);
  });

  it('ensures offline RDW fallback register contains only pure RDW-register vehicles with zero stock URLs', () => {
    const regCars = getCompleteSurvivalRegister();
    assert.ok(regCars.length >= 15);
    for (const car of regCars) {
      assert.equal(car.isRdwRegisterOnly, true);
      assert.equal(car.heroImage, '');
    }
  });

  it('correctly evaluates APK status impact on historie score for RDW register cars', () => {
    for (const car of getCompleteSurvivalRegister()) {
      const calculated = calculateHistorieScore(car.statistieken, car.apkIsGeldig);
      assert.ok(calculated >= 0 && calculated <= 100);
      const withoutApk = calculateHistorieScore(car.statistieken, false);
      if (car.apkIsGeldig) {
        assert.ok(calculated >= withoutApk);
      }
    }
  });

  it('formats Dutch license plates across multiple common generations', () => {
    assert.equal(formatKenteken('XBJD69'), 'XB-JD-69');
    assert.equal(formatKenteken('J554NJ'), 'J-554-NJ');
    assert.equal(formatKenteken('RJ878G'), 'RJ-878-G');
    assert.equal(cleanKenteken('XB-JD-69'), 'XBJD69');
  });
});
