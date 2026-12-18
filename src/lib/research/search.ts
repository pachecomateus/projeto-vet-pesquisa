import 'server-only';

import { deduplicateResearchSources } from './deduplicate';
import { createBvsVetSearchLink } from './bvs-vet';
import { publicMetadataCache, hashPublicSearchKey } from './cache';
import { cleanQuery } from './normalize';
import { rankResearchSources } from './rank';
import {
  researchSearchInputSchema,
  normalizedResearchSourceSchema,
} from './schemas';
import type {
  ImplementedProviderId,
  NormalizedResearchSource,
  ProviderSearchInput,
  ProviderSearchResult,
  ResearchProvider,
  ResearchSearchResponse,
} from './types';
import { europePmcProvider } from './providers/europe-pmc';
import { getConfiguredPositiveInteger } from './providers/env';
import { openAlexProvider } from './providers/openalex';
import { pubmedProvider } from './providers/pubmed';

export const researchProviders: ResearchProvider[] = [
  pubmedProvider,
  europePmcProvider,
  openAlexProvider,
];

export async function searchResearch(
  rawInput: unknown,
  options: {
    providers?: ResearchProvider[];
    signal?: AbortSignal;
    skipCache?: boolean;
  } = {},
): Promise<ResearchSearchResponse> {
  const input = researchSearchInputSchema.parse(rawInput);
  const query = cleanQuery(input.query);
  const providerLimit = Math.min(
    input.limit,
    getConfiguredPositiveInteger('MAX_RESULTS_PER_PROVIDER', 8, 10),
  );
  const providers = options.providers ?? researchProviders;
  const cacheKey = hashPublicSearchKey({
    query,
    yearFrom: input.yearFrom,
    yearTo: input.yearTo,
    language: input.language,
    limit: providerLimit,
    providers: providers.map(({ id }) => id).sort(),
  });

  let providerResults = options.skipCache
    ? undefined
    : publicMetadataCache.get(cacheKey);
  if (!providerResults) {
    const providerInput: ProviderSearchInput = {
      query,
      yearFrom: input.yearFrom,
      yearTo: input.yearTo,
      language: input.language,
      limit: providerLimit,
      signal: options.signal,
    };

    const settled = await Promise.allSettled(
      providers.map((provider) => provider.search(providerInput)),
    );
    providerResults = settled.map((result, index) =>
      result.status === 'fulfilled'
        ? validateProviderResult(
            result.value,
            providers[index]?.id ?? 'openalex',
          )
        : {
            provider: providers[index]?.id ?? 'openalex',
            items: [],
            durationMs: 0,
            status: isTimeout(result.reason) ? 'timeout' : 'error',
            errorCode: isTimeout(result.reason) ? 'timeout' : 'provider-error',
          },
    );

    if (
      !options.skipCache &&
      providerResults.every(
        ({ status }) =>
          status === 'ok' || status === 'empty' || status === 'not-configured',
      )
    ) {
      publicMetadataCache.set(cacheKey, providerResults);
    }
  }

  const successfulProviders = providerResults.filter(
    ({ status, items }) =>
      status === 'ok' || status === 'empty' || items.length > 0,
  ).length;
  const failedProviders = providerResults.filter(
    ({ status, errorCode }) =>
      status === 'error' ||
      status === 'timeout' ||
      errorCode === 'invalid-provider-output',
  ).length;
  const sources = createRankedSources(providerResults, query, input);
  const status = getSearchStatus(
    successfulProviders,
    failedProviders,
    sources.length,
  );

  return {
    status,
    query,
    sources,
    providers: providerResults,
    bvsVetSearch: createBvsVetSearchLink(query),
  };
}

function validateProviderResult(
  result: ProviderSearchResult,
  expectedProvider: ImplementedProviderId,
): ProviderSearchResult {
  if (result.provider !== expectedProvider || !Array.isArray(result.items)) {
    return invalidProviderResult(expectedProvider);
  }

  const items: NormalizedResearchSource[] = [];
  for (const item of result.items) {
    const parsed = normalizedResearchSourceSchema.safeParse(item);
    if (parsed.success) items.push(parsed.data);
  }

  if (items.length !== result.items.length) {
    return {
      ...result,
      items,
      status: 'error',
      errorCode: 'invalid-provider-output',
    };
  }

  return result;
}

function invalidProviderResult(
  provider: ImplementedProviderId,
): ProviderSearchResult {
  return {
    provider,
    items: [],
    durationMs: 0,
    status: 'error',
    errorCode: 'invalid-provider-output',
  };
}

function createRankedSources(
  providerResults: ProviderSearchResult[],
  query: string,
  filters: { yearFrom?: number; yearTo?: number },
): NormalizedResearchSource[] {
  const unique = deduplicateResearchSources(
    providerResults.flatMap(({ items }) => items),
  );

  return rankResearchSources(unique, query, filters)
    .slice(0, 10)
    .map((source, index) => ({ ...source, localId: `S${index + 1}` }));
}

function getSearchStatus(
  successfulProviders: number,
  failedProviders: number,
  sourceCount: number,
): ResearchSearchResponse['status'] {
  if (successfulProviders === 0) return 'error';
  if (failedProviders > 0) return 'partial';
  return sourceCount > 0 ? 'ok' : 'empty';
}

function isTimeout(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'timeout'
  );
}
