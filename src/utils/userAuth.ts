import type { GebruikerProfiel } from '../types/volvo.ts';

export interface StoredAccount {
  id: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  profile: GebruikerProfiel;
}

export interface ActiveUserSession {
  accountId: string;
  email: string;
}

export async function hashPasswordWithSalt(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${password}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function generateSalt(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export async function registerInAccountList(
  accounts: StoredAccount[],
  input: { naam: string; email: string; password: string }
): Promise<{ ok: true; account: StoredAccount; nextAccounts: StoredAccount[] } | { ok: false; error: string }> {
  const naam = input.naam.trim();
  const email = normalizeEmail(input.email);
  const password = input.password;

  if (!naam) {
    return { ok: false, error: 'Vul een naam in.' };
  }
  if (!email || !email.includes('@') || !email.includes('.')) {
    return { ok: false, error: 'Vul een geldig e-mailadres in.' };
  }
  if (!password || password.length < 6) {
    return { ok: false, error: 'Kies een wachtwoord van minimaal 6 tekens.' };
  }

  const exists = accounts.some((a) => a.email === email);
  if (exists) {
    return { ok: false, error: 'Er bestaat al een account met dit e-mailadres.' };
  }

  const salt = generateSalt();
  const hash = await hashPasswordWithSalt(password, salt);
  const id = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const profile: GebruikerProfiel = {
    id,
    email,
    naam,
    rol: 'Lid',
    lidSinds: String(new Date().getFullYear()),
    volvosGehad: 0,
    fotosToegevoegd: 0,
    verhalenGeschreven: 0,
    onderhoudsActies: 0,
    gevolgdeKentekens: [],
  };

  const account: StoredAccount = {
    id,
    email,
    passwordSalt: salt,
    passwordHash: hash,
    profile,
  };

  return {
    ok: true,
    account,
    nextAccounts: [...accounts, account],
  };
}

export async function authenticateFromAccountList(
  accounts: StoredAccount[],
  input: { email: string; password: string }
): Promise<{ ok: true; account: StoredAccount } | { ok: false; error: string }> {
  const email = normalizeEmail(input.email);
  const password = input.password;

  if (!email || !password) {
    return { ok: false, error: 'Vul je e-mailadres en wachtwoord in.' };
  }

  const account = accounts.find((a) => a.email === email);
  if (!account) {
    return { ok: false, error: 'Onjuist e-mailadres of wachtwoord.' };
  }

  const candidateHash = await hashPasswordWithSalt(password, account.passwordSalt);
  if (candidateHash !== account.passwordHash) {
    return { ok: false, error: 'Onjuist e-mailadres of wachtwoord.' };
  }

  return { ok: true, account };
}
