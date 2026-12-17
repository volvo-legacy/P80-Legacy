import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { translateDynamicValue } from '../src/i18n/translate.ts';
import { resolveOwnerSlots } from '../src/utils/ownerSlots.ts';

describe('NL / EN Bilingual Support', () => {
  it('leaves Dutch dynamic values untouched in nl mode and translates cleanly in en mode', () => {
    assert.equal(translateDynamicValue('Handgeschakeld (5-bak)', 'nl'), 'Handgeschakeld (5-bak)');
    assert.equal(translateDynamicValue('Handgeschakeld (5-bak)', 'en'), 'Manual (5-speed)');
    assert.equal(translateDynamicValue('Automaat (4-traps)', 'en'), 'Automatic (4-speed)');
    assert.equal(
      translateDynamicValue('2.3 B5234T3 5-cilinder Turbo (240 pk)', 'en'),
      '2.3 B5234T3 5-cylinder Turbo (240 hp)'
    );
    assert.equal(
      translateDynamicValue('Geldig tot 20-12-2026', 'en'),
      'Valid until 20-12-2026'
    );
    assert.equal(
      translateDynamicValue('Oranje (afwijkend / bedrijfskleur)', 'en'),
      'Orange (non-standard / fleet color)'
    );
    assert.equal(translateDynamicValue('Stationwagen', 'en'), 'Estate');
    assert.equal(
      translateDynamicValue('Bijna klaar voor APK-keuring', 'en'),
      'Nearly ready for MOT inspection'
    );
  });

  it('translates RDW owner slots into English when lang is en', () => {
    const slotsEn = resolveOwnerSlots(
      {
        datumEersteToelating: '11-02-1998',
        datumEersteTenaamstellingInNL: '27-04-2011',
        datumTenaamstelling: '18-10-2026',
        aantalCilinders: 5,
        cilinderinhoud: '2319 cc',
        massaRijklaar: 1540,
        vermogenKw: 176,
        vermogenPk: 240,
        wielbasis: 266,
        inrichting: 'Sedan',
        handelsbenaming: 'S70',
        aantalDeuren: 4,
      },
      [],
      'en'
    );

    assert.equal(slotsEn.firstOwnerSlot.label, '1st Owner in the Netherlands');
    assert.equal(slotsEn.firstOwnerSlot.sublabel, 'RDW start date: 27-04-2011');
    assert.equal(slotsEn.currentOwnerSlot?.label, 'Current owner');
    assert.equal(slotsEn.currentOwnerSlot?.suggestedPeriode, '18-10-2026 - present');
  });
});
