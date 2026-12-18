import { describe, expect, it } from 'vitest';
import { createBvsVetSearchLink } from '../../src/lib/research/bvs-vet';
import {
  PublicMetadataCache,
  hashPublicSearchKey,
} from '../../src/lib/research/cache';
import { deduplicateResearchSources } from '../../src/lib/research/deduplicate';
import {
  normalizeDoi,
  normalizePublicationDate,
  reconstructInvertedIndex,
} from '../../src/lib/research/normalize';
import { rankResearchSources } from '../../src/lib/research/rank';
import { researchSearchInputSchema } from '../../src/lib/research/schemas';
import { searchResearch } from '../../src/lib/research/search';
import type {
  NormalizedResearchSource,
  ProviderSearchResult,
  ResearchProvider,
} from '../../src/lib/research/types';

describe('researchSearchInputSchema', () => {
  it('trims the query and rejects invalid year ranges', () => {
    expect(
      researchSearchInputSchema.parse({ query: '  parvovirose   canina ' }),
    ).toMatchObject({
      query: 'parvovirose   canina',
    });
    expect(
      researchSearchInputSchema.safeParse({
        query: 'parvovirose',
        yearFrom: 2024,
        yearTo: 2020,
      }).success,
    ).toBe(false);
  });
});

describe('normalization helpers', () => {
  it('normalizes DOI prefixes and rejects malformed identifiers', () => {
    expect(normalizeDoi(' DOI: https://doi.org/10.1234/VET.2024.5 ')).toBe(
      '10.1234/VET.2024.5',
    );
    expect(normalizeDoi('not-a-doi')).toBeUndefined();
  });

  it('keeps only valid precision from a publication date', () => {
    expect(normalizePublicationDate('2024-02-29')).toEqual({
      date: '2024-02-29',
      year: 2024,
    });
    expect(normalizePublicationDate('2023-02-29')).toEqual({});
  });

  it('reconstructs an OpenAlex inverted index in token order', () => {
    expect(
      reconstructInvertedIndex({
        renal: [2],
        function: [1],
        canine: [0],
      }),
    ).toBe('canine function renal');
  });
});

describe('deduplicateResearchSources', () => {
  it('merges DOI duplicates while preserving provider record references', () => {
    const sources = [
      source({
        provider: 'pubmed',
        providerRecordId: '123',
        doi: '10.1000/example',
        pmid: '123',
        abstract: undefined,
      }),
      source({
        provider: 'openalex',
        providerRecordId: 'https://openalex.org/W1',
        doi: 'https://doi.org/10.1000/example',
        abstract: 'Abstract returned by the provider.',
      }),
    ];

    const result = deduplicateResearchSources(sources);

    expect(result).toHaveLength(1);
    expect(result[0]?.abstract).toBe('Abstract returned by the provider.');
    expect(result[0]?.providerRecords).toHaveLength(2);
    expect(result[0]?.pmid).toBe('123');
  });

  it('falls back to title and year when persistent identifiers are missing', () => {
    expect(
      deduplicateResearchSources([
        source({ title: 'Saúde renal em cães', publicationYear: 2022 }),
        source({
          provider: 'europe-pmc',
          providerRecordId: 'MED:2',
          title: 'Saúde renal em cães',
          publicationYear: 2022,
        }),
      ]),
    ).toHaveLength(1);
  });
});

describe('rankResearchSources', () => {
  it('ranks title matches above abstract-only matches with reasons', () => {
    const ranked = rankResearchSources(
      [
        source({
          title: 'Estudo em mamíferos',
          abstract: 'Parvovirose canina.',
        }),
        source({
          title: 'Parvovirose canina: revisão',
          abstract: 'Panorama clínico.',
        }),
      ],
      'parvovirose canina',
    );

    expect(ranked[0]?.title).toBe('Parvovirose canina: revisão');
    expect(ranked[0]?.ranking?.reasons).toContain(
      'Frase da consulta presente no título',
    );
  });
});

describe('BVS-Vet contextual link', () => {
  it('points only to the official portal and keeps the query separate', () => {
    expect(createBvsVetSearchLink('  leishmaniose   canina ')).toEqual({
      provider: 'bvs-vet',
      url: 'https://www.bvs-vet.org.br/',
      query: 'leishmaniose canina',
      instructions: 'Abra o portal e informe a consulta no campo de pesquisa.',
    });
  });
});

describe('PublicMetadataCache', () => {
  it('expires entries and hashes cache keys without retaining raw input in the key', () => {
    const cache = new PublicMetadataCache();
    const provider = providerResult('openalex', [source()]);
    cache.set('hash', [provider], 1_000);

    expect(cache.get('hash', 1_001)).toEqual([provider]);
    expect(cache.get('hash', 301_001)).toBeUndefined();
    expect(
      hashPublicSearchKey({ query: 'personal animal details' }),
    ).not.toContain('personal animal details');
  });
});

describe('searchResearch orchestration', () => {
  it('returns surviving results and a partial status when a provider fails', async () => {
    const successful: ResearchProvider = {
      id: 'openalex',
      search: async () => providerResult('openalex', [source()]),
    };
    const failed: ResearchProvider = {
      id: 'pubmed',
      search: async () => Promise.reject(new Error('private error detail')),
    };

    const result = await searchResearch(
      { query: '  saúde renal  ' },
      { providers: [successful, failed], skipCache: true },
    );

    expect(result.status).toBe('partial');
    expect(result.query).toBe('saúde renal');
    expect(result.sources).toHaveLength(1);
    expect(result.sources[0]?.localId).toBe('S1');
    expect(JSON.stringify(result)).not.toContain('private error detail');
    expect(result.bvsVetSearch.query).toBe('saúde renal');
  });

  it('reports a recoverable error when every provider fails', async () => {
    const failed: ResearchProvider = {
      id: 'openalex',
      search: async () => {
        throw new Error('upstream failure');
      },
    };

    await expect(
      searchResearch(
        { query: 'saúde renal' },
        { providers: [failed], skipCache: true },
      ),
    ).resolves.toMatchObject({ status: 'error', sources: [] });
  });
});

function source(
  overrides: Partial<NormalizedResearchSource> = {},
): NormalizedResearchSource {
  const provider = overrides.provider ?? 'pubmed';
  const providerRecordId = overrides.providerRecordId ?? '123';
  return {
    provider,
    providerRecordId,
    providerRecords: [{ provider, recordId: providerRecordId }],
    title: 'Artigo de Medicina Veterinária',
    authors: ['Autora Exemplo'],
    landingUrl: 'https://pubmed.ncbi.nlm.nih.gov/123/',
    retrievedAt: '2026-12-18T12:00:00.000Z',
    ...overrides,
  };
}

function providerResult(
  provider: ProviderSearchResult['provider'],
  items: NormalizedResearchSource[],
): ProviderSearchResult {
  return {
    provider,
    items,
    durationMs: 1,
    status: items.length ? 'ok' : 'empty',
  };
}
