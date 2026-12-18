import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchEuropePmc } from '../../src/lib/research/providers/europe-pmc';
import { fetchProviderJson } from '../../src/lib/research/providers/http';
import { searchOpenAlex } from '../../src/lib/research/providers/openalex';
import { searchPubMed } from '../../src/lib/research/providers/pubmed';
import type { ProviderSearchInput } from '../../src/lib/research/types';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('PubMed adapter', () => {
  it('returns not-configured until NCBI contact details are supplied', async () => {
    vi.stubEnv('NCBI_TOOL_NAME', '');
    vi.stubEnv('NCBI_CONTACT_EMAIL', '');

    await expect(searchPubMed(searchInput)).resolves.toMatchObject({
      provider: 'pubmed',
      status: 'not-configured',
      items: [],
    });
  });

  it('fetches a batch of PubMed records and normalizes returned metadata', async () => {
    vi.stubEnv('NCBI_TOOL_NAME', 'VetPesquisa');
    vi.stubEnv('NCBI_CONTACT_EMAIL', 'developer@example.test');
    vi.stubEnv('NCBI_API_KEY', 'test-key');

    const xml = `<?xml version="1.0"?><PubmedArticleSet><PubmedArticle><MedlineCitation><PMID>12345</PMID><Article><Journal><Title>Veterinary Journal</Title><JournalIssue><PubDate><Year>2024</Year><Month>Feb</Month><Day>3</Day></PubDate></JournalIssue></Journal><ArticleTitle>Canine renal function</ArticleTitle><AuthorList><Author><LastName>Doe</LastName><ForeName>Jane</ForeName></Author></AuthorList><Abstract><AbstractText Label="BACKGROUND">A veterinary abstract.</AbstractText></Abstract><PublicationTypeList><PublicationType>Journal Article</PublicationType></PublicationTypeList><Language>eng</Language></Article></MedlineCitation><PubmedData><ArticleIdList><ArticleId IdType="doi">10.1000/example</ArticleId><ArticleId IdType="pmc">PMC123456</ArticleId></ArticleIdList></PubmedData></PubmedArticle></PubmedArticleSet>`;

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith('/esearch.fcgi')) {
        return Response.json({
          esearchresult: { count: '1', idlist: ['12345'] },
        });
      }
      return new Response(xml, {
        status: 200,
        headers: { 'content-type': 'application/xml' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await searchPubMed(searchInput);

    expect(result.status).toBe('ok');
    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      title: 'Canine renal function',
      authors: ['Jane Doe'],
      publicationDate: '2024-02-03',
      doi: '10.1000/example',
      pmid: '12345',
      pmcid: 'PMC123456',
      abstract: 'A veterinary abstract.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const searchUrl = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(searchUrl.searchParams.get('api_key')).toBe('test-key');
  });
});

describe('Europe PMC adapter', () => {
  it('validates JSON and maps the core search fields', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          hitCount: 1,
          resultList: {
            result: {
              id: '12345',
              source: 'MED',
              title: 'Canine renal function',
              authorList: { author: [{ fullName: 'Jane Doe' }] },
              journalTitle: 'Veterinary Journal',
              firstPublicationDate: '2024-02-03',
              doi: '10.1000/example',
              pmid: '12345',
              abstractText: 'A veterinary abstract.',
              pubType: ['Journal Article'],
              language: 'eng',
              isOpenAccess: 'Y',
              inEPMC: 'Y',
              hasPDF: 'Y',
              hasBook: 'N',
              fullTextUrlList: {
                fullTextUrl: [
                  {
                    availability: 'Open access',
                    documentStyle: 'pdf',
                    site: 'Europe PMC',
                    url: 'https://europepmc.org/articles/PMC123456',
                  },
                ],
              },
            },
          },
        }),
      ),
    );

    const result = await searchEuropePmc(searchInput);

    expect(result.status).toBe('ok');
    expect(result.items[0]).toMatchObject({
      provider: 'europe-pmc',
      providerRecordId: 'MED:12345',
      title: 'Canine renal function',
      authors: ['Jane Doe'],
      landingUrl: 'https://europepmc.org/article/MED/12345',
      pmid: '12345',
      openAccessEvidence: {
        europePmc: {
          isOpenAccess: true,
          inEuropePmc: true,
          hasPdf: true,
          candidates: [
            {
              provider: 'europe-pmc',
              url: 'https://europepmc.org/articles/PMC123456',
              hostType: 'repository',
              sourceName: 'Europe PMC',
              format: 'pdf',
            },
          ],
        },
      },
    });
  });

  it('marks malformed external JSON as an adapter error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ unexpected: true })),
    );

    await expect(searchEuropePmc(searchInput)).resolves.toMatchObject({
      status: 'error',
      errorCode: 'invalid-response',
      items: [],
    });
  });
});

