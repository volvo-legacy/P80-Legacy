import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cleanKenteken, formatKenteken, isClassicVolvoModel, getTodayYyyyMmDd } from '../src/utils/kenteken.ts';

describe('Kenteken Utilities', () => {
  it('cleanKenteken removes dashes and special characters and capitalizes', () => {
    assert.equal(cleanKenteken('ls-nb-44'), 'LSNB44');
    assert.equal(cleanKenteken(' tj fd 82 '), 'TJFD82');
    assert.equal(cleanKenteken('12-abc-3'), '12ABC3');
  });

  it('formatKenteken properly formats 6-character Dutch license plates', () => {
    assert.equal(formatKenteken('LSNB44'), 'LS-NB-44');
    assert.equal(formatKenteken('tjfd82'), 'TJ-FD-82');
    assert.equal(formatKenteken('19HND3'), '19-HND-3');
    assert.equal(formatKenteken('3KHK45'), '3-KHK-45');
    assert.equal(formatKenteken('SHORT'), 'SHORT');
  });

  it('getTodayYyyyMmDd formats dates correctly to YYYYMMDD string', () => {
    const fixedDate = new Date(2026, 10, 19); // month index 10 = November
    assert.equal(getTodayYyyyMmDd(fixedDate), '20261119');

    const todayStr = getTodayYyyyMmDd();
    assert.match(todayStr, /^\d{8}$/);
  });

  it('isClassicVolvoModel correctly identifies P80 classic Volvo models', () => {
    const res850 = isClassicVolvoModel('850 T-5R SEDAN', 'VOLVO');
    assert.equal(res850.isVolvo, true);
    assert.equal(res850.isSupportedModel, true);
    assert.equal(res850.detectedModel, '850');

    const resV70 = isClassicVolvoModel('V70 2.5T AWD', 'VOLVO');
    assert.equal(resV70.isVolvo, true);
    assert.equal(resV70.isSupportedModel, true);
    assert.equal(resV70.detectedModel, 'V70');

    const resS70 = isClassicVolvoModel('S70 2.0 10V', 'VOLVO');
    assert.equal(resS70.isVolvo, true);
    assert.equal(resS70.isSupportedModel, true);
    assert.equal(resS70.detectedModel, 'S70');

    const resC70 = isClassicVolvoModel('C70 CONVERTIBLE 2.3 T5', 'VOLVO');
    assert.equal(resC70.isVolvo, true);
    assert.equal(resC70.isSupportedModel, true);
    assert.equal(resC70.detectedModel, 'C70');

    const resXC70 = isClassicVolvoModel('XC70 2.5T AWD', 'VOLVO');
    assert.equal(resXC70.isVolvo, true);
    assert.equal(resXC70.isSupportedModel, false);
    assert.equal(resXC70.detectedModel, null);

    const resXC90 = isClassicVolvoModel('XC90 D5', 'VOLVO');
    assert.equal(resXC90.isVolvo, true);
    assert.equal(resXC90.isSupportedModel, false);
    assert.equal(resXC90.detectedModel, null);

    const resBMW = isClassicVolvoModel('325I COUPE', 'BMW');
    assert.equal(resBMW.isVolvo, false);
    assert.equal(resBMW.isSupportedModel, false);
    assert.equal(resBMW.detectedModel, null);
  });
});
