import { z } from 'zod';

const appOriginSchema = z.url().refine((value) => {
  const url = new URL(value);
  const isLocalHttp =
    url.protocol === 'http:' &&
    (url.hostname === 'localhost' || url.hostname === '127.0.0.1');

  return (
    (url.protocol === 'https:' || isLocalHttp) &&
    url.pathname === '/' &&
    !url.search &&
    !url.hash
  );
}, 'NEXT_PUBLIC_APP_URL must be an HTTPS origin (HTTP is allowed on localhost).');

export function getAppOrigin(): string {
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL;

  if (!configuredOrigin) {
    return 'http://localhost:3000';
  }

  return appOriginSchema.parse(configuredOrigin).replace(/\/$/, '');
}

export function getSafeRedirectPath(
  candidate: string | null | undefined,
  fallback = '/app',
): string {
  if (
    !candidate ||
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.includes('\\')
  ) {
    return fallback;
  }

  try {
    const resolved = new URL(candidate, 'https://vetpesquisa.invalid');

    if (resolved.origin !== 'https://vetpesquisa.invalid') {
      return fallback;
    }

    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
}
