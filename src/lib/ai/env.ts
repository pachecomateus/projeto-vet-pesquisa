import 'server-only';

import { z } from 'zod';

const cloudflareConfigurationSchema = z.object({
  accountId: z.string().regex(/^[a-f\d]{32}$/i),
  apiToken: z.string().trim().min(1).max(500),
  model: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(/^@cf\/[a-z\d][a-z\d._/-]*$/i)
    .refine((model) => !model.includes('//') && !model.includes('..')),
});

export type CloudflareAIConfiguration = z.infer<
  typeof cloudflareConfigurationSchema
>;

export type CloudflareAIConfigurationResult =
  | { status: 'configured'; configuration: CloudflareAIConfiguration }
  | { status: 'not-configured' }
  | { status: 'invalid' };

const DEFAULT_MODEL = '@cf/zai-org/glm-4.7-flash';

export function getCloudflareAIConfiguration(): CloudflareAIConfigurationResult {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const model = process.env.CLOUDFLARE_AI_MODEL?.trim() || DEFAULT_MODEL;

  if (!accountId && !apiToken) return { status: 'not-configured' };
  if (!accountId || !apiToken) return { status: 'invalid' };

  const parsed = cloudflareConfigurationSchema.safeParse({
    accountId,
    apiToken,
    model,
  });

  return parsed.success
    ? { status: 'configured', configuration: parsed.data }
    : { status: 'invalid' };
}
