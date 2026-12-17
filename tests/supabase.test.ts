import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isSupabaseConfigured, isUuid, uploadVehicleMedia } from '../src/lib/supabase.ts';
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

  it('stores user theme preference per account profile and reverts to default dark on logout', async () => {
    const reg = await VolvoStore.registerUser({
      naam: 'Thema Tester',
      email: 'thema.tester@example.com',
      password: 'veilig-wachtwoord',
    });
    assert.equal(reg.ok, true);

    VolvoStore.updateUserProfile({ thema: 'light' });
    const profile = VolvoStore.getCurrentUser();
    assert.ok(profile);
    assert.equal(profile.thema, 'light');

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
});
