import { normalizeDoi } from './normalize';
import type { NormalizedResearchSource, OpenAccessCandidate } from './types';

export function deduplicateResearchSources(
  sources: NormalizedResearchSource[],
): NormalizedResearchSource[] {
  const groups: NormalizedResearchSource[] = [];

  for (const source of sources) {
    const sourceKeys = identityKeys(source);
    const matchingIndexes = groups.flatMap((group, index) =>
      identityKeys(group).some((key) => sourceKeys.includes(key))
        ? [index]
        : [],
    );

    if (matchingIndexes.length === 0) {
      groups.push({ ...source, providerRecords: [...source.providerRecords] });
      continue;
    }

    const firstIndex = matchingIndexes[0];
    const combined = matchingIndexes
      .map((index) => groups[index])
      .reduce(mergeSources, source);

    for (const index of matchingIndexes.slice().reverse())
      groups.splice(index, 1);
    groups.splice(firstIndex, 0, combined);
  }

  return groups.map((source) => {
    const deduplicated = { ...source };
    delete deduplicated.localId;
    delete deduplicated.ranking;
    return deduplicated;
  });
}

function identityKeys(source: NormalizedResearchSource): string[] {
  const keys: string[] = [];
  const doi = normalizeDoi(source.doi)?.toLowerCase();
  if (doi) keys.push(`doi:${doi}`);
  if (source.pmid) keys.push(`pmid:${source.pmid}`);
  if (source.pmcid) keys.push(`pmcid:${source.pmcid.toUpperCase()}`);

  const year = source.publicationYear;
  const title = normalizeTitle(source.title);
  if (year && title.length >= 8) keys.push(`title-year:${title}:${year}`);
  return keys;
}

function normalizeTitle(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/gu, ' ');
}

function mergeSources(
  left: NormalizedResearchSource,
  right: NormalizedResearchSource,
): NormalizedResearchSource {
  const primary = completeness(right) > completeness(left) ? right : left;
  const secondary = primary === left ? right : left;
  const providerRecords = uniqueProviderRecords([
    ...left.providerRecords,
    ...right.providerRecords,
  ]);

  return {
    ...secondary,
    ...primary,
    title: chooseLonger(primary.title, secondary.title) ?? primary.title,
    authors: chooseAuthors(primary.authors, secondary.authors),
    journal: primary.journal || secondary.journal,
    publicationDate: primary.publicationDate || secondary.publicationDate,
    publicationYear: primary.publicationYear || secondary.publicationYear,
    doi: normalizeDoi(primary.doi) || normalizeDoi(secondary.doi),
    pmid: primary.pmid || secondary.pmid,
    pmcid: primary.pmcid || secondary.pmcid,
    abstract: chooseLonger(primary.abstract, secondary.abstract),
    publicationType: primary.publicationType?.length
      ? primary.publicationType
      : secondary.publicationType,
    language: primary.language || secondary.language,
    landingUrl: primary.landingUrl || secondary.landingUrl,
    isPeerReviewed: primary.isPeerReviewed ?? secondary.isPeerReviewed,
    openAccessStatus: primary.openAccessStatus || secondary.openAccessStatus,
    accessStatus: primary.accessStatus || secondary.accessStatus,
    accessPageUrl: primary.accessPageUrl || secondary.accessPageUrl,
    accessCheckedAt: primary.accessCheckedAt || secondary.accessCheckedAt,
    accessCheckedProviders: [
      ...new Set([
        ...(left.accessCheckedProviders ?? []),
        ...(right.accessCheckedProviders ?? []),
      ]),
    ],
    openAccessEvidence: mergeOpenAccessEvidence(
      left.openAccessEvidence,
      right.openAccessEvidence,
    ),
    fullTextUrl: primary.fullTextUrl || secondary.fullTextUrl,
    fullTextSource: primary.fullTextSource || secondary.fullTextSource,
    fullTextVersion: primary.fullTextVersion || secondary.fullTextVersion,
    license: primary.license || secondary.license,
    providerRecords,
    retrievedAt: laterTimestamp(left.retrievedAt, right.retrievedAt),
  };
}

