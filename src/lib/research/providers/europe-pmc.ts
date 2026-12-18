import 'server-only';

import { z } from 'zod';
import {
  cleanQuery,
  createNormalizedSource,
  normalizeAbstract,
  normalizeAuthors,
  normalizeDoi,
  normalizePublicationDate,
  safeHttpsUrl,
} from '../normalize';
import type {
  OpenAccessCandidate,
  NormalizedResearchSource,
  ProviderSearchInput,
  ProviderSearchResult,
  ResearchProvider,
} from '../types';
import { fetchProviderJson, ProviderRequestError } from './http';

const EUROPE_PMC_SEARCH_URL =
  'https://www.ebi.ac.uk/europepmc/webservices/rest/search';

const authorSchema = z
  .object({
    fullName: z.string().nullish(),
    firstName: z.string().nullish(),
    lastName: z.string().nullish(),
  })
  .passthrough();

const fullTextLinkSchema = z
  .object({
    availability: z.string().nullish(),
    documentStyle: z.string().nullish(),
    site: z.string().nullish(),
    url: z.string().nullish(),
  })
  .passthrough();

const resultSchema = z
  .object({
    id: z.string().trim().min(1),
    source: z.string().trim().min(1).optional(),
    title: z.string().nullish(),
    authorString: z.string().nullish(),
    authorList: z
      .object({ author: z.union([authorSchema, z.array(authorSchema)]) })
      .nullish(),
    journalTitle: z.string().nullish(),
    firstPublicationDate: z.string().nullish(),
    doi: z.string().nullish(),
    pmid: z.string().nullish(),
    pmcid: z.string().nullish(),
    abstractText: z.string().nullish(),
    pubType: z.union([z.string(), z.array(z.string())]).nullish(),
    language: z.string().nullish(),
    isOpenAccess: z.enum(['Y', 'N']).nullish(),
    inEPMC: z.enum(['Y', 'N']).nullish(),
    hasPDF: z.enum(['Y', 'N']).nullish(),
    hasBook: z.enum(['Y', 'N']).nullish(),
    fullTextUrlList: z
      .object({
        fullTextUrl: z.union([fullTextLinkSchema, z.array(fullTextLinkSchema)]),
      })
      .nullish(),
    license: z.string().nullish(),
  })
  .passthrough();

const searchResponseSchema = z
  .object({
    hitCount: z.union([
      z.number().int().nonnegative(),
      z.string().regex(/^\d+$/u),
    ]),
    resultList: z.object({
      result: z.union([resultSchema, z.array(resultSchema)]).optional(),
    }),
  })
  .passthrough();

export const europePmcProvider: ResearchProvider = {
  id: 'europe-pmc',
  search: searchEuropePmc,
};

export interface EuropePmcAccessLookup {
  status: 'found' | 'empty' | 'error' | 'timeout';
  evidence?: NonNullable<
    NonNullable<NormalizedResearchSource['openAccessEvidence']>['europePmc']
  >;
}

export async function lookupEuropePmcAccess(
  input: { doi?: string; pmid?: string; pmcid?: string },
  signal?: AbortSignal,
): Promise<EuropePmcAccessLookup> {
  const query = createIdentifierQuery(input);
  if (!query) return { status: 'empty' };

  try {
    const url = new URL(EUROPE_PMC_SEARCH_URL);
    url.searchParams.set('query', query);
    url.searchParams.set('format', 'json');
    url.searchParams.set('resultType', 'core');
    url.searchParams.set('pageSize', '1');
    url.searchParams.set('page', '1');

    const response = await fetchProviderJson(url, searchResponseSchema, {
      signal,
    });
    const returned = response.resultList.result;
    const record = Array.isArray(returned) ? returned[0] : returned;
    if (!record) return { status: 'empty' };
    if (!matchesIdentifier(record, input)) return { status: 'empty' };

    const source = normalizeEuropePmcRecord(record, new Date().toISOString());
    return source?.openAccessEvidence?.europePmc
      ? { status: 'found', evidence: source.openAccessEvidence.europePmc }
      : { status: 'empty' };
  } catch (error) {
    return {
      status:
        error instanceof ProviderRequestError && error.code === 'timeout'
          ? 'timeout'
          : 'error',
    };
  }
}

