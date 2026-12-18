import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SourceCard } from '../../src/components/chat/source-card';
import {
  resolveOpenAccess,
  resolveOpenAccessForSources,
} from '../../src/lib/research/open-access';
import type { NormalizedResearchSource } from '../../src/lib/research/types';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('resolveOpenAccess', () => {
  it('uses an OpenAlex repository location before making another provider request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const input = source({
      doi: '10.1000/example',
      openAccessStatus: 'green',
      openAccessEvidence: {
        openAlex: {
          isOpenAccess: true,
          status: 'green',
          candidates: [
            {
              provider: 'openalex',
              url: 'https://repository.example/article.pdf',
              hostType: 'repository',
              sourceName: 'University Repository',
              version: 'acceptedVersion',
              license: 'cc-by',
              format: 'pdf',
            },
          ],
        },
      },
    });

    const result = await resolveOpenAccess(input);

    expect(result).toMatchObject({
      accessStatus: 'repository_copy',
      fullTextUrl: 'https://repository.example/article.pdf',
      fullTextSource: 'University Repository',
      fullTextVersion: 'acceptedVersion',
      license: 'cc-by',
      accessCheckedProviders: ['openalex'],
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses Unpaywall by DOI when OpenAlex has no OA location', async () => {
    vi.stubEnv('UNPAYWALL_EMAIL', 'research@example.test');
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      expect(url.hostname).toBe('api.unpaywall.org');
      expect(url.pathname).toBe('/v2/10.1000/example');
      expect(url.searchParams.get('email')).toBe('research@example.test');
      return Response.json({
        doi: '10.1000/example',
        is_oa: true,
        oa_status: 'green',
        best_oa_location: {
          host_type: 'repository',
          url_for_landing_page: 'https://repo.example/item/1',
          url_for_pdf: 'https://repo.example/item/1.pdf',
          version: 'acceptedVersion',
          license: 'cc-by',
          repository_institution: 'University Repository',
        },
        oa_locations: [],
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await resolveOpenAccess(source({ doi: '10.1000/example' }));

    expect(result).toMatchObject({
      accessStatus: 'repository_copy',
      fullTextUrl: 'https://repo.example/item/1.pdf',
      fullTextSource: 'University Repository',
      openAccessStatus: 'green',
      accessCheckedProviders: ['unpaywall'],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses Europe PMC metadata for an article without a DOI', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      void input;
      return Response.json({
        hitCount: 1,
        resultList: {
          result: {
            id: '54321',
            source: 'MED',
            title: 'Parvovirus in dogs',
            pmid: '54321',
            pmcid: 'PMC7654321',
            isOpenAccess: 'Y',
            inEPMC: 'Y',
            hasPDF: 'Y',
            hasBook: 'N',
            fullTextUrlList: {
              fullTextUrl: {
                availability: 'Open access',
                documentStyle: 'html',
                site: 'Europe PMC',
                url: 'https://europepmc.org/articles/PMC7654321',
              },
            },
          },
        },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await resolveOpenAccess(
      source({ pmid: '54321', pmcid: 'PMC7654321', doi: undefined }),
    );

    expect(result).toMatchObject({
      accessStatus: 'repository_copy',
      fullTextUrl: 'https://europepmc.org/articles/PMC7654321',
      fullTextSource: 'Europe PMC',
      accessCheckedProviders: ['europe-pmc'],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const queryUrl = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(queryUrl.searchParams.get('query')).toBe('PMCID:PMC7654321');
  });

  it('continues to Europe PMC when the Unpaywall request fails', async () => {
    vi.stubEnv('UNPAYWALL_EMAIL', 'research@example.test');
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.hostname === 'api.unpaywall.org') {
        return new Response('temporarily unavailable', { status: 503 });
      }
      return Response.json({
        hitCount: 1,
        resultList: {
          result: {
            id: '12345',
            source: 'MED',
            title: 'Artigo veterinário',
            pmid: '12345',
            isOpenAccess: 'Y',
            inEPMC: 'Y',
            fullTextUrlList: {
              fullTextUrl: {
                availability: 'Open access',
                documentStyle: 'html',
                site: 'Europe PMC',
                url: 'https://europepmc.org/article/MED/12345',
              },
            },
          },
        },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await resolveOpenAccess(
      source({ doi: '10.1000/example', pmid: '12345' }),
    );

    expect(result).toMatchObject({
      accessStatus: 'repository_copy',
      fullTextUrl: 'https://europepmc.org/article/MED/12345',
      accessCheckedProviders: ['europe-pmc'],
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('does not call a provider or claim a result when no identifier exists', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await resolveOpenAccess(
      source({ doi: undefined, pmid: undefined }),
    );

    expect(result.accessStatus).toBe('not_checked');
    expect(result.fullTextUrl).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('labels an OpenAlex publisher page without claiming open access', async () => {
    vi.stubEnv('UNPAYWALL_EMAIL', '');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ hitCount: 0, resultList: {} })),
    );

    const result = await resolveOpenAccess(
      source({
        doi: '10.1000/example',
        openAccessEvidence: {
          openAlex: {
            isOpenAccess: false,
            status: 'closed',
            candidates: [],
            publisherPage: {
              url: 'https://publisher.example/article/1',
              sourceName: 'Veterinary Journal',
            },
          },
        },
      }),
    );

    expect(result).toMatchObject({
      accessStatus: 'publisher_page',
      accessPageUrl: 'https://publisher.example/article/1',
      openAccessStatus: 'closed',
      fullTextUrl: undefined,
    });
  });

  it('uses the restricted-or-unknown status after providers report no open copy', async () => {
    vi.stubEnv('UNPAYWALL_EMAIL', '');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ hitCount: 0, resultList: {} })),
    );

    const result = await resolveOpenAccess(
      source({
        doi: '10.1000/example',
        openAccessEvidence: {
          openAlex: { isOpenAccess: false, candidates: [] },
        },
      }),
    );

    expect(result.accessStatus).toBe('restricted_or_unknown');
    expect(result.fullTextUrl).toBeUndefined();
  });

  it('does not claim an open copy when evidence has no usable URL', async () => {
    const result = await resolveOpenAccess(
      source({
        openAccessEvidence: {
          openAlex: {
            isOpenAccess: true,
            status: 'green',
            candidates: [],
          },
        },
      }),
    );

    expect(result.accessStatus).toBe('restricted_or_unknown');
    expect(result.fullTextUrl).toBeUndefined();
  });
});

describe('resolveOpenAccessForSources', () => {
  it('caps batch size at ten sources and preserves their order', async () => {
    const input = Array.from({ length: 12 }, (_, index) =>
      source({ title: `Paper ${index}`, doi: undefined, pmid: undefined }),
    );

    const result = await resolveOpenAccessForSources(input, {
      concurrency: 20,
    });

    expect(result).toHaveLength(10);
    expect(result.map(({ title }) => title)).toEqual(
      input.slice(0, 10).map(({ title }) => title),
    );
    expect(
      result.every(({ accessStatus }) => accessStatus === 'not_checked'),
    ).toBe(true);
  });
});

describe('SourceCard', () => {
  it('does not show an unverified full-text link', () => {
    const markup = renderToStaticMarkup(
      createElement(SourceCard, {
        source: source({
          accessStatus: 'restricted_or_unknown',
          fullTextUrl: 'https://repository.example/not-confirmed.pdf',
        }),
      }),
    );

    expect(markup).toContain('Não encontramos uma versão de acesso aberto');
    expect(markup).not.toContain('repository.example/not-confirmed.pdf');
    expect(markup).toContain('Abrir registro original');
  });
});

function source(
  overrides: Partial<NormalizedResearchSource> = {},
): NormalizedResearchSource {
  const provider = overrides.provider ?? 'pubmed';
  const providerRecordId = overrides.providerRecordId ?? '12345';
  return {
    provider,
    providerRecordId,
    providerRecords: [{ provider, recordId: providerRecordId }],
    title: 'Artigo veterinário sobre cães',
    authors: ['Autora Exemplo'],
    pmid: '12345',
    landingUrl: 'https://pubmed.ncbi.nlm.nih.gov/12345/',
    retrievedAt: '2026-12-18T12:00:00.000Z',
    ...overrides,
  };
}
