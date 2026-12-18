import { z } from 'zod';

const supabaseUrlSchema = z.url().refine((value) => {
  const url = new URL(value);
  return (
    url.protocol === 'https:' ||
    (url.protocol === 'http:' &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1'))
  );
}, 'Use HTTPS for hosted Supabase projects and HTTP only for localhost.');

export const supabasePublicEnvironmentSchema = z.object({
  url: supabaseUrlSchema,
  publishableKey: z.string().trim().min(1),
});

export type SupabasePublicEnvironment = z.infer<
  typeof supabasePublicEnvironmentSchema
>;

export function getSupabasePublicEnvironment(): SupabasePublicEnvironment | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url && !publishableKey) {
    return null;
  }

  return supabasePublicEnvironmentSchema.parse({ url, publishableKey });
}
