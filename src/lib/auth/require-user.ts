import 'server-only';

import { redirect } from 'next/navigation';
import { getSupabasePublicEnvironment } from '@/lib/supabase/env';
import { createClient } from '@/lib/supabase/server';

export type AuthenticatedUser = {
  id: string;
  email: string | null;
};

export async function requireUser(): Promise<AuthenticatedUser> {
  let environment;

  try {
    environment = getSupabasePublicEnvironment();
  } catch {
    redirect('/login?auth=setup');
  }

  if (!environment) {
    redirect('/login?auth=setup');
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (!data || error || typeof data.claims.sub !== 'string') {
    redirect('/login');
  }

  const subject = data.claims.sub;
  const email = data.claims.email;

  return {
    id: subject,
    email: typeof email === 'string' ? email : null,
  };
}
