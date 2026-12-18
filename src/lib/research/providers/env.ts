import 'server-only';

import { z } from 'zod';

const ncbiConfigurationSchema = z.object({
  tool: z.string().trim().min(1).max(100),
  email: z.email(),
  apiKey: z.string().trim().min(1).optional(),
});

export function getNcbiConfiguration(): z.infer<
  typeof ncbiConfigurationSchema
> | null {
  const tool = process.env.NCBI_TOOL_NAME?.trim();
  const email = process.env.NCBI_CONTACT_EMAIL?.trim();
  const apiKey = process.env.NCBI_API_KEY?.trim() || undefined;

  if (!tool || !email) return null;

  const result = ncbiConfigurationSchema.safeParse({ tool, email, apiKey });
  return result.success ? result.data : null;
}

export function getOpenAlexApiKey(): string | undefined {
  return process.env.OPENALEX_API_KEY?.trim() || undefined;
}

export function getUnpaywallEmail(): string | null {
  const email = process.env.UNPAYWALL_EMAIL?.trim();
  if (!email) return null;

  const result = z.email().safeParse(email);
  return result.success ? result.data : null;
}

export function getConfiguredPositiveInteger(
  name: string,
  fallback: number,
  maximum: number,
): number {
  const value = Number(process.env[name]);
  if (!Number.isInteger(value) || value < 1) return fallback;
  return Math.min(value, maximum);
}
