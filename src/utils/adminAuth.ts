import crypto from 'node:crypto';

export const ADMIN_COOKIE_NAME = 'p80_admin_session';
const DEFAULT_DEV_PASSWORD = 'p80-admin';

export function getConfiguredAdminPassword(): { password: string; isDefault: boolean } {
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (envPass && envPass.length > 0) {
    return { password: envPass, isDefault: false };
  }
  return { password: DEFAULT_DEV_PASSWORD, isDefault: true };
}

function getSigningSecret(): string {
  const { password } = getConfiguredAdminPassword();
  return `p80-legacy-admin-secret::${password}`;
}

export function verifyAdminPassword(candidate: string): boolean {
  const { password } = getConfiguredAdminPassword();
  const a = Buffer.from(candidate);
  const b = Buffer.from(password);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createAdminSessionToken(nowMs: number = Date.now()): string {
  const expiresAt = nowMs + 7 * 24 * 60 * 60 * 1000; // 7 dagen
  const payload = `admin.${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex');
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(
  token: string | undefined | null,
  nowMs: number = Date.now()
): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'admin') return false;

  const expiresAt = Number(parts[1]);
  if (!Number.isFinite(expiresAt) || expiresAt < nowMs) return false;

  const payload = `${parts[0]}.${parts[1]}`;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex');

  const a = Buffer.from(parts[2]);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
