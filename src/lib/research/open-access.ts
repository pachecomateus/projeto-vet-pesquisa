import 'server-only';

import { lookupEuropePmcAccess } from './providers/europe-pmc';
import { lookupUnpaywall } from './providers/unpaywall';
import { normalizedResearchSourceSchema } from './schemas';
import type {
  NormalizedResearchSource,
  OpenAccessEvidence,
  OpenAccessAvailability,
  OpenAccessCandidate,
} from './types';
import { safeHttpsUrl } from './normalize';

const MAX_SOURCES_PER_RESOLUTION = 10;
const DEFAULT_CONCURRENCY = 3;
type EuropePmcEvidence = NonNullable<OpenAccessEvidence['europePmc']>;
type OpenAlexEvidence = NonNullable<OpenAccessEvidence['openAlex']>;

export type ResolvedResearchSource = NormalizedResearchSource & {
  accessStatus: OpenAccessAvailability;
  accessCheckedAt: string;
  accessCheckedProviders: Array<'openalex' | 'unpaywall' | 'europe-pmc'>;
};

export async function resolveOpenAccess(
  rawSource: NormalizedResearchSource,
  options: { signal?: AbortSignal } = {},
): Promise<ResolvedResearchSource> {
  const source = normalizedResearchSourceSchema.parse(rawSource);
  const evidence = structuredClone(source.openAccessEvidence ?? {});
  const checked = new Set<
    ResolvedResearchSource['accessCheckedProviders'][number]
  >();

  const openAlexEvidence = evidence.openAlex;
  if (openAlexEvidence && hasOpenAlexEvidence(openAlexEvidence)) {
    checked.add('openalex');
  }

  let candidate = findUsableCandidate(openAlexEvidence?.candidates ?? []);
  if (!candidate && source.doi) {
    const unpaywall = await lookupUnpaywall(source.doi, options.signal);
    if (unpaywall.status === 'found' || unpaywall.status === 'not-found') {
      checked.add('unpaywall');
    }
    if (unpaywall.status === 'found') {
      evidence.unpaywall = {
        isOpenAccess: unpaywall.isOpenAccess,
        status: unpaywall.openAccessStatus,
        candidates: unpaywall.candidates ?? [],
      };
      candidate = findUsableCandidate(unpaywall.candidates ?? []);
    }
  }

  let europePmcEvidence = evidence.europePmc;
  if (
    !candidate &&
    !hasEuropePmcEvidence(europePmcEvidence) &&
    hasEuropePmcIdentifier(source)
  ) {
    const lookup = await lookupEuropePmcAccess(
      { doi: source.doi, pmid: source.pmid, pmcid: source.pmcid },
      options.signal,
    );
    if (lookup.status === 'found' || lookup.status === 'empty') {
      checked.add('europe-pmc');
    }
    if (lookup.evidence) {
      europePmcEvidence = lookup.evidence;
      evidence.europePmc = lookup.evidence;
    }
  } else if (hasEuropePmcEvidence(europePmcEvidence)) {
    checked.add('europe-pmc');
  }

  if (!candidate) {
    candidate = findEuropePmcCandidate(europePmcEvidence);
  }

  const accessCheckedAt = new Date().toISOString();
  const accessCheckedProviders = (
    ['openalex', 'unpaywall', 'europe-pmc'] as const
  ).filter((provider) => checked.has(provider));
  const openAccessStatus = getOpenAccessColor(
    candidate,
    evidence,
    source.openAccessStatus,
  );

  if (candidate) {
    const url = safeHttpsUrl(candidate.url);
    if (url) {
      return {
        ...source,
        openAccessStatus: openAccessStatus ?? source.openAccessStatus,
        accessStatus:
          candidate.hostType === 'repository'
            ? 'repository_copy'
            : 'open_access',
        accessPageUrl: undefined,
        accessCheckedAt,
        accessCheckedProviders,
        fullTextUrl: url,
        fullTextSource:
          candidate.sourceName || providerLabel(candidate.provider),
        fullTextVersion: candidate.version,
        license: candidate.license,
        openAccessEvidence: evidence,
      };
    }
  }

  const publisherPage = openAlexEvidence?.publisherPage;
  const safePublisherPage = safeHttpsUrl(publisherPage?.url);
  return {
    ...source,
    openAccessStatus: openAccessStatus ?? source.openAccessStatus,
    accessStatus: safePublisherPage
      ? 'publisher_page'
      : accessCheckedProviders.length > 0
        ? 'restricted_or_unknown'
        : 'not_checked',
    accessPageUrl: safePublisherPage,
    accessCheckedAt,
    accessCheckedProviders,
    fullTextUrl: undefined,
    fullTextSource: undefined,
    fullTextVersion: undefined,
    license: undefined,
    openAccessEvidence: evidence,
  };
}

