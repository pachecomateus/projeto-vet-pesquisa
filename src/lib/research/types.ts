export type ProviderId = 'pubmed' | 'europe-pmc' | 'openalex' | 'scielo';

export type ImplementedProviderId = Exclude<ProviderId, 'scielo'>;

export interface ProviderSearchInput {
  query: string;
  yearFrom?: number;
  yearTo?: number;
  language?: string;
  limit: number;
  signal?: AbortSignal;
}

export interface ProviderRecordReference {
  provider: ProviderId;
  recordId: string;
}

export type OpenAccessAvailability =
  | 'open_access'
  | 'repository_copy'
  | 'publisher_page'
  | 'restricted_or_unknown'
  | 'not_checked';

export type OpenAccessColor =
  'gold' | 'green' | 'hybrid' | 'bronze' | 'diamond' | 'closed' | 'unknown';

export interface OpenAccessCandidate {
  provider: 'openalex' | 'unpaywall' | 'europe-pmc';
  url: string;
  hostType: 'publisher' | 'repository' | 'unknown';
  sourceName?: string;
  version?: string;
  license?: string;
  format?: 'pdf' | 'html' | 'other';
}

export interface OpenAccessEvidence {
  openAlex?: {
    isOpenAccess?: boolean;
    status?: OpenAccessColor;
    candidates: OpenAccessCandidate[];
    publisherPage?: {
      url: string;
      sourceName?: string;
    };
  };
  unpaywall?: {
    isOpenAccess?: boolean;
    status?: OpenAccessColor;
    candidates: OpenAccessCandidate[];
  };
  europePmc?: {
    isOpenAccess?: boolean;
    inEuropePmc?: boolean;
    hasPdf?: boolean;
    hasBook?: boolean;
    candidates: OpenAccessCandidate[];
    recordUrl?: string;
  };
}

export interface NormalizedResearchSource {
  localId?: string;
  provider: ProviderId;
  providerRecordId: string;
  providerRecords: ProviderRecordReference[];
  title: string;
  authors: string[];
  journal?: string;
  publicationDate?: string;
  publicationYear?: number;
  doi?: string;
  pmid?: string;
  pmcid?: string;
  abstract?: string;
  publicationType?: string[];
  language?: string;
  landingUrl: string;
  isPeerReviewed?: boolean | null;
  openAccessStatus?: OpenAccessColor;
  accessStatus?: OpenAccessAvailability;
  accessPageUrl?: string;
  accessCheckedAt?: string;
  accessCheckedProviders?: Array<'openalex' | 'unpaywall' | 'europe-pmc'>;
  openAccessEvidence?: OpenAccessEvidence;
  fullTextUrl?: string;
  fullTextSource?: string;
  fullTextVersion?: string;
  license?: string;
  retrievedAt: string;
  ranking?: {
    score: number;
    reasons: string[];
  };
}

export type ProviderStatus =
  'ok' | 'empty' | 'error' | 'timeout' | 'not-configured';

export interface ProviderSearchResult {
  provider: ImplementedProviderId;
  items: NormalizedResearchSource[];
  total?: number;
  durationMs: number;
  status: ProviderStatus;
  errorCode?: string;
}

export interface ResearchProvider {
  id: ImplementedProviderId;
  search(input: ProviderSearchInput): Promise<ProviderSearchResult>;
}

export interface BvsVetSearchLink {
  provider: 'bvs-vet';
  url: 'https://www.bvs-vet.org.br/';
  query: string;
  instructions: string;
}

export interface ResearchSearchResponse {
  status: 'ok' | 'partial' | 'empty' | 'error';
  query: string;
  sources: NormalizedResearchSource[];
  providers: ProviderSearchResult[];
  bvsVetSearch: BvsVetSearchLink;
}
