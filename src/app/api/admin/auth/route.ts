import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  getConfiguredAdminPassword,
  verifyAdminPassword,
  verifyAdminSessionToken,
} from '@/utils/adminAuth';

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const authenticated = verifyAdminSessionToken(token);
  const { isDefault } = getConfiguredAdminPassword();

  return NextResponse.json({
    authenticated,
    usingDefaultPassword: isDefault && process.env.NODE_ENV !== 'production',
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { password?: string };
    const candidate = body.password || '';

    if (!verifyAdminPassword(candidate)) {
      return NextResponse.json(
        { error: 'Ongeldig beheerwachtwoord.' },
        { status: 401 }
      );
    }

    const token = createAdminSessionToken();
    const res = NextResponse.json({ authenticated: true });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: 'Ongeldige aanvraag.' },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  void request.cookies.get(ADMIN_COOKIE_NAME);
  const res = NextResponse.json({ authenticated: false });
  res.cookies.delete(ADMIN_COOKIE_NAME);
  return res;
}