function mergeOpenAccessEvidence(
  left: NormalizedResearchSource['openAccessEvidence'],
  right: NormalizedResearchSource['openAccessEvidence'],
): NormalizedResearchSource['openAccessEvidence'] {
  if (!left) return right;
  if (!right) return left;

  const openAlex =
    left.openAlex || right.openAlex
      ? {
          isOpenAccess: mergeBoolean(
            left.openAlex?.isOpenAccess,
            right.openAlex?.isOpenAccess,
          ),
          status:
            left.openAlex?.status && left.openAlex.status !== 'unknown'
              ? left.openAlex.status
              : right.openAlex?.status || left.openAlex?.status,
          candidates: uniqueCandidates([
            ...(left.openAlex?.candidates ?? []),
            ...(right.openAlex?.candidates ?? []),
          ]),
          publisherPage:
            left.openAlex?.publisherPage || right.openAlex?.publisherPage,
        }
      : undefined;
  const europePmc =
    left.europePmc || right.europePmc
      ? {
          isOpenAccess: mergeBoolean(
            left.europePmc?.isOpenAccess,
            right.europePmc?.isOpenAccess,
          ),
          inEuropePmc: mergeBoolean(
            left.europePmc?.inEuropePmc,
            right.europePmc?.inEuropePmc,
          ),
          hasPdf: mergeBoolean(left.europePmc?.hasPdf, right.europePmc?.hasPdf),
          hasBook: mergeBoolean(
            left.europePmc?.hasBook,
            right.europePmc?.hasBook,
          ),
          candidates: uniqueCandidates([
            ...(left.europePmc?.candidates ?? []),
            ...(right.europePmc?.candidates ?? []),
          ]),
          recordUrl: left.europePmc?.recordUrl || right.europePmc?.recordUrl,
        }
      : undefined;
  const unpaywall =
    left.unpaywall || right.unpaywall
      ? {
          isOpenAccess: mergeBoolean(
            left.unpaywall?.isOpenAccess,
            right.unpaywall?.isOpenAccess,
          ),
          status:
            left.unpaywall?.status && left.unpaywall.status !== 'unknown'
              ? left.unpaywall.status
              : right.unpaywall?.status || left.unpaywall?.status,
          candidates: uniqueCandidates([
            ...(left.unpaywall?.candidates ?? []),
            ...(right.unpaywall?.candidates ?? []),
          ]),
        }
      : undefined;

  return { openAlex, unpaywall, europePmc };
}

function mergeBoolean(
  left: boolean | undefined,
  right: boolean | undefined,
): boolean | undefined {
  if (left === true || right === true) return true;
  if (left === false || right === false) return false;
  return undefined;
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

function completeness(source: NormalizedResearchSource): number {
  return (
    Number(Boolean(source.abstract)) * 8 +
    source.authors.length * 2 +
    Number(Boolean(source.doi)) * 3 +
    Number(Boolean(source.journal)) * 2 +
    Number(Boolean(source.publicationDate || source.publicationYear)) +
    (source.publicationType?.length ?? 0)
  );
}

function chooseAuthors(primary: string[], secondary: string[]): string[] {
  const candidates = primary.length >= secondary.length ? primary : secondary;
  return [
    ...new Set(candidates.map((author) => author.trim()).filter(Boolean)),
  ];
}

function chooseLonger(
  first: string | undefined,
  second: string | undefined,
): string | undefined {
  if (!first) return second;
  if (!second) return first;
  return first.length >= second.length ? first : second;
}

function uniqueProviderRecords(
  records: NormalizedResearchSource['providerRecords'],
): NormalizedResearchSource['providerRecords'] {
  const unique = new Map<
    string,
    NormalizedResearchSource['providerRecords'][number]
  >();
  for (const record of records) {
    unique.set(`${record.provider}:${record.recordId}`, record);
  }
  return [...unique.values()];
}

function laterTimestamp(first: string, second: string): string {
  return first >= second ? first : second;
}
