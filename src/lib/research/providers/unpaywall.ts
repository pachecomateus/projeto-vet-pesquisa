import 'server-only';

import { z } from 'zod';
import { normalizeDoi, safeHttpsUrl } from '../normalize';
import type { OpenAccessCandidate, OpenAccessColor } from '../types';
import { getUnpaywallEmail } from './env';
import { fetchProviderJson, ProviderRequestError } from './http';

const UNPAYWALL_BASE_URL = 'https://api.unpaywall.org/v2/';

const locationSchema = z
  .object({
    host_type: z.string().nullish(),
    url: z.string().nullish(),
    url_for_landing_page: z.string().nullish(),
    url_for_pdf: z.string().nullish(),
    version: z.string().nullish(),
    license: z.string().nullish(),
    repository_institution: z.string().nullish(),
  })
  .passthrough();

const unpaywallResponseSchema = z
  .object({
    doi: z.string(),
    is_oa: z.boolean(),
    oa_status: z.string().nullish(),
    best_oa_location: locationSchema.nullish(),
    oa_locations: z.array(locationSchema).nullish(),
  })
  .passthrough();

export interface UnpaywallLookup {
  status: 'found' | 'not-found' | 'not-configured' | 'error' | 'timeout';
  isOpenAccess?: boolean;
  openAccessStatus?: OpenAccessColor;
  candidates?: OpenAccessCandidate[];
}

export async function lookupUnpaywall(
  rawDoi: string,
  signal?: AbortSignal,
): Promise<UnpaywallLookup> {
  const email = getUnpaywallEmail();
  const doi = normalizeDoi(rawDoi);
  if (!email) return { status: 'not-configured' };
  if (!doi) return { status: 'not-found' };

  const url = new URL(UNPAYWALL_BASE_URL);
  const encodedDoiPath = doi.split('/').map(encodeURIComponent).join('/');
  url.pathname = `${url.pathname.replace(/\/$/u, '')}/${encodedDoiPath}`;
  url.searchParams.set('email', email);

  try {
    const response = await fetchProviderJson(url, unpaywallResponseSchema, {
      signal,
    });
    if (normalizeDoi(response.doi)?.toLowerCase() !== doi.toLowerCase()) {
      return { status: 'error' };
    }
    const color = normalizeColor(response.oa_status);
    const allLocations = [
      response.best_oa_location,
      ...(response.oa_locations ?? []),
    ].filter((location): location is NonNullable<typeof location> =>
      Boolean(location),
    );
    const candidates = response.is_oa
      ? uniqueCandidates(
          allLocations
            .map((location) => normalizeLocation(location))
            .filter((candidate): candidate is OpenAccessCandidate =>
              Boolean(candidate),
            ),
        ).slice(0, 100)
      : [];

    return {
      status: 'found',
      isOpenAccess: response.is_oa,
      openAccessStatus: color,
      candidates,
    };
  } catch (error) {
    if (error instanceof ProviderRequestError && error.httpStatus === 404) {
      return { status: 'not-found' };
    }
    return {
      status:
        error instanceof ProviderRequestError && error.code === 'timeout'
          ? 'timeout'
          : 'error',
    };
  }
}

function normalizeLocation(
  location: z.infer<typeof locationSchema>,
): OpenAccessCandidate | null {
  const pdfUrl = safeHttpsUrl(location.url_for_pdf);
  const landingPageUrl = safeHttpsUrl(location.url_for_landing_page);
  const fallbackUrl = safeHttpsUrl(location.url);
  const url = pdfUrl ?? landingPageUrl ?? fallbackUrl;
  if (!url) return null;

  const hostType = location.host_type?.toLowerCase();
  return {
    provider: 'unpaywall',
    url,
    hostType:
      hostType === 'repository' || hostType === 'publisher'
        ? hostType
        : 'unknown',
    sourceName: location.repository_institution?.trim() || undefined,
    version: location.version?.trim() || undefined,
    license: location.license?.trim() || undefined,
    format: pdfUrl ? 'pdf' : landingPageUrl ? 'html' : 'other',
  };
}

function normalizeColor(
  value: string | null | undefined,
): OpenAccessColor | undefined {
  if (!value) return undefined;
  const allowed: OpenAccessColor[] = [
    'gold',
    'green',
    'hybrid',
    'bronze',
    'diamond',
    'closed',
  ];
  return allowed.includes(value as OpenAccessColor)
    ? (value as OpenAccessColor)
    : 'unknown';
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
