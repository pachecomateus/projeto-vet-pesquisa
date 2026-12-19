import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateCloudflareAI } from '../../src/lib/ai/cloudflare-provider';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Cloudflare Workers AI provider', () => {
  it('returns not-configured without calling the service when credentials are absent', async () => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', '');
    vi.stubEnv('CLOUDFLARE_API_TOKEN', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateCloudflareAI(input)).resolves.toEqual({
      ok: false,
      error: 'not-configured',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('calls the official chat completions endpoint using server credentials', async () => {
    stubCloudflareConfiguration();
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        expect(init?.cache).toBe('no-store');
        expect(new Headers(init?.headers).get('authorization')).toBe(
          'Bearer test-cloudflare-token',
        );
        return Response.json({
          choices: [{ message: { content: 'Síntese acadêmica [S1].' } }],
        });
      },
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateCloudflareAI(input);

    expect(result).toEqual({
      ok: true,
      model: '@cf/zai-org/glm-4.7-flash',
      text: 'Síntese acadêmica [S1].',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe(
      'https://api.cloudflare.com/client/v4/accounts/0123456789abcdef0123456789abcdef/ai/v1/chat/completions',
    );
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: '@cf/zai-org/glm-4.7-flash',
      max_tokens: 900,
      options: { rejectIfBusy: true },
      messages: input.messages,
    });
  });

  it('caps the requested generation length', async () => {
    stubCloudflareConfiguration();
    const fetchMock = vi.fn(
      async (request: RequestInfo | URL, init?: RequestInit) => {
        expect(String(request)).toContain('/ai/v1/chat/completions');
        expect(init?.method).toBe('POST');
        return Response.json({
          choices: [{ message: { content: 'Texto [S1]' } }],
        });
      },
    );
    vi.stubGlobal('fetch', fetchMock);

    await generateCloudflareAI({ ...input, maxTokens: 9999 });

    const init = fetchMock.mock.calls[0]?.[1];
    expect(JSON.parse(String(init?.body)).max_tokens).toBe(1200);
  });

  it('rejects invalid account configuration without a request', async () => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'not-an-account-id');
    vi.stubEnv('CLOUDFLARE_API_TOKEN', 'test-cloudflare-token');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateCloudflareAI(input)).resolves.toEqual({
      ok: false,
      error: 'invalid-configuration',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps Cloudflare daily quota exhaustion without returning provider details', async () => {
    stubCloudflareConfiguration();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(
          {
            errors: [{ code: 3036, message: 'account-specific secret detail' }],
          },
          { status: 429 },
        ),
      ),
    );

    await expect(generateCloudflareAI(input)).resolves.toEqual({
      ok: false,
      error: 'quota-exceeded',
    });
  });

  it('distinguishes temporary capacity and upstream timeout', async () => {
    stubCloudflareConfiguration();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ errors: [{ code: 3040 }] }, { status: 429 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 408 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateCloudflareAI(input)).resolves.toEqual({
      ok: false,
      error: 'provider-busy',
    });
    await expect(generateCloudflareAI(input)).resolves.toEqual({
      ok: false,
      error: 'timeout',
    });
  });

  it('rejects malformed and empty model responses', async () => {
    stubCloudflareConfiguration();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ result: { response: 'wrong format' } }),
      )
      .mockResolvedValueOnce(
        Response.json({ choices: [{ message: { content: '  ' } }] }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateCloudflareAI(input)).resolves.toEqual({
      ok: false,
      error: 'invalid-response',
    });
    await expect(generateCloudflareAI(input)).resolves.toEqual({
      ok: false,
      error: 'empty-response',
    });
  });
});

const input = {
  messages: [
    { role: 'system' as const, content: 'Responda com fontes.' },
    { role: 'user' as const, content: 'Pergunta [S1].' },
  ],
  maxTokens: 900,
};

function stubCloudflareConfiguration() {
  vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', '0123456789abcdef0123456789abcdef');
  vi.stubEnv('CLOUDFLARE_API_TOKEN', 'test-cloudflare-token');
  vi.stubEnv('CLOUDFLARE_AI_MODEL', '');
}
