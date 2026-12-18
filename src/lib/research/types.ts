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
  openAccessStatus?:
    'gold' | 'green' | 'hybrid' | 'bronze' | 'diamond' | 'closed' | 'unknown';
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
