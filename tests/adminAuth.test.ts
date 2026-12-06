import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createAdminSessionToken,
  verifyAdminPassword,
  verifyAdminSessionToken,
} from '../src/utils/adminAuth.ts';

describe('Admin Authentication & Signed Session Tokens', () => {
  it('validates default password when ADMIN_PASSWORD is not set and rejects wrong passwords', () => {
    const prev = process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_PASSWORD;

    assert.equal(verifyAdminPassword('p80-admin'), true);
    assert.equal(verifyAdminPassword('wrong-password'), false);
    assert.equal(verifyAdminPassword(''), false);

    process.env.ADMIN_PASSWORD = 'mijn-geheime-volvo-sleutel';
    assert.equal(verifyAdminPassword('mijn-geheime-volvo-sleutel'), true);
    assert.equal(verifyAdminPassword('p80-admin'), false);

    if (prev === undefined) {
      delete process.env.ADMIN_PASSWORD;
    } else {
      process.env.ADMIN_PASSWORD = prev;
    }
  });

  it('creates valid HMAC session tokens and rejects expired or tampered tokens', () => {
    const now = 1_700_000_000_000;
    const token = createAdminSessionToken(now);

    assert.equal(verifyAdminSessionToken(token, now + 1000), true);
    // Na 8 dagen verlopen
    assert.equal(verifyAdminSessionToken(token, now + 8 * 24 * 60 * 60 * 1000), false);
    // Gemanipuleerde handtekening
    assert.equal(verifyAdminSessionToken(`${token.slice(0, -2)}aa`, now + 1000), false);
    assert.equal(verifyAdminSessionToken(null, now), false);
  });
});