export async function searchEuropePmc(
  input: ProviderSearchInput,
): Promise<ProviderSearchResult> {
  const startedAt = Date.now();
  try {
    const url = new URL(EUROPE_PMC_SEARCH_URL);
    url.searchParams.set('query', buildEuropePmcQuery(input));
    url.searchParams.set('format', 'json');
    url.searchParams.set('resultType', 'core');
    url.searchParams.set('pageSize', String(input.limit));
    url.searchParams.set('page', '1');

    const response = await fetchProviderJson(url, searchResponseSchema, {
      signal: input.signal,
    });
    const returned = response.resultList.result;
    const results =
      returned === undefined
        ? []
        : Array.isArray(returned)
          ? returned
          : [returned];
    const retrievedAt = new Date().toISOString();
    const items = results
      .map((record) => normalizeEuropePmcRecord(record, retrievedAt))
      .filter((source): source is NonNullable<typeof source> => source !== null)
      .slice(0, input.limit);

    return {
      provider: 'europe-pmc',
      items,
      total: Number(response.hitCount),
      durationMs: Math.max(0, Date.now() - startedAt),
      status: items.length ? 'ok' : 'empty',
    };
  } catch (error) {
    return {
      provider: 'europe-pmc',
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

function buildEuropePmcQuery(input: ProviderSearchInput): string {
  const terms = [`(${cleanQuery(input.query)})`];
  if (input.yearFrom !== undefined || input.yearTo !== undefined) {
    const from = `${input.yearFrom ?? 1800}-01-01`;
    const to = `${input.yearTo ?? new Date().getUTCFullYear()}-12-31`;
    terms.push(`FIRST_PDATE:[${from} TO ${to}]`);
  }
  return terms.join(' AND ');
}

function normalizeEuropePmcRecord(
  record: z.infer<typeof resultSchema>,
  retrievedAt: string,
) {
  const title = record.title?.trim();
  const source = record.source?.trim().toUpperCase();
  if (!title) return null;

  const pmid =
    record.pmid && /^\d+$/u.test(record.pmid) ? record.pmid : undefined;
  const pmcid =
    record.pmcid && /^PMC\d+$/iu.test(record.pmcid)
      ? record.pmcid.toUpperCase()
      : undefined;
  const doi = normalizeDoi(record.doi);
  const landingUrl = pmid
    ? `https://europepmc.org/article/MED/${pmid}`
    : pmcid
      ? `https://europepmc.org/article/PMC/${pmcid}`
      : source &&
          /^[A-Z]{2,8}$/u.test(source) &&
          /^[A-Za-z0-9._-]+$/u.test(record.id)
        ? `https://europepmc.org/article/${source}/${encodeURIComponent(record.id)}`
        : doi
          ? `https://doi.org/${encodeURIComponent(doi)}`
          : undefined;
  if (!landingUrl) return null;

  const authorList = record.authorList?.author;
  const authorNames = authorList
    ? (Array.isArray(authorList) ? authorList : [authorList]).map(
        (author) =>
          author.fullName?.trim() ||
          [author.firstName?.trim(), author.lastName?.trim()]
            .filter(Boolean)
            .join(' '),
      )
    : (record.authorString ?? '').split(/,\s+/u);
  const publicationDate = normalizePublicationDate(record.firstPublicationDate);
  const pubType = record.pubType
    ? Array.isArray(record.pubType)
      ? record.pubType
      : [record.pubType]
    : undefined;
  const openAccessEvidence = normalizeEuropePmcEvidence(record, {
    pmid,
    pmcid,
    source,
  });

  return createNormalizedSource(
    'europe-pmc',
    `${source ?? 'EPMC'}:${record.id}`,
    {
      title,
      authors: normalizeAuthors(authorNames),
      journal: record.journalTitle?.trim() || undefined,
      publicationDate: publicationDate.date,
      publicationYear: publicationDate.year,
      doi,
      pmid,
      pmcid,
      abstract: normalizeAbstract(record.abstractText),
      publicationType: pubType?.filter(Boolean),
      language: record.language?.trim() || undefined,
      landingUrl,
      openAccessEvidence: { europePmc: openAccessEvidence },
    },
    retrievedAt,
  );
}

function createIdentifierQuery(input: {
  doi?: string;
  pmid?: string;
  pmcid?: string;
}): string | undefined {
  if (input.pmcid && /^PMC\d+$/iu.test(input.pmcid)) {
    return `PMCID:${input.pmcid.toUpperCase()}`;
  }
  if (input.pmid && /^\d+$/u.test(input.pmid)) {
    return `EXT_ID:${input.pmid} AND SRC:MED`;
  }
  if (input.doi) {
    const doi = normalizeDoi(input.doi);
    return doi ? `DOI:${doi}` : undefined;
  }
  return undefined;
}

function matchesIdentifier(
  record: z.infer<typeof resultSchema>,
  input: { doi?: string; pmid?: string; pmcid?: string },
): boolean {
  if (input.pmcid) {
    return record.pmcid?.toUpperCase() === input.pmcid.toUpperCase();
  }
  if (input.pmid) return record.pmid === input.pmid;
  const expectedDoi = normalizeDoi(input.doi)?.toLowerCase();
  return Boolean(
    expectedDoi && normalizeDoi(record.doi)?.toLowerCase() === expectedDoi,
  );
}

function normalizeEuropePmcEvidence(
  record: z.infer<typeof resultSchema>,
  ids: { pmid?: string; pmcid?: string; source?: string },
) {
  const links = record.fullTextUrlList?.fullTextUrl;
  const linkList = links ? (Array.isArray(links) ? links : [links]) : [];
  const hasExplicitOpenLink = linkList.some(
    (link) => link.availability?.toLowerCase().includes('open access') === true,
  );
  const candidates = linkList
    .filter(
      (link) =>
        link.availability?.toLowerCase().includes('open access') === true,
    )
    .map((link): OpenAccessCandidate | null => {
      const url = safeHttpsUrl(link.url);
      if (!url) return null;
      const site = link.site?.trim();
      const hostType = /europe\s*pmc|pubmed\s*central|\bpmc\b/iu.test(
        site ?? '',
      )
        ? 'repository'
        : 'unknown';
      const style = link.documentStyle?.trim().toLowerCase();
      return {
        provider: 'europe-pmc',
        url,
        hostType,
        sourceName: site || 'Europe PMC',
        format: style === 'pdf' ? 'pdf' : style === 'html' ? 'html' : 'other',
        license: record.license?.trim() || undefined,
      };
    })
    .filter(
      (candidate): candidate is OpenAccessCandidate => candidate !== null,
    );

  const recordUrl = ids.pmid
    ? `https://europepmc.org/article/MED/${ids.pmid}`
    : ids.pmcid
      ? `https://europepmc.org/article/PMC/${ids.pmcid}`
      : ids.source && /^[A-Z]{2,8}$/u.test(ids.source)
        ? `https://europepmc.org/article/${ids.source}/${encodeURIComponent(
            record.id,
          )}`
        : undefined;

  return {
    isOpenAccess: record.isOpenAccess
      ? record.isOpenAccess === 'Y'
      : hasExplicitOpenLink
        ? true
        : undefined,
    inEuropePmc: record.inEPMC ? record.inEPMC === 'Y' : undefined,
    hasPdf: record.hasPDF ? record.hasPDF === 'Y' : undefined,
    hasBook: record.hasBook ? record.hasBook === 'Y' : undefined,
    candidates: uniqueCandidates(candidates).slice(0, 100),
    recordUrl,
  };
}

function uniqueCandidates(
  candidates: OpenAccessCandidate[],
): OpenAccessCandidate[] {
  const unique = new Map<string, OpenAccessCandidate>();
  for (const candidate of candidates) {
    if (!unique.has(candidate.url)) unique.set(candidate.url, candidate);
  }
  return [...unique.values()];
}
