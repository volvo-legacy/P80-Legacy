import { type SupabaseClient } from '@supabase/supabase-js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LINKED_CONTRIBUTION_TABLES = [
  'owners',
  'photos',
  'stories',
  'maintenance',
  'modifications',
  'damages',
  'project_vehicles',
] as const;

export interface UpdateMemberAccountInput {
  userId?: string;
  oldEmail?: string;
  newEmail: string;
  newNaam?: string;
  newPassword?: string;
}

export async function updateMemberAccountOnServer(
  supabase: SupabaseClient,
  input: UpdateMemberAccountInput
): Promise<{ ok: boolean; status: number; error?: string; email?: string; naam?: string }> {
  const normNewEmail = (input.newEmail || '').trim().toLowerCase();
  const normOldEmail = (input.oldEmail || '').trim().toLowerCase();
  const trimmedNaam = input.newNaam !== undefined ? input.newNaam.trim() : undefined;
  const trimmedPassword = input.newPassword ? input.newPassword : '';

  if (!normNewEmail || !EMAIL_REGEX.test(normNewEmail) || normNewEmail.length > 180) {
    return {
      ok: false,
      status: 400,
      error: 'Vul een geldig e-mailadres in (bijv. naam@voorbeeld.nl).',
    };
  }

  if (trimmedNaam !== undefined && trimmedNaam.length < 2) {
    return {
      ok: false,
      status: 400,
      error: 'Vul een geldige naam in van minimaal 2 tekens.',
    };
  }

  if (trimmedPassword && trimmedPassword.length < 6) {
    return {
      ok: false,
      status: 400,
      error: 'Een nieuw wachtwoord moet minimaal 6 tekens bevatten.',
    };
  }

  // 1. Zoek het exacte UUID van het lid op
  let targetUserId = input.userId && UUID_REGEX.test(input.userId) ? input.userId : '';

  if (!targetUserId && normOldEmail) {
    const { data: foundProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', normOldEmail)
      .maybeSingle();
    if (foundProfile?.id && UUID_REGEX.test(String(foundProfile.id))) {
      targetUserId = String(foundProfile.id);
    }
  }

  if (!targetUserId) {
    return {
      ok: false,
      status: 404,
      error: 'Kon het gekoppelde gebruikersaccount niet vinden in Supabase.',
    };
  }

  // 2. Controleer of het nieuwe e-mailadres niet al bezet is door een ander account
  const { data: conflictProfile } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', normNewEmail)
    .neq('id', targetUserId)
    .maybeSingle();

  if (conflictProfile?.id) {
    return {
      ok: false,
      status: 409,
      error: 'Er bestaat al een ander account met dit e-mailadres.',
    };
  }

  // 3. Werk Supabase Auth (`auth.users`) direct bij met email_confirm: true
  const authUpdatePayload: {
    email: string;
    email_confirm: boolean;
    password?: string;
    user_metadata?: Record<string, unknown>;
  } = {
    email: normNewEmail,
    email_confirm: true,
  };

  if (trimmedPassword) {
    authUpdatePayload.password = trimmedPassword;
  }
  if (trimmedNaam) {
    authUpdatePayload.user_metadata = { naam: trimmedNaam };
  }

  const { error: authErr } = await supabase.auth.admin.updateUserById(
    targetUserId,
    authUpdatePayload
  );

  if (authErr) {
    const msgLower = authErr.message.toLowerCase();
    if (msgLower.includes('already') || msgLower.includes('registered') || msgLower.includes('duplicate')) {
      return {
        ok: false,
        status: 409,
        error: 'Dit e-mailadres is al geregistreerd bij een ander account.',
      };
    }
    return {
      ok: false,
      status: 400,
      error: authErr.message || 'Kon inloggegevens in Supabase Auth niet bijwerken.',
    };
  }

  // 4. Werk `public.profiles` bij
  const profilePatch: Record<string, unknown> = { email: normNewEmail };
  if (trimmedNaam) {
    profilePatch.naam = trimmedNaam;
  }
  await supabase.from('profiles').update(profilePatch).eq('id', targetUserId);

  // 5. Werk gekoppelde bijdragen (`owners`, `photos`, etc.) mee bij op `user_email`
  await Promise.allSettled(
    LINKED_CONTRIBUTION_TABLES.flatMap((tbl) => {
      const tasks = [
        supabase.from(tbl).update({ user_email: normNewEmail }).eq('user_id', targetUserId),
      ];
      if (normOldEmail && normOldEmail !== normNewEmail) {
        tasks.push(
          supabase.from(tbl).update({ user_email: normNewEmail }).eq('user_email', normOldEmail)
        );
      }
      return tasks;
    })
  );

  return {
    ok: true,
    status: 200,
    email: normNewEmail,
    naam: trimmedNaam,
  };
}
