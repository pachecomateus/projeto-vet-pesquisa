import { NextResponse, type NextRequest } from 'next/server';
import { getSafeRedirectPath } from '@/lib/auth/redirect';
import { getSupabasePublicEnvironment } from '@/lib/supabase/env';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const destination = getSafeRedirectPath(
    request.nextUrl.searchParams.get('next'),
  );

  try {
    if (!code || !getSupabasePublicEnvironment()) {
      throw new Error('Invalid authentication callback.');
    }

    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      throw error;
    }

    return NextResponse.redirect(new URL(destination, request.url));
  } catch {
    return NextResponse.redirect(
      new URL('/login?auth=callback-error', request.url),
    );
  }
}