describe('OpenAlex adapter', () => {
  it('reconstructs the abstract and uses the returned work metadata', async () => {
    vi.stubEnv('OPENALEX_API_KEY', 'test-openalex-key');
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, options?: RequestInit) => {
        void input;
        void options;
        return Response.json({
          meta: { count: 1 },
          results: [
            {
              id: 'https://openalex.org/W123',
              doi: 'https://doi.org/10.1000/example',
              title: 'Canine renal function',
              publication_year: 2024,
              publication_date: '2024-02-03',
              authorships: [{ author: { display_name: 'Jane Doe' } }],
              primary_location: {
                landing_page_url: 'https://publisher.example/article/123',
                source: { display_name: 'Veterinary Journal' },
              },
              best_oa_location: {
                landing_page_url: 'https://repository.example/article/123',
                pdf_url: 'https://repository.example/article/123.pdf',
                version: 'acceptedVersion',
                license: 'cc-by',
                is_oa: true,
                source: {
                  display_name: 'University Repository',
                  type: 'repository',
                },
              },
              oa_locations: [],
              open_access: {
                is_oa: true,
                oa_status: 'green',
                oa_url: 'https://repository.example/article/123.pdf',
              },
              type: 'article',
              language: 'en',
              abstract_inverted_index: {
                renal: [2],
                function: [1],
                canine: [0],
              },
            },
          ],
        });
      },
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await searchOpenAlex(searchInput);

    expect(result.status).toBe('ok');
    expect(result.items[0]).toMatchObject({
      title: 'Canine renal function',
      doi: '10.1000/example',
      abstract: 'canine function renal',
      publicationYear: 2024,
      landingUrl: 'https://publisher.example/article/123',
      openAccessStatus: 'green',
      openAccessEvidence: {
        openAlex: {
          isOpenAccess: true,
          status: 'green',
          candidates: [
            {
              provider: 'openalex',
              url: 'https://repository.example/article/123.pdf',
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
    const options = fetchMock.mock.calls[0]?.[1];
    expect(options?.headers).toMatchObject({
      Authorization: 'Bearer test-openalex-key',
    });
  });

  it('drops insecure OA links instead of returning them as full text', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          meta: { count: 1 },
          results: [
            {
              id: 'https://openalex.org/W999',
              title: 'Insecure location example',
              best_oa_location: {
                landing_page_url: 'http://repository.example/article/999',
                pdf_url: 'http://repository.example/article/999.pdf',
                is_oa: true,
                source: { display_name: 'Repository', type: 'repository' },
              },
              open_access: {
                is_oa: true,
                oa_status: 'green',
                oa_url: 'http://repository.example/article/999.pdf',
              },
            },
          ],
        }),
      ),
    );

    const result = await searchOpenAlex(searchInput);

    expect(result.status).toBe('ok');
    expect(result.items[0]?.openAccessEvidence?.openAlex?.candidates).toEqual(
      [],
    );
  });
});

describe('provider HTTP retry policy', () => {
  it('retries a transient 503 at most once', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('temporary failure', {
          status: 503,
          headers: { 'retry-after': '0' },
        }),
      )
      .mockResolvedValueOnce(Response.json({ valid: true }));
    vi.stubGlobal('fetch', fetchMock);

    const value = await fetchProviderJson(
      new URL('https://api.example.test/resource'),
      { parse: (input: unknown) => input },
    );

    expect(value).toEqual({ valid: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry indefinitely after repeated server failures', async () => {
    const fetchMock = vi.fn(
      async () => new Response('failure', { status: 503 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      fetchProviderJson(new URL('https://api.example.test/resource'), {
        parse: (input: unknown) => input,
      }),
    ).rejects.toMatchObject({ code: 'http-error' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('classifies a timed out request without retrying it', async () => {
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, options?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener(
            'abort',
            () => reject(options.signal?.reason),
            { once: true },
          );
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      fetchProviderJson(
        new URL('https://api.example.test/resource'),
        { parse: (input: unknown) => input },
        { timeoutMs: 5 },
      ),
    ).rejects.toMatchObject({ code: 'timeout' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

const searchInput: ProviderSearchInput = {
  query: 'canine renal function',
  limit: 5,
};
