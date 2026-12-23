import { NextRequest } from 'next/server';
import { SupabaseClient, User } from '@supabase/supabase-js';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/utils/adminAuth';

export interface VerifiedCaller {
  authorized: boolean;
  isAdmin: boolean;
  user: User | null;
}

/**
 * Verifieert dat een schrijf- of upload-verzoek afkomstig is van:
 * 1) Een geldige beheerderssessie (admin cookie), óf
 * 2) Een daadwerkelijk ingelogde P80 Legacy gebruiker (Supabase JWT Bearer token).
 */
export async function verifyArchiveCaller(
  request: NextRequest,
  supabase: SupabaseClient
): Promise<VerifiedCaller> {
  const adminToken = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (verifyAdminSessionToken(adminToken)) {
    return { authorized: true, isAdmin: true, user: null };
  }

  const authHeader = request.headers.get('authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (!bearerToken) {
    return { authorized: false, isAdmin: false, user: null };
  }

  try {
    const { data, error } = await supabase.auth.getUser(bearerToken);
    if (error || !data?.user) {
      return { authorized: false, isAdmin: false, user: null };
    }
    return { authorized: true, isAdmin: false, user: data.user };
  } catch {
    return { authorized: false, isAdmin: false, user: null };
  }
}
