import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveOwnerSlots } from '../src/utils/ownerSlots.ts';
import type { EigenaarRecord, RDWVoertuigGegevens } from '../src/types/volvo.ts';

const BASE_RDW: RDWVoertuigGegevens = {
  datumEersteToelating: '23-09-1998',
  datumEersteTenaamstellingInNL: '23-09-1998',
  datumTenaamstelling: '04-04-2003',
  aantalCilinders: 5,
  cilinderinhoud: '2319 cc',
  massaRijklaar: 1599,
  vermogenKw: 184,
  vermogenPk: 250,
  wielbasis: 266,
  inrichting: 'Stationwagen',
  handelsbenaming: 'V70',
  aantalDeuren: 4,
};

describe('RDW Owner Time Slots (Optie A)', () => {
  it('generates open 1st owner and open current owner RDW anchor slots when unclaimed', () => {
    const slots = resolveOwnerSlots(BASE_RDW, []);

    assert.equal(slots.isSingleOwnerSinceNewNl, false);
    assert.equal(slots.isImport, false);
    assert.equal(slots.firstOwnerSlot.claimedOwner, null);
    assert.equal(slots.firstOwnerSlot.suggestedPeriode, '23-09-1998 - 04-04-2003');
    assert.ok(slots.currentOwnerSlot);
    assert.equal(slots.currentOwnerSlot.claimedOwner, null);
    assert.equal(slots.currentOwnerSlot.suggestedPeriode, '04-04-2003 - heden');
  });

  it('matches claimed 1st, intermediate, and current owners in chronological order', () => {
    const owners: EigenaarRecord[] = [
      {
        id: 'o3',
        carKenteken: 'XB-JD-69',
        naam: 'Robin',
        periode: '04-04-2003 - heden',
        isHuidig: true,
        slotType: 'huidig',
        verificatieNiveau: 3,
        verificatieLabel: 'Geverifieerd',
        bijdragenAantal: 5,
      },
      {
        id: 'o2b',
        carKenteken: 'XB-JD-69',
        naam: 'Peter',
        periode: '2001 - 2003',
        isHuidig: false,
        slotType: 'tussenliggend',
        verificatieNiveau: 2,
        verificatieLabel: 'Community bevestigd',
        bijdragenAantal: 1,
      },
      {
        id: 'o2a',
        carKenteken: 'XB-JD-69',
        naam: 'Sander',
        periode: '1999 - 2001',
        isHuidig: false,
        slotType: 'tussenliggend',
        verificatieNiveau: 1,
        verificatieLabel: 'Niet bevestigd',
        bijdragenAantal: 1,
      },
      {
        id: 'o1',
        carKenteken: 'XB-JD-69',
        naam: 'Jan',
        periode: '23-09-1998 - 1999',
        isHuidig: false,
        slotType: 'eerste_nl',
        verificatieNiveau: 3,
        verificatieLabel: 'Geverifieerd',
        bijdragenAantal: 2,
      },
    ];

    const slots = resolveOwnerSlots(BASE_RDW, owners);
    assert.equal(slots.firstOwnerSlot.claimedOwner?.naam, 'Jan');
    assert.equal(slots.currentOwnerSlot?.claimedOwner?.naam, 'Robin');
    assert.deepEqual(
      slots.intermediateOwners.map((o) => o.naam),
      ['Sander', 'Peter']
    );
  });

  it('combines into a single slot when 1st Dutch owner is still the current RDW owner', () => {
    const singleOwnerRdw: RDWVoertuigGegevens = {
      ...BASE_RDW,
      datumEersteToelating: '18-01-1995',
      datumEersteTenaamstellingInNL: '18-01-1995',
      datumTenaamstelling: '18-01-1995',
    };

    const slots = resolveOwnerSlots(singleOwnerRdw, []);
    assert.equal(slots.isSingleOwnerSinceNewNl, true);
    assert.equal(slots.currentOwnerSlot, null);
    assert.equal(slots.firstOwnerSlot.isHuidig, true);
    assert.equal(slots.firstOwnerSlot.suggestedPeriode, '18-01-1995 - heden');
  });

  it('never leaks duplicate current-owner rows (such as 47-TX-FX claim + project race) into intermediate former owners', () => {
    const dupOwners: EigenaarRecord[] = [
      {
        id: 'owner-2',
        carKenteken: '47-TX-FX',
        userId: 'uid-kylian',
        naam: 'Kylian M.',
        periode: '28-10-2015 - heden',
        isHuidig: true,
        slotType: 'huidig',
        verificatieNiveau: 3,
        verificatieLabel: 'Geverifieerd',
        bijdragenAantal: 1,
        opmerking: 'Aangemeld als projectauto in herstel',
      },
      {
        id: 'owner-1',
        carKenteken: '47-TX-FX',
        userId: 'uid-kylian',
        naam: 'Kylian M.',
        periode: '28-10-2015 - heden',
        isHuidig: true,
        slotType: 'huidig',
        verificatieNiveau: 3,
        verificatieLabel: 'Geverifieerd',
        bijdragenAantal: 1,
        opmerking: 'Huidige eigenaar geregistreerd',
      },
    ];

    const slots = resolveOwnerSlots(BASE_RDW, dupOwners);
    assert.equal(slots.currentOwnerSlot?.claimedOwner?.naam, 'Kylian M.');
    assert.equal(slots.intermediateOwners.length, 0);
  });
});
