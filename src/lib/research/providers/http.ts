import 'server-only';

const DEFAULT_TIMEOUT_MS = 8_000;
const MAX_RESPONSE_BYTES = 5_000_000;
const MAX_RETRIES = 1;
const NCBI_REQUEST_INTERVAL_MS = 340;

let ncbiRequestQueue = Promise.resolve();
let ncbiNextRequestAt = 0;

export type ProviderRequestErrorCode =
  | 'timeout'
  | 'aborted'
  | 'network-error'
  | 'http-error'
  | 'invalid-response'
  | 'response-too-large';

export class ProviderRequestError extends Error {
  constructor(
    readonly code: ProviderRequestErrorCode,
    readonly retryable = false,
    readonly httpStatus?: number,
  ) {
    super(code);
    this.name = 'ProviderRequestError';
  }
}

export async function fetchProviderText(
  url: URL,
  options: {
    signal?: AbortSignal;
    headers?: HeadersInit;
    timeoutMs?: number;
    beforeAttempt?: (signal: AbortSignal) => Promise<void>;
  } = {},
): Promise<string> {
  if (url.protocol !== 'https:') {
    throw new ProviderRequestError('invalid-response');
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = options.signal
      ? AbortSignal.any([options.signal, timeoutSignal])
      : timeoutSignal;

    try {
      await options.beforeAttempt?.(signal);
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json, application/xml, text/xml;q=0.9',
          ...options.headers,
        },
        cache: 'no-store',
        signal,
      });

      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        if (retryable && attempt < MAX_RETRIES) {
          await delay(
            retryDelayMs(response.headers.get('retry-after'), attempt),
            options.signal,
          );
          continue;
        }
        throw new ProviderRequestError(
          'http-error',
          retryable,
          response.status,
        );
      }

      const contentLength = Number(response.headers.get('content-length'));
      if (
        Number.isFinite(contentLength) &&
        contentLength > MAX_RESPONSE_BYTES
      ) {
        throw new ProviderRequestError('response-too-large');
      }

      const body = await response.text();
      if (new TextEncoder().encode(body).byteLength > MAX_RESPONSE_BYTES) {
        throw new ProviderRequestError('response-too-large');
      }
      return body;
    } catch (error) {
      if (error instanceof ProviderRequestError) throw error;
      if (options.signal?.aborted) throw new ProviderRequestError('aborted');
      if (timeoutSignal.aborted) throw new ProviderRequestError('timeout');

      if (attempt < MAX_RETRIES) {
        await delay(250 * (attempt + 1), options.signal);
        continue;
      }
      throw new ProviderRequestError('network-error', true);
    }
  }

  throw new ProviderRequestError('network-error', true);
}

export async function fetchProviderJson<T>(
  url: URL,
  schema: { parse(value: unknown): T },
  options: {
    signal?: AbortSignal;
    headers?: HeadersInit;
    timeoutMs?: number;
    beforeAttempt?: (signal: AbortSignal) => Promise<void>;
  } = {},
): Promise<T> {
  const body = await fetchProviderText(url, options);

  let data: unknown;
  try {
    data = JSON.parse(body) as unknown;
  } catch {
    throw new ProviderRequestError('invalid-response');
  }

  try {
    return schema.parse(data);
  } catch {
    throw new ProviderRequestError('invalid-response');
  }
}

export async function reserveNcbiRequestSlot(
  signal?: AbortSignal,
): Promise<void> {
  let releaseQueue: (() => void) | undefined;
  const previousRequest = ncbiRequestQueue;
  ncbiRequestQueue = new Promise<void>((resolve) => {
    releaseQueue = resolve;
  });

  await previousRequest;
  try {
    const delayMs = Math.max(0, ncbiNextRequestAt - Date.now());
    if (delayMs > 0) await delay(delayMs, signal);
    if (signal?.aborted) throw new ProviderRequestError('aborted');
    ncbiNextRequestAt = Date.now() + NCBI_REQUEST_INTERVAL_MS;
  } finally {
    releaseQueue?.();
  }
}

function retryDelayMs(retryAfter: string | null, attempt: number): number {
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, 1000);
    }

    const dateDelay = Date.parse(retryAfter) - Date.now();
    if (Number.isFinite(dateDelay) && dateDelay > 0) {
      return Math.min(dateDelay, 1000);
    }
  }

  return Math.min(250 * (attempt + 1), 1000);
}

function delay(milliseconds: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(abortError(signal));

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      reject(signal ? abortError(signal) : new ProviderRequestError('aborted'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function abortError(signal: AbortSignal): ProviderRequestError {
  return new ProviderRequestError(
    signal.reason instanceof Error && signal.reason.name === 'TimeoutError'
      ? 'timeout'
      : 'aborted',
  );
}