export async function resolveOpenAccessForSources(
  sources: NormalizedResearchSource[],
  options: { signal?: AbortSignal; concurrency?: number } = {},
): Promise<ResolvedResearchSource[]> {
  const boundedSources = sources.slice(0, MAX_SOURCES_PER_RESOLUTION);
  if (boundedSources.length === 0) return [];

  const requestedConcurrency = Number.isFinite(options.concurrency)
    ? Math.floor(options.concurrency ?? DEFAULT_CONCURRENCY)
    : DEFAULT_CONCURRENCY;
  const concurrency = Math.max(
    1,
    Math.min(DEFAULT_CONCURRENCY, Math.floor(requestedConcurrency)),
  );
  const results = new Array<ResolvedResearchSource>(boundedSources.length);
  let nextIndex = 0;

  await Promise.all(
    Array.from(
      { length: Math.min(concurrency, boundedSources.length) },
      async () => {
        while (nextIndex < boundedSources.length) {
          const index = nextIndex;
          nextIndex += 1;
          const source = boundedSources[index];
          if (!source) continue;

          try {
            results[index] = await resolveOpenAccess(source, options);
          } catch {
            results[index] = {
              ...source,
              accessStatus: 'not_checked',
              accessCheckedAt: new Date().toISOString(),
              accessCheckedProviders: [],
            };
          }
        }
      },
    ),
  );

  return results;
}

function hasOpenAlexEvidence(evidence: OpenAlexEvidence): boolean {
  return (
    evidence.isOpenAccess !== undefined ||
    evidence.candidates.length > 0 ||
    Boolean(evidence.publisherPage)
  );
}

function hasEuropePmcEvidence(
  evidence: EuropePmcEvidence | undefined,
): boolean {
  return Boolean(
    evidence &&
    (evidence.isOpenAccess !== undefined ||
      evidence.inEuropePmc !== undefined ||
      evidence.hasPdf !== undefined ||
      evidence.hasBook !== undefined ||
      evidence.candidates.length > 0),
  );
}

function hasEuropePmcIdentifier(
  source: Pick<NormalizedResearchSource, 'doi' | 'pmid' | 'pmcid'>,
): boolean {
  return Boolean(source.doi || source.pmid || source.pmcid);
}

function findEuropePmcCandidate(
  evidence: EuropePmcEvidence | undefined,
): OpenAccessCandidate | undefined {
  if (!evidence?.isOpenAccess) return undefined;
  const candidate = findUsableCandidate(evidence.candidates);
  if (candidate) return candidate;

  const recordUrl = safeHttpsUrl(evidence.recordUrl);
  return recordUrl
    ? {
        provider: 'europe-pmc',
        url: recordUrl,
        hostType: 'repository',
        sourceName: 'Europe PMC',
        format: 'html',
      }
    : undefined;
}

function getOpenAccessColor(
  candidate: OpenAccessCandidate | undefined,
  evidence: OpenAccessEvidence,
  fallback: NormalizedResearchSource['openAccessStatus'],
): NormalizedResearchSource['openAccessStatus'] {
  if (candidate?.provider === 'openalex') {
    return evidence.openAlex?.status ?? fallback;
  }
  if (candidate?.provider === 'unpaywall') {
    return (
      evidence.unpaywall?.status ??
      (evidence.openAlex?.status === 'closed'
        ? undefined
        : (evidence.openAlex?.status ?? fallback))
    );
  }
  if (candidate?.provider === 'europe-pmc') {
    const openAlexStatus = evidence.openAlex?.status;
    const unpaywallStatus = evidence.unpaywall?.status;
    return (
      (openAlexStatus && openAlexStatus !== 'closed'
        ? openAlexStatus
        : undefined) ??
      (unpaywallStatus && unpaywallStatus !== 'closed'
        ? unpaywallStatus
        : undefined) ??
      (fallback === 'closed' ? undefined : fallback)
    );
  }
  return evidence.openAlex?.status ?? evidence.unpaywall?.status ?? fallback;
}

function findUsableCandidate(
  candidates: OpenAccessCandidate[],
): OpenAccessCandidate | undefined {
  for (const candidate of candidates) {
    if (safeHttpsUrl(candidate.url)) return candidate;
  }
  return undefined;
}

function providerLabel(provider: OpenAccessCandidate['provider']): string {
  switch (provider) {
    case 'openalex':
      return 'OpenAlex';
    case 'unpaywall':
      return 'Unpaywall';
    case 'europe-pmc':
      return 'Europe PMC';
  }
}
