import 'server-only';

import { getCloudflareAIConfiguration } from './env';
import {
  cloudflareChatCompletionSchema,
  cloudflareErrorSchema,
} from './schemas';
import type { AIErrorCode, AIProviderResult, AITextProvider } from './types';

const REQUEST_TIMEOUT_MS = 35_000;
const MAX_OUTPUT_TOKENS = 1200;

export const cloudflareAIProvider: AITextProvider = {
  id: 'cloudflare-workers-ai',
  generate: generateCloudflareAI,
};

export async function generateCloudflareAI(input: {
  messages: Parameters<AITextProvider['generate']>[0]['messages'];
  maxTokens: number;
  signal?: AbortSignal;
}): Promise<AIProviderResult> {
  const configResult = getCloudflareAIConfiguration();
  if (configResult.status === 'not-configured') {
    return { ok: false, error: 'not-configured' };
  }
  if (configResult.status === 'invalid') {
    return { ok: false, error: 'invalid-configuration' };
  }

  const { configuration } = configResult;
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = input.signal
    ? AbortSignal.any([input.signal, timeoutSignal])
    : timeoutSignal;
  const endpoint =
    `https://api.cloudflare.com/client/v4/accounts/` +
    `${configuration.accountId}/ai/v1/chat/completions`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${configuration.apiToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: configuration.model,
        messages: input.messages,
        max_tokens: Math.max(1, Math.min(input.maxTokens, MAX_OUTPUT_TOKENS)),
        temperature: 0.2,
        stream: false,
        options: { rejectIfBusy: true },
      }),
      cache: 'no-store',
      signal,
    });
  } catch {
    return {
      ok: false,
      error: signal.aborted ? 'timeout' : 'provider-error',
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: await mapProviderError(response),
    };
  }

  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch {
    return { ok: false, error: 'invalid-response' };
  }

  const parsed = cloudflareChatCompletionSchema.safeParse(responseBody);
  if (!parsed.success) return { ok: false, error: 'invalid-response' };

  const text = parsed.data.choices[0]?.message.content?.trim();
  if (!text) return { ok: false, error: 'empty-response' };

  return {
    ok: true,
    model: configuration.model,
    text,
  };
}

async function mapProviderError(response: Response): Promise<AIErrorCode> {
  if (response.status === 408 || response.status === 504) return 'timeout';
  if (response.status === 413) return 'request-too-large';

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  const parsed = cloudflareErrorSchema.safeParse(body);
  const code = String(parsed.data?.errors?.[0]?.code ?? '');

  if (code === '3036') return 'quota-exceeded';
  if (code === '3040') return 'provider-busy';
  if (response.status === 429) return 'rate-limited';
  return 'provider-error';
}
