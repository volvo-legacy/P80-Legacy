import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRdwRegisterWhereClause,
  mapRdwRowToRegisterVehicle,
  matchesRegisterFilters,
} from '../src/utils/rdwRegister.ts';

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
  });
});
