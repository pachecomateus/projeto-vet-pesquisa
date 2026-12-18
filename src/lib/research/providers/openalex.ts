import 'server-only';

import { z } from 'zod';
import {
  cleanQuery,
  createNormalizedSource,
  normalizeAbstract,
  normalizeAuthors,
  normalizeDoi,
  normalizePublicationDate,
  reconstructInvertedIndex,
  safeHttpsUrl,
} from '../normalize';
import type {
  ProviderSearchInput,
  ProviderSearchResult,
  ResearchProvider,
} from '../types';
import { getOpenAlexApiKey } from './env';
import { fetchProviderJson, ProviderRequestError } from './http';

const OPENALEX_WORKS_URL = 'https://api.openalex.org/works';

const authorSchema = z
  .object({
    author: z.object({ display_name: z.string().nullish() }).nullish(),
  })
  .passthrough();

const workSchema = z
  .object({
    id: z.url(),
    doi: z.string().nullish(),
    title: z.string().nullish(),
    display_name: z.string().nullish(),
    publication_year: z.number().int().nullish(),
    publication_date: z.string().nullish(),
    authorships: z.array(authorSchema).nullish(),
    primary_location: z
      .object({
        landing_page_url: z.string().nullish(),
        source: z.object({ display_name: z.string().nullish() }).nullish(),
      })
      .nullish(),
    type: z.string().nullish(),
    language: z.string().nullish(),
    abstract_inverted_index: z
      .record(z.string(), z.array(z.number().int().nonnegative()))
      .nullish(),
  })
  .passthrough();

const worksResponseSchema = z
  .object({
    meta: z.object({ count: z.number().int().nonnegative() }),
    results: z.array(workSchema),
  })
  .passthrough();

export const openAlexProvider: ResearchProvider = {
  id: 'openalex',
  search: searchOpenAlex,
};

export async function searchOpenAlex(
  input: ProviderSearchInput,
): Promise<ProviderSearchResult> {
  const startedAt = Date.now();
  try {
    const url = new URL(OPENALEX_WORKS_URL);
    url.searchParams.set('search', cleanQuery(input.query));
    url.searchParams.set('per_page', String(input.limit));
    url.searchParams.set(
      'select',
      [
        'id',
        'doi',
        'title',
        'display_name',
        'publication_year',
        'publication_date',
        'authorships',
        'primary_location',
        'type',
        'language',
        'abstract_inverted_index',
      ].join(','),
    );
    if (input.yearFrom !== undefined || input.yearTo !== undefined) {
      const from = `${input.yearFrom ?? 1800}-01-01`;
      const to = `${input.yearTo ?? new Date().getUTCFullYear()}-12-31`;
      url.searchParams.set(
        'filter',
        `from_publication_date:${from},to_publication_date:${to}`,
      );
    }

    const apiKey = getOpenAlexApiKey();
    const response = await fetchProviderJson(url, worksResponseSchema, {
      signal: input.signal,
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
    });
    const retrievedAt = new Date().toISOString();
    const items = response.results
      .map((work) => normalizeOpenAlexWork(work, retrievedAt))
      .filter((source): source is NonNullable<typeof source> => source !== null)
      .slice(0, input.limit);

    return {
      provider: 'openalex',
      items,
      total: response.meta.count,
      durationMs: Math.max(0, Date.now() - startedAt),
      status: items.length ? 'ok' : 'empty',
    };
  } catch (error) {
    return {
      provider: 'openalex',
      items: [],
      durationMs: Math.max(0, Date.now() - startedAt),
      status:
        error instanceof ProviderRequestError && error.code === 'timeout'
          ? 'timeout'
          : 'error',
      errorCode:
        error instanceof ProviderRequestError ? error.code : 'provider-error',
    };
  }
}

function normalizeOpenAlexWork(
  work: z.infer<typeof workSchema>,
  retrievedAt: string,
) {
  const title = work.title?.trim() || work.display_name?.trim();
  if (!title || !/^https:\/\//iu.test(work.id)) return null;

  const publicationDate = normalizePublicationDate(work.publication_date);
  const authors = (work.authorships ?? [])
    .map((authorship) => authorship.author?.display_name?.trim())
    .filter((author): author is string => Boolean(author))
    .slice(0, 250);
  const landingUrl =
    safeHttpsUrl(work.primary_location?.landing_page_url) ?? work.id;
  const doi = normalizeDoi(work.doi);
  const abstract = reconstructInvertedIndex(work.abstract_inverted_index);

  return createNormalizedSource(
    'openalex',
    work.id,
    {
      title,
      authors: normalizeAuthors(authors),
      journal: work.primary_location?.source?.display_name?.trim() || undefined,
      publicationDate: publicationDate.date,
      publicationYear: work.publication_year ?? publicationDate.year,
      doi,
      abstract: normalizeAbstract(abstract),
      publicationType: work.type ? [work.type] : undefined,
      language: work.language?.trim() || undefined,
      landingUrl,
    },
    retrievedAt,
  );
}
