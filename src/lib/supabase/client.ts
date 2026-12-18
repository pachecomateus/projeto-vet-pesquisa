'use client';

import { createBrowserClient } from '@supabase/ssr';
import { getSupabasePublicEnvironment } from './env';

export function createClient() {
  const environment = getSupabasePublicEnvironment();

  if (!environment) {
    throw new Error('Supabase is not configured.');
  }

  return createBrowserClient(environment.url, environment.publishableKey);
}
