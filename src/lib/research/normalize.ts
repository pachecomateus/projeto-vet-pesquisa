import { normalizedResearchSourceSchema } from './schemas';
import type { ImplementedProviderId, NormalizedResearchSource } from './types';

const DEFAULT_MAX_ABSTRACT_CHARS = 2500;

export function cleanQuery(query: string): string {
  return query.trim().replace(/\s+/gu, ' ');
}

export function normalizeDoi(
  value: string | null | undefined,
): string | undefined {
  if (!value) return undefined;

  const doi = value
    .trim()
    .replace(/^doi:\s*/iu, '')
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//iu, '')
    .trim();

  if (!/^10\.\d{4,9}\/\S+$/iu.test(doi)) return undefined;
  return doi;
}

export function normalizePublicationDate(value: string | null | undefined): {
  date?: string;
  year?: number;
} {
  if (!value) return {};

  const candidate = value.trim();
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/u.exec(candidate);
  if (!match) return {};

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  if (year < 1500 || year > new Date().getUTCFullYear() + 2) return {};

  if (!monthText) return { date: yearText, year };

  const month = Number(monthText);
  if (month < 1 || month > 12) return {};

  if (!dayText) return { date: `${yearText}-${monthText}`, year };

  const day = Number(dayText);
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > maxDay) return {};

  return { date: candidate, year };
}

export function normalizeAuthors(
  authors: Array<string | null | undefined>,
): string[] {
  const normalized = authors
    .map((author) => author?.trim())
    .filter((author): author is string => Boolean(author))
    .slice(0, 250)
    .map((author) => author.slice(0, 500));
  return [...new Set(normalized)];
}

export function normalizeAbstract(
  abstract: string | null | undefined,
  maxChars = readAbstractLimit(),
): string | undefined {
  if (!abstract) return undefined;

  const normalized = abstract.replace(/\s+/gu, ' ').trim();
  if (!normalized) return undefined;
  return normalized.slice(0, maxChars);
}

export function reconstructInvertedIndex(
  invertedIndex: Record<string, number[]> | null | undefined,
  maxChars = readAbstractLimit(),
): string | undefined {
  if (!invertedIndex) return undefined;

  const positionedWords: Array<{ word: string; position: number }> = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const position of positions) {
      if (Number.isInteger(position) && position >= 0 && position < 100_000) {
        positionedWords.push({ word, position });
      }
    }
  }

  if (positionedWords.length === 0) return undefined;

  positionedWords.sort((left, right) => left.position - right.position);
  const abstract = positionedWords.map(({ word }) => word).join(' ');
  return normalizeAbstract(abstract, maxChars);
}

export function createNormalizedSource(
  provider: ImplementedProviderId,
  providerRecordId: string,
  input: Omit<
    NormalizedResearchSource,
    | 'provider'
    | 'providerRecordId'
    | 'providerRecords'
    | 'retrievedAt'
    | 'localId'
    | 'ranking'
  >,
  retrievedAt = new Date().toISOString(),
): NormalizedResearchSource {
  return normalizedResearchSourceSchema.parse({
    ...input,
    provider,
    providerRecordId,
    providerRecords: [{ provider, recordId: providerRecordId }],
    retrievedAt,
  });
}

export function safeHttpsUrl(
  value: string | null | undefined,
): string | undefined {
  if (!value) return undefined;

  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password)
      return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

function readAbstractLimit(): number {
  const configured = Number(process.env.MAX_ABSTRACT_CHARS);
  if (!Number.isFinite(configured) || configured < 100) {
    return DEFAULT_MAX_ABSTRACT_CHARS;
  }
  return Math.min(Math.floor(configured), 10_000);
}
