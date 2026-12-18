import 'server-only';

import { createHash } from 'node:crypto';
import type { ProviderSearchResult } from './types';

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 100;

interface CacheEntry {
  expiresAt: number;
  providers: ProviderSearchResult[];
}

export class PublicMetadataCache {
  private readonly entries = new Map<string, CacheEntry>();

  get(key: string, now = Date.now()): ProviderSearchResult[] | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.entries.delete(key);
      return undefined;
    }

    this.entries.delete(key);
    this.entries.set(key, entry);
    return structuredClone(entry.providers);
  }

  set(key: string, providers: ProviderSearchResult[], now = Date.now()): void {
    const reusableProviders = providers.filter(
      (provider) =>
        provider.status === 'ok' ||
        provider.status === 'empty' ||
        provider.status === 'not-configured',
    );
    if (
      !reusableProviders.some(
        (provider) => provider.status === 'ok' || provider.status === 'empty',
      )
    ) {
      return;
    }

    this.entries.delete(key);
    this.entries.set(key, {
      expiresAt: now + CACHE_TTL_MS,
      providers: structuredClone(reusableProviders),
    });

    while (this.entries.size > CACHE_MAX_ENTRIES) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }

  clear(): void {
    this.entries.clear();
  }
}

export function hashPublicSearchKey(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export const publicMetadataCache = new PublicMetadataCache();
