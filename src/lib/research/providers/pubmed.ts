import 'server-only';

import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { z } from 'zod';
import {
  cleanQuery,
  createNormalizedSource,
  normalizeAbstract,
  normalizeAuthors,
  normalizeDoi,
  normalizePublicationDate,
} from '../normalize';
import type {
  ProviderSearchInput,
  ProviderSearchResult,
  ResearchProvider,
} from '../types';
import { getNcbiConfiguration } from './env';
import {
  fetchProviderJson,
  fetchProviderText,
  ProviderRequestError,
  reserveNcbiRequestSlot,
} from './http';

const NCBI_BASE_URL = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';

const esearchResponseSchema = z.object({
  esearchresult: z.object({
    count: z.string().regex(/^\d+$/u),
    idlist: z.array(z.string().regex(/^\d+$/u)),
  }),
});

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  textNodeName: '#text',
  parseTagValue: false,
  trimValues: true,
});

export const pubmedProvider: ResearchProvider = {
  id: 'pubmed',
  search: searchPubMed,
};

export async function searchPubMed(
  input: ProviderSearchInput,
): Promise<ProviderSearchResult> {
  const startedAt = Date.now();
  const configuration = getNcbiConfiguration();
  if (!configuration) {
    return result('not-configured', [], startedAt, 'ncbi-contact-required');
  }

  try {
    const idsResponse = await fetchProviderJson(
      buildNcbiUrl('esearch.fcgi', configuration, {
        db: 'pubmed',
        term: input.language
          ? `${cleanQuery(input.query)} AND ${input.language}[Language]`
          : cleanQuery(input.query),
        retmode: 'json',
        retmax: String(input.limit),
        sort: 'relevance',
        ...(input.yearFrom !== undefined || input.yearTo !== undefined
          ? {
              datetype: 'pdat',
              mindate: String(input.yearFrom ?? 1800),
              maxdate: String(input.yearTo ?? new Date().getUTCFullYear()),
            }
          : {}),
      }),
      esearchResponseSchema,
      {
        signal: input.signal,
        beforeAttempt: (signal) => reserveNcbiRequestSlot(signal),
      },
    );

    const ids = idsResponse.esearchresult.idlist.slice(0, input.limit);
    const total = Number(idsResponse.esearchresult.count);
    if (ids.length === 0)
      return result('empty', [], startedAt, undefined, total);

    const xml = await fetchProviderText(
      buildNcbiUrl('efetch.fcgi', configuration, {
        db: 'pubmed',
        id: ids.join(','),
        retmode: 'xml',
      }),
      {
        signal: input.signal,
        beforeAttempt: (signal) => reserveNcbiRequestSlot(signal),
      },
    );

    const validation = XMLValidator.validate(xml);
    if (validation !== true || /<!DOCTYPE|<!ENTITY/iu.test(xml)) {
      throw new ProviderRequestError('invalid-response');
    }

    const parsed: unknown = xmlParser.parse(xml);
    const parsedRoot = record(parsed);
    if (!('PubmedArticleSet' in parsedRoot)) {
      throw new ProviderRequestError('invalid-response');
    }
    const articleSet = record(parsedRoot.PubmedArticleSet);
    const articles = asArray(articleSet.PubmedArticle);
    const retrievedAt = new Date().toISOString();
    const items = articles
      .map((article) => parsePubMedArticle(article, retrievedAt))
      .filter(
        (article): article is NonNullable<typeof article> => article !== null,
      )
      .slice(0, input.limit);

    if (articles.length > 0 && items.length === 0) {
      throw new ProviderRequestError('invalid-response');
    }

    return result(
      items.length ? 'ok' : 'empty',
      items,
      startedAt,
      undefined,
      total,
    );
  } catch (error) {
    return result(statusFromError(error), [], startedAt, errorCode(error));
  }
}

function buildNcbiUrl(
  path: string,
  configuration: NonNullable<ReturnType<typeof getNcbiConfiguration>>,
  parameters: Record<string, string>,
): URL {
  const url = new URL(path, NCBI_BASE_URL);
  for (const [key, value] of Object.entries(parameters)) {
    url.searchParams.set(key, value);
  }
  url.searchParams.set('tool', configuration.tool);
  url.searchParams.set('email', configuration.email);
  if (configuration.apiKey)
    url.searchParams.set('api_key', configuration.apiKey);
  return url;
}

