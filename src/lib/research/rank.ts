import type { NormalizedResearchSource } from './types';

const STOP_WORDS = new Set([
  'a',
  'as',
  'ao',
  'aos',
  'com',
  'da',
  'das',
  'de',
  'do',
  'dos',
  'e',
  'em',
  'for',
  'in',
  'na',
  'nas',
  'no',
  'nos',
  'o',
  'os',
  'para',
  'por',
  'the',
  'um',
  'uma',
]);

export function rankResearchSources(
  sources: NormalizedResearchSource[],
  query: string,
  filters: { yearFrom?: number; yearTo?: number } = {},
): NormalizedResearchSource[] {
  const terms = tokenize(query).filter((term) => !STOP_WORDS.has(term));

  return sources
    .map((source, originalIndex) => {
      const title = tokenize(source.title);
      const abstract = tokenize(source.abstract ?? '');
      const titleMatches = terms.filter((term) => title.includes(term));
      const abstractMatches = terms.filter((term) => abstract.includes(term));
      const score =
        titleMatches.length * 5 +
        abstractMatches.length * 2 +
        (containsPhrase(source.title, query) ? 8 : 0) +
        yearFilterScore(
          source.publicationYear,
          filters.yearFrom,
          filters.yearTo,
        );
      const reasons: string[] = [];

      if (containsPhrase(source.title, query))
        reasons.push('Frase da consulta presente no título');
      if (titleMatches.length) {
        reasons.push(`${titleMatches.length} termo(s) da consulta no título`);
      }
      if (abstractMatches.length) {
        reasons.push(
          `${abstractMatches.length} termo(s) da consulta no resumo`,
        );
      }
      if (source.publicationYear)
        reasons.push(`Publicado em ${source.publicationYear}`);

      return {
        source: {
          ...source,
          ranking: { score, reasons: reasons.slice(0, 10) },
        },
        originalIndex,
      };
    })
    .sort((left, right) => {
      const scoreDifference =
        (right.source.ranking?.score ?? 0) - (left.source.ranking?.score ?? 0);
      if (scoreDifference) return scoreDifference;

      const yearDifference =
        (right.source.publicationYear ?? 0) -
        (left.source.publicationYear ?? 0);
      return yearDifference || left.originalIndex - right.originalIndex;
    })
    .map(({ source }) => source);
}

function tokenize(value: string): string[] {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/gu, '')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

function containsPhrase(title: string, query: string): boolean {
  const normalizedTitle = tokenize(title).join(' ');
  const normalizedQuery = tokenize(query).join(' ');
  return (
    normalizedQuery.length > 0 && normalizedTitle.includes(normalizedQuery)
  );
}

function yearFilterScore(
  publicationYear: number | undefined,
  yearFrom: number | undefined,
  yearTo: number | undefined,
): number {
  if (!publicationYear || (yearFrom === undefined && yearTo === undefined))
    return 0;
  if (yearFrom !== undefined && publicationYear < yearFrom) return -10;
  if (yearTo !== undefined && publicationYear > yearTo) return -10;
  return 2;
}
