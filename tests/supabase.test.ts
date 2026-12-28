import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeNotifPrefsIntoReadIds,
  extractNotifPrefsFromReadIds,
  isSupabaseConfigured,
  isUuid,
  uploadVehicleMedia,
} from '../src/lib/supabase.ts';
import { VolvoStore } from '../src/lib/store.ts';

describe('Supabase Client & Media Fallback', () => {
  it('detects unconfigured Supabase gracefully when env vars are missing', () => {
    // In local unit test run, env vars are not set
    assert.equal(typeof isSupabaseConfigured, 'boolean');
  });

  it('fallback media upload produces a valid base64 data URL', async () => {
    // Create a mock File object
    const fileContent = 'mock-image-data-binary';
    const blob = new Blob([fileContent], { type: 'image/png' });
    const file = new File([blob], 'test-850.png', { type: 'image/png' });

    const result = await uploadVehicleMedia(file, 'LSNB44');
    assert.ok(result.url, 'Result should contain a url');
    assert.ok(
      result.url.startsWith('data:image/png;base64,') || result.url.startsWith('http'),
      'URL should be data URI or valid URL'
    );
  });

  it('validates Supabase UUID format accurately', () => {
    assert.equal(isUuid('550e8400-e29b-41d4-a716-446655440000'), true);
    assert.equal(isUuid('usr-1797503500-abcde'), false);
    assert.equal(isUuid(''), false);
    assert.equal(isUuid(null), false);
  });

  it('matches claimed cars and live profile counters across devices by normalized email', async () => {
    const reg = await VolvoStore.registerUser({
      naam: 'Dirk Test',
      email: 'Dirk.Test@Example.com',
      password: 'veilig-wachtwoord',
    });
    assert.equal(reg.ok, true);

    VolvoStore.claimVolvo({
      kenteken: 'TJ-FN-04',
      naam: 'Dirk Test',
      periode: '2024 - heden',
      isHuidig: true,
      slotType: 'huidig',
      verificatieNiveau: 1,
    });

    const claimed = VolvoStore.getUserClaimedCars();
    assert.equal(claimed.length, 1);
    assert.equal(claimed[0].cleanKenteken, 'TJFN04');
    assert.equal(claimed[0].claim.userEmail, 'dirk.test@example.com');

    const profile = VolvoStore.getCurrentUser();
    assert.ok(profile);
    assert.equal(profile.volvosGehad, 1);
  });

  it('allows admin to link an unlinked claim to an account email via linkOwnerToAccount', () => {
    const ownersBefore = VolvoStore.getAllOwners();
    assert.ok(ownersBefore.length > 0);
    const targetId = ownersBefore[0].id;

    const invalid = VolvoStore.linkOwnerToAccount(targetId, 'geen-geldig-email');
    assert.equal(invalid.ok, false);

    const linked = VolvoStore.linkOwnerToAccount(targetId, '  Johan@VolvoClub.NL ', 'Johan');
    assert.equal(linked.ok, true);
    assert.equal(linked.linkedEmail, 'johan@volvoclub.nl');

    const updated = VolvoStore.getAllOwners().find((o) => o.id === targetId);
    assert.ok(updated);
    assert.equal(updated.userEmail, 'johan@volvoclub.nl');
    assert.equal(updated.naam, 'Johan');
  });

  it('stores user theme preference per account profile and reverts to default light on logout', async () => {
    const reg = await VolvoStore.registerUser({
      naam: 'Thema Tester',
      email: 'thema.tester@example.com',
      password: 'veilig-wachtwoord',
    });
    assert.equal(reg.ok, true);

    VolvoStore.updateUserProfile({ thema: 'dark' });
    const profile = VolvoStore.getCurrentUser();
    assert.ok(profile);
    assert.equal(profile.thema, 'dark');

    await VolvoStore.logoutUser();
    assert.equal(VolvoStore.getCurrentUser(), null);
  });

  it('allows admin to link an anonymous photo contribution to an account email', () => {
    // Add a test photo by anonymous contributor
    VolvoStore.addPhotoContribution({
      kenteken: 'SL-HL-86',
      datum: 'Vandaag',
      jaar: 2026,
      titel: 'Test V70 R',
      omschrijving: 'Foto door Deelnemer',
      url: 'https://images.unsplash.com/photo-test',
      auteur: 'Deelnemer',
    });

    const photo = VolvoStore.getAllPhotos().find((p) => p.titel === 'Test V70 R');
    assert.ok(photo);
    assert.equal(
      VolvoStore.getTimeline('SL-HL-86').some((e) => e.type === 'foto'),
      false
    );
    assert.equal(
      VolvoStore.getNotifications().some((n) => n.type === 'foto'),
      false
    );

    const linkRes = VolvoStore.linkContributionToAccount(
      'foto',
      photo.id,
      'dirk.doornbos@hotmail.com',
      'Dirk'
    );
    assert.equal(linkRes.ok, true);
    assert.equal(linkRes.linkedEmail, 'dirk.doornbos@hotmail.com');

    const updatedPhoto = VolvoStore.getAllPhotos().find((p) => p.id === photo.id);
    assert.ok(updatedPhoto);
    assert.equal(updatedPhoto.userEmail, 'dirk.doornbos@hotmail.com');
    assert.equal(updatedPhoto.toegevoegdDoor, 'Dirk');
  });

  it('allows admin to directly assign a car owner to a registered member profile', () => {
    // Seed test car if not in test store
    let car = VolvoStore.getCar('SL-HL-86');
    if (!car) {
      VolvoStore.saveCar({
        kenteken: 'SL-HL-86',
        cleanKenteken: 'SLHL86',
        model: 'V70',
        generatie: 'P80',
        uitvoering: '2.3 R Stationwagen',
        bouwjaar: 1997,
        kleur: 'Saffron Metallic',
        motor: '2.3 Turbo (250 pk)',
        motorType: 'Turbo (HPT)',
        aandrijving: 'FWD',
        brandstof: 'Benzine',
        transmissie: 'Handgeschakeld (5-bak)',
        apkStatus: 'Geldig',
        apkGeldigTot: '20270101',
        apkIsGeldig: true,
        tellerstandOordeel: 'Logisch',
        historieScore: 30,
        heroImage: '',
        rdwGegevens: {
          datumEersteToelating: '1997-10-15',
          datumEersteTenaamstellingInNL: '1997-10-15',
          aantalCilinders: 5,
          cilinderinhoud: '2319 cc',
          massaRijklaar: 1550,
          vermogenKw: 184,
          vermogenPk: 250,
          wielbasis: 266,
          inrichting: 'Stationwagen',
          handelsbenaming: 'V70 R',
          aantalDeuren: 5,
        },
        statistieken: {
          bekendeEigenaren: 1,
          aantalFotos: 0,
          aantalOnderhoud: 0,
          aantalModificaties: 0,
          aantalVerhalen: 0,
          aantalDocumenten: 1,
        },
        volgersAantal: 0,
        laatstBijgewerkt: 'Zojuist',
      });
      car = VolvoStore.getCar('SL-HL-86');
    }
    assert.ok(car);

    const assignRes = VolvoStore.assignCarOwnerByAdmin({
      kenteken: 'SL-HL-86',
      email: 'dirk.doornbos@hotmail.com',
      naam: 'Dirk Doornbos',
      periode: '2023 - heden',
      isHuidig: true,
      verificatieNiveau: 3,
    });
    assert.equal(assignRes.ok, true);
    assert.equal(assignRes.owner?.carKenteken, 'SL-HL-86');
    assert.equal(assignRes.owner?.userEmail, 'dirk.doornbos@hotmail.com');
    assert.equal(assignRes.owner?.verificatieNiveau, 3);

    const owners = VolvoStore.getOwners('SL-HL-86');
    const assigned = owners.find((o) => o.userEmail === 'dirk.doornbos@hotmail.com');
    assert.ok(assigned);
    assert.equal(assigned.isHuidig, true);
    assert.equal(assigned.naam, 'Dirk Doornbos');
  });

  it('supports AVG Art. 17 right to erasure (deleting own claims and deleting entire account)', async () => {
    const reg = await VolvoStore.registerUser({
      naam: 'AVG Gebruiker',
      email: 'avg.gebruiker@example.com',
      password: 'veilig-wachtwoord',
    });
    assert.equal(reg.ok, true);

    VolvoStore.claimVolvo({
      kenteken: 'SL-HL-86',
      naam: 'AVG Gebruiker',
      periode: '2018 - 2021',
      isHuidig: false,
      slotType: 'tussenliggend',
      verificatieNiveau: 1,
    });
    assert.equal(VolvoStore.getUserClaimedCars().length, 1);

    // Kan NIET de claim van iemand anders verwijderen
    const otherOwner = VolvoStore.getOwners('SL-HL-86').find(
      (o) => o.userEmail === 'dirk.doornbos@hotmail.com'
    );
    assert.ok(otherOwner);
    assert.equal(VolvoStore.deleteOwnClaim(otherOwner.id), false);

    // Volledig account + eigen bijdragen wissen
    const delRes = await VolvoStore.deleteMyAccount(true);
    assert.equal(delRes.ok, true);
    assert.equal(VolvoStore.getCurrentUser(), null);

    const remainingForDeletedUser = VolvoStore.getOwners('SL-HL-86').filter(
      (o) => o.userEmail === 'avg.gebruiker@example.com'
    );
    assert.equal(remainingForDeletedUser.length, 0);
  });

  it('blocks non-owners from reporting valid-APK cars as scrapped and supports full admin editing', async () => {
    await VolvoStore.registerUser({
      naam: 'Spotter Lid',
      email: 'spotter.lid@example.com',
      password: 'veilig-wachtwoord',
    });

    // Niet-eigenaar mag GEEN auto met geldige APK als gesloopt melden
    const blockedCheck = VolvoStore.canReportScrapped('SL-HL-86', true);
    assert.equal(blockedCheck.allowed, false);
    assert.equal(blockedCheck.reason, 'apk_geldig');

    // Niet-eigenaar mag WEL een auto met verlopen APK als gesloopt melden (en die is direct geverifieerd)
    const allowedCheck = VolvoStore.canReportScrapped('XX-99-YY', false);
    assert.equal(allowedCheck.allowed, true);
    const scrap = VolvoStore.reportScrapped({
      kenteken: 'XX-99-YY',
      model: '850',
      wasApkGeldig: false,
      reden: 'Gesloopt (roest / technisch)',
      toelichting: 'Gezien op demontagebedrijf',
      jaar: 2026,
      datum: 'Vandaag',
      gemeldDoor: 'Spotter Lid',
    });
    assert.equal(scrap.verificatieStatus, 'geverifieerd');

    // Er wordt direct een volwaardige historische autopagina aangemaakt
    const historicalCar = VolvoStore.getCar('XX-99-YY');
    assert.ok(historicalCar);
    assert.equal(historicalCar.cleanKenteken, 'XX99YY');
    assert.equal(historicalCar.apkStatus, 'Gesloopt / Gedemonteerd');
    assert.equal(historicalCar.apkIsGeldig, false);

    // Admin kan sloopmelding en eigenaar bijwerken
    VolvoStore.updateScrapped(scrap.id, { reden: 'Gedemonteerd / donorauto', jaar: 2025 });
    const updatedScrap = VolvoStore.getScrappedRecord('XX-99-YY');
    assert.equal(updatedScrap?.reden, 'Gedemonteerd / donorauto');
    assert.equal(updatedScrap?.jaar, 2025);

    const owner = VolvoStore.getOwners('SL-HL-86')[0];
    assert.ok(owner);
    VolvoStore.updateOwner(owner.id, { periode: '2022 - heden', opmerking: 'Aangepast door admin' });
    const updatedOwner = VolvoStore.getOwners('SL-HL-86').find((o) => o.id === owner.id);
    assert.equal(updatedOwner?.periode, '2022 - heden');
    assert.equal(updatedOwner?.opmerking, 'Aangepast door admin');

    await VolvoStore.logoutUser();
  });

  it('defaults all notification preferences to enabled and filters by category and followed cars when configured', async () => {
    await VolvoStore.registerUser({
      naam: 'Melding Kiezer',
      email: 'melding.kiezer@example.com',
      password: 'veilig-wachtwoord',
    });

    // 1. Standaard staat alles aan
    const defaults = VolvoStore.getNotificationPreferences();
    assert.equal(defaults.bereik, 'alle');
    assert.equal(defaults.claims, true);
    assert.equal(defaults.bijdragen, true);
    assert.equal(defaults.onderhoud, true);
    assert.equal(defaults.projecten, true);
    assert.equal(defaults.sloop, true);

    VolvoStore.addNotification({
      kenteken: 'JZ-BH-20',
      titel: 'Nieuwe eigendomsclaim ingediend',
      bericht: 'Test claim op JZ-BH-20',
      type: 'claim',
    });
    VolvoStore.addNotification({
      kenteken: '80-DH-FG',
      titel: 'Nieuw onderhoud geregistreerd',
      bericht: 'Distributieriem op 80-DH-FG',
      type: 'onderhoud',
    });

    assert.ok(VolvoStore.getNotifications().some((n) => n.kenteken === 'JZ-BH-20'));
    assert.ok(VolvoStore.getNotifications().some((n) => n.kenteken === '80-DH-FG'));

    // 2. Zet onderhoud-meldingen uit -> 80-DH-FG onderhoud verdwijnt uit overzicht
    VolvoStore.updateNotificationPreferences({ onderhoud: false });
    assert.equal(
      VolvoStore.getNotifications().some((n) => n.kenteken === '80-DH-FG' && n.type === 'onderhoud'),
      false
    );
    assert.equal(VolvoStore.getNotifications().some((n) => n.kenteken === 'JZ-BH-20'), true);

    // 3. Schakel bereik naar 'gevolgd' -> alleen eigen/gevolgde Volvo's zichtbaar
    VolvoStore.toggleFollow('80-DH-FG');
    VolvoStore.updateNotificationPreferences({ onderhoud: true, bereik: 'gevolgd' });
    assert.equal(VolvoStore.getNotifications().some((n) => n.kenteken === '80-DH-FG'), true);
    assert.equal(VolvoStore.getNotifications().some((n) => n.kenteken === 'JZ-BH-20'), false);

    // 4. Cloud-serialisatie behoudt zowel gelezen IDs als voorkeuren zuiver
    const encoded = encodeNotifPrefsIntoReadIds(
      ['notif-1', 'notif-2'],
      VolvoStore.getNotificationPreferences()
    );
    const decoded = extractNotifPrefsFromReadIds(encoded);
    assert.deepEqual(decoded.gelezenMeldingIds, ['notif-1', 'notif-2']);
    assert.equal(decoded.meldingVoorkeuren?.bereik, 'gevolgd');
    assert.equal(decoded.meldingVoorkeuren?.onderhoud, true);

    await VolvoStore.logoutUser();
  });

  it('allows both admin and logged-in user to fix a mistyped email while keeping claimed Volvos linked', async () => {
    const reg = await VolvoStore.registerUser({
      naam: 'Tikfout Gebruiker',
      email: 'tikfout@gmal.nl',
      password: 'veilig-wachtwoord',
    });
    assert.equal(reg.ok, true);
    const userId = reg.user!.id;

    VolvoStore.claimVolvo({
      kenteken: 'JZ-BH-20',
      naam: 'Tikfout Gebruiker',
      periode: '2021 - heden',
      isHuidig: true,
      slotType: 'huidig',
    });
    assert.equal(VolvoStore.getUserClaimedCars().length, 1);

    // 1. Gebruiker kan e-mailadres niet wijzigen met foutief wachtwoord
    const wrongPassRes = await VolvoStore.updateMyEmail('hersteld@gmail.nl', 'fout-wachtwoord');
    assert.equal(wrongPassRes.ok, false);
    assert.ok(wrongPassRes.error?.includes('onjuist') || wrongPassRes.error?.includes('wachtwoord'));

    // 2. Gebruiker past zelf zijn eigen e-mailadres aan in /profiel met correct wachtwoord
    const selfRes = await VolvoStore.updateMyEmail('hersteld@gmail.nl', 'veilig-wachtwoord');
    assert.equal(selfRes.ok, true);
    assert.equal(VolvoStore.getCurrentUser()?.email, 'hersteld@gmail.nl');
    assert.equal(VolvoStore.getUserClaimedCars().length, 1);

    await VolvoStore.logoutUser();

    // 3. Admin past in /admin -> Leden & accounts e-mailadres en naam aan (zonder oud wachtwoord nodig te hebben)
    const adminRes = await VolvoStore.adminUpdateMemberAccount({
      memberId: userId,
      oldEmail: 'hersteld@gmail.nl',
      newEmail: 'definitief@gmail.com',
      newNaam: 'Herstelde Naam',
    });
    assert.equal(adminRes.ok, true);

    const loginWithNew = await VolvoStore.loginUser({
      email: 'definitief@gmail.com',
      password: 'veilig-wachtwoord',
    });
    assert.equal(loginWithNew.ok, true);
    assert.equal(VolvoStore.getCurrentUser()?.naam, 'Herstelde Naam');
    assert.equal(VolvoStore.getUserClaimedCars().length, 1);

    await VolvoStore.logoutUser();
  });

  it('delivers private admin replies into the target member account notifications even when public categories are muted', async () => {
    await VolvoStore.registerUser({
      naam: 'Ontvanger Lid',
      email: 'ontvanger@example.com',
      password: 'veilig-wachtwoord',
    });

    // Zelfs als het lid alle algemene meldingen uitzet:
    VolvoStore.updateNotificationPreferences({
      bereik: 'gevolgd',
      claims: false,
      bijdragen: false,
      onderhoud: false,
      projecten: false,
      sloop: false,
    });

    const personalMsgs = [
      {
        id: 'adm-test-1',
        titel: 'Re: Je bericht op P80 Legacy',
        bericht: 'Hoi! Ik heb je e-mailadres zojuist voor je aangepast.',
        tijd: '27-12-2026',
      },
    ];

    // Round-trip via gelezen_melding_ids codering
    const encoded = encodeNotifPrefsIntoReadIds(
      ['notif-old'],
      VolvoStore.getNotificationPreferences(),
      personalMsgs
    );
    const decoded = extractNotifPrefsFromReadIds(encoded);
    assert.equal(decoded.persoonlijkeBerichten.length, 1);
    assert.equal(decoded.persoonlijkeBerichten[0].id, 'adm-test-1');

    VolvoStore.updateUserProfile({ persoonlijkeBerichten: decoded.persoonlijkeBerichten });
    const visibleNotifs = VolvoStore.getNotifications();
    assert.equal(visibleNotifs.length, 1);
    assert.equal(visibleNotifs[0].type, 'beheer');
    assert.equal(visibleNotifs[0].gelezen, false);

    VolvoStore.markNotificationRead('adm-test-1');
    assert.equal(VolvoStore.getNotifications()[0].gelezen, true);

    await VolvoStore.logoutUser();
  });
});