function parsePubMedArticle(
  value: unknown,
  retrievedAt: string,
): ReturnType<typeof createNormalizedSource> | null {
  const medlineCitation = record(record(value).MedlineCitation);
  const article = record(record(medlineCitation.Article));
  const pmid = textOf(medlineCitation.PMID);
  const title = textOf(article.ArticleTitle);
  if (!pmid || !/^\d+$/u.test(pmid) || !title) return null;

  const journalRecord = record(article.Journal);
  const journal = textOf(journalRecord.Title);
  const pubDate = record(record(journalRecord.JournalIssue).PubDate);
  const yearText = textOf(pubDate.Year);
  const monthText = numericMonth(textOf(pubDate.Month));
  const dayText = textOf(pubDate.Day)?.padStart(2, '0');
  const medlineDate = textOf(pubDate.MedlineDate);
  const preciseDate = yearText
    ? monthText
      ? `${yearText}-${monthText}${dayText ? `-${dayText}` : ''}`
      : yearText
    : medlineDate?.match(/^\d{4}/u)?.[0];
  const parsedDate = normalizePublicationDate(preciseDate);

  const authors = asArray(record(article.AuthorList).Author)
    .map((author) => {
      const entry = record(author);
      const collectiveName = textOf(entry.CollectiveName);
      if (collectiveName) return collectiveName;
      const givenNames = textOf(entry.ForeName) || textOf(entry.Initials);
      const lastName = textOf(entry.LastName);
      return [givenNames, lastName].filter(Boolean).join(' ');
    })
    .filter(Boolean);

  const pubmedData = record(record(value).PubmedData);
  const articleIdList = record(pubmedData.ArticleIdList);
  const articleIds = asArray(articleIdList.ArticleId);
  const doi = articleIds
    .map((entry) => ({
      type: textOf(record(entry)['@IdType']),
      value: textOf(entry),
    }))
    .find((entry) => entry.type?.toLowerCase() === 'doi');
  const pmcid = articleIds
    .map((entry) => textOf(entry))
    .find((id) => /^PMC\d+$/iu.test(id ?? ''));

  const abstractParts = asArray(record(article.Abstract).AbstractText)
    .map((part) => textOf(part))
    .filter(Boolean);
  const publicationTypes = asArray(
    record(article.PublicationTypeList).PublicationType,
  )
    .map((type) => textOf(type))
    .filter((type): type is string => Boolean(type));
  const language = textOf(asArray(article.Language)[0]);

  return createNormalizedSource(
    'pubmed',
    pmid,
    {
      title,
      authors: normalizeAuthors(authors),
      journal: journal || undefined,
      publicationDate: parsedDate.date,
      publicationYear: parsedDate.year,
      doi: normalizeDoi(doi?.value),
      pmid,
      pmcid: pmcid?.toUpperCase(),
      abstract: normalizeAbstract(abstractParts.join(' ')),
      publicationType: publicationTypes.length ? publicationTypes : undefined,
      language: language || undefined,
      landingUrl: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
    },
    retrievedAt,
  );
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asArray(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function textOf(value: unknown): string | undefined {
  if (typeof value === 'string' || typeof value === 'number') {
    const normalized = String(value).trim();
    return normalized || undefined;
  }
  if (Array.isArray(value)) {
    return value.map(textOf).filter(Boolean).join(' ').trim() || undefined;
  }
  const object = record(value);
  if ('#text' in object) return textOf(object['#text']);

  const parts = Object.entries(object)
    .filter(([key]) => !key.startsWith('@'))
    .map(([, child]) => textOf(child))
    .filter(Boolean);
  return parts.length ? parts.join(' ') : undefined;
}

function numericMonth(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (/^\d{1,2}$/u.test(value)) return value.padStart(2, '0');
  const monthIndex = [
    'jan',
    'feb',
    'mar',
    'apr',
    'may',
    'jun',
    'jul',
    'aug',
    'sep',
    'oct',
    'nov',
    'dec',
  ].indexOf(value.slice(0, 3).toLowerCase());
  return monthIndex >= 0 ? String(monthIndex + 1).padStart(2, '0') : undefined;
}

function result(
  status: ProviderSearchResult['status'],
  items: ProviderSearchResult['items'],
  startedAt: number,
  errorCode?: string,
  total?: number,
): ProviderSearchResult {
  return {
    provider: 'pubmed',
    items,
    total,
    durationMs: Math.max(0, Date.now() - startedAt),
    status,
    errorCode,
  };
}

function statusFromError(error: unknown): ProviderSearchResult['status'] {
  if (error instanceof ProviderRequestError && error.code === 'timeout')
    return 'timeout';
  return 'error';
}

function errorCode(error: unknown): string {
  if (error instanceof ProviderRequestError) return error.code;
  return 'provider-error';
}
