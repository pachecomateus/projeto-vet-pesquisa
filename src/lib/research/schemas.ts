import { z } from 'zod';

const currentYear = new Date().getUTCFullYear();

export const researchSearchInputSchema = z
  .object({
    query: z.string().trim().min(2).max(1500),
    yearFrom: z
      .number()
      .int()
      .min(1800)
      .max(currentYear + 1)
      .optional(),
    yearTo: z
      .number()
      .int()
      .min(1800)
      .max(currentYear + 1)
      .optional(),
    language: z
      .string()
      .trim()
      .regex(/^[A-Za-z-]{2,12}$/u)
      .optional(),
    limit: z.number().int().min(1).max(10).default(8),
  })
  .refine(
    (input) =>
      input.yearFrom === undefined ||
      input.yearTo === undefined ||
      input.yearFrom <= input.yearTo,
    {
      path: ['yearTo'],
      message: 'O ano final deve ser igual ou posterior ao ano inicial.',
    },
  );

const providerRecordReferenceSchema = z.object({
  provider: z.enum(['pubmed', 'europe-pmc', 'openalex', 'scielo']),
  recordId: z.string().trim().min(1).max(300),
});

const openAccessColorSchema = z.enum([
  'gold',
  'green',
  'hybrid',
  'bronze',
  'diamond',
  'closed',
  'unknown',
]);

const httpsUrlSchema = z.url().refine((value) => {
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
}, 'O link deve usar HTTPS e não pode conter credenciais.');

const openAccessCandidateSchema = z.object({
  provider: z.enum(['openalex', 'unpaywall', 'europe-pmc']),
  url: httpsUrlSchema,
  hostType: z.enum(['publisher', 'repository', 'unknown']),
  sourceName: z.string().trim().min(1).max(500).optional(),
  version: z.string().trim().min(1).max(100).optional(),
  license: z.string().trim().min(1).max(1000).optional(),
  format: z.enum(['pdf', 'html', 'other']).optional(),
});

const openAccessEvidenceSchema = z.object({
  openAlex: z
    .object({
      isOpenAccess: z.boolean().optional(),
      status: openAccessColorSchema.optional(),
      candidates: z.array(openAccessCandidateSchema).max(100),
      publisherPage: z
        .object({
          url: httpsUrlSchema,
          sourceName: z.string().trim().min(1).max(500).optional(),
        })
        .optional(),
    })
    .optional(),
  unpaywall: z
    .object({
      isOpenAccess: z.boolean().optional(),
      status: openAccessColorSchema.optional(),
      candidates: z.array(openAccessCandidateSchema).max(100),
    })
    .optional(),
  europePmc: z
    .object({
      isOpenAccess: z.boolean().optional(),
      inEuropePmc: z.boolean().optional(),
      hasPdf: z.boolean().optional(),
      hasBook: z.boolean().optional(),
      candidates: z.array(openAccessCandidateSchema).max(100),
      recordUrl: httpsUrlSchema.optional(),
    })
    .optional(),
});

export const normalizedResearchSourceSchema = z.object({
  localId: z
    .string()
    .regex(/^S\d+$/)
    .optional(),
  provider: z.enum(['pubmed', 'europe-pmc', 'openalex', 'scielo']),
  providerRecordId: z.string().trim().min(1).max(300),
  providerRecords: z.array(providerRecordReferenceSchema).min(1),
  title: z.string().trim().min(1).max(2000),
  authors: z.array(z.string().trim().min(1).max(500)).max(250),
  journal: z.string().trim().min(1).max(1000).optional(),
  publicationDate: z
    .string()
    .regex(/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/)
    .optional(),
  publicationYear: z
    .number()
    .int()
    .min(1500)
    .max(currentYear + 2)
    .optional(),
  doi: z.string().trim().min(1).max(500).optional(),
  pmid: z.string().regex(/^\d+$/).optional(),
  pmcid: z
    .string()
    .regex(/^PMC\d+$/i)
    .optional(),
  abstract: z.string().max(20_000).optional(),
  publicationType: z
    .array(z.string().trim().min(1).max(250))
    .max(100)
    .optional(),
  language: z.string().trim().min(2).max(12).optional(),
  landingUrl: httpsUrlSchema,
  isPeerReviewed: z.boolean().nullable().optional(),
  openAccessStatus: openAccessColorSchema.optional(),
  accessStatus: z
    .enum([
      'open_access',
      'repository_copy',
      'publisher_page',
      'restricted_or_unknown',
      'not_checked',
    ])
    .optional(),
  accessPageUrl: httpsUrlSchema.optional(),
  accessCheckedAt: z.iso.datetime().optional(),
  accessCheckedProviders: z
    .array(z.enum(['openalex', 'unpaywall', 'europe-pmc']))
    .max(3)
    .optional(),
  openAccessEvidence: openAccessEvidenceSchema.optional(),
  fullTextUrl: httpsUrlSchema.optional(),
  fullTextSource: z.string().trim().min(1).max(500).optional(),
  fullTextVersion: z.string().trim().min(1).max(100).optional(),
  license: z.string().trim().min(1).max(1000).optional(),
  retrievedAt: z.iso.datetime(),
  ranking: z
    .object({
      score: z.number().finite(),
      reasons: z.array(z.string().trim().min(1).max(250)).max(10),
    })
    .optional(),
});

export type ResearchSearchInput = z.infer<typeof researchSearchInputSchema>;
