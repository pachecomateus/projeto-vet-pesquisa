import { z } from 'zod';
import { normalizedResearchSourceSchema } from '../research/schemas';

export const generateAnswerInputSchema = z
  .object({
    query: z.string().trim().min(1).max(1500),
    sources: z.array(normalizedResearchSourceSchema).max(10),
  })
  .strict();

export const cloudflareChatCompletionSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable().optional(),
        }),
      }),
    )
    .min(1),
});

export const cloudflareErrorSchema = z.object({
  errors: z
    .array(
      z.object({
        code: z.union([z.string(), z.number()]).optional(),
        message: z.string().optional(),
      }),
    )
    .optional(),
});

export const messageSourceSnapshotSchema = z.object({
  localId: z.string().regex(/^S(?:[1-9]|10)$/),
  source: normalizedResearchSourceSchema.omit({ localId: true, ranking: true }),
});

export const successfulResearchAnswerSchema = z.object({
  status: z.enum(['generated', 'no-sources', 'no-abstracts']),
  content: z.string().trim().min(1).max(10000),
  model: z.string().max(160).nullable(),
  provider: z.literal('cloudflare-workers-ai').nullable(),
  promptVersion: z.string().min(1).max(80),
  citedSourceIds: z.array(z.string().regex(/^S(?:[1-9]|10)$/)).max(6),
  evidenceNote: z.string().max(500),
  sources: z.array(messageSourceSnapshotSchema).max(6),
});
