import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  authenticateFromAccountList,
  registerInAccountList,
  type StoredAccount,
} from '../src/utils/userAuth.ts';

describe('User Registration & Login Authentication', () => {
  it('registers a new account with salted SHA-256 hash and zeroed profile stats', async () => {
    const res = await registerInAccountList([], {
      naam: 'Jan de Vries',
      email: 'Jan@Voorbeeld.nl',
      password: 'veiligwachtwoord',
    });

    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.account.email, 'jan@voorbeeld.nl');
    assert.equal(res.account.profile.naam, 'Jan de Vries');
    assert.equal(res.account.profile.volvosGehad, 0);
    assert.equal(res.account.profile.fotosToegevoegd, 0);
    assert.notEqual(res.account.passwordHash, 'veiligwachtwoord');
    assert.equal(res.nextAccounts.length, 1);
  });

  it('rejects duplicate emails and short passwords during registration', async () => {
    const first = await registerInAccountList([], {
      naam: 'Jan',
      email: 'jan@voorbeeld.nl',
      password: 'veiligwachtwoord',
    });
    assert.equal(first.ok, true);
    const accounts: StoredAccount[] = first.ok ? first.nextAccounts : [];

    const dup = await registerInAccountList(accounts, {
      naam: 'Andere Jan',
      email: 'JAN@voorbeeld.nl',
      password: 'anderwachtwoord',
    });
    assert.equal(dup.ok, false);

    const shortPw = await registerInAccountList(accounts, {
      naam: 'Piet',
      email: 'piet@voorbeeld.nl',
      password: '123',
    });
    assert.equal(shortPw.ok, false);
  });

  it('authenticates valid credentials and rejects wrong passwords or unknown emails', async () => {
    const reg = await registerInAccountList([], {
      naam: 'Sander',
      email: 'sander@p80.nl',
      password: 'mijngeheim123',
    });
    assert.equal(reg.ok, true);
    const accounts = reg.ok ? reg.nextAccounts : [];

    const okLogin = await authenticateFromAccountList(accounts, {
      email: 'SANDER@p80.nl',
      password: 'mijngeheim123',
    });
    assert.equal(okLogin.ok, true);
    if (okLogin.ok) {
      assert.equal(okLogin.account.profile.naam, 'Sander');
    }

    const badPw = await authenticateFromAccountList(accounts, {
      email: 'sander@p80.nl',
      password: 'foutwachtwoord',
    });
    assert.equal(badPw.ok, false);

    const unknownUser = await authenticateFromAccountList(accounts, {
      email: 'onbekend@p80.nl',
      password: 'mijngeheim123',
    });
    assert.equal(unknownUser.ok, false);
  });
});
