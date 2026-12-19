import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateAnswer } from '../../src/lib/ai/generate-answer';
import type { AITextProvider } from '../../src/lib/ai/types';
import type { NormalizedResearchSource } from '../../src/lib/research/types';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('generateAnswer', () => {
  it('does not call the model when no verified sources are available', async () => {
    const provider = mockProvider('Texto [S1]');

    const result = await generateAnswer(
      { query: 'Pergunta acadêmica', sources: [] },
      { provider },
    );

    expect(result).toMatchObject({
      status: 'no-sources',
      model: null,
      citedSourceIds: [],
    });
    expect(provider.generate).not.toHaveBeenCalled();
  });

  it('does not synthesize from bibliographic metadata when abstracts are absent', async () => {
    const provider = mockProvider('Texto [S1]');

    const result = await generateAnswer(
      {
        query: 'Pergunta acadêmica',
        sources: [source({ localId: 'S1', abstract: undefined })],
      },
      { provider },
    );

    expect(result).toMatchObject({
      status: 'no-abstracts',
      sources: [{ localId: 'S1' }],
    });
    expect(provider.generate).not.toHaveBeenCalled();
  });

  it('limits abstracts and sources, validates citations, and removes generated links', async () => {
    vi.stubEnv('MAX_SOURCES_FOR_AI', '6');
    vi.stubEnv('MAX_ABSTRACT_CHARS', '2500');
    const provider = mockProvider(
      'A conclusão está apoiada no resumo [S1]. Veja [site](https://fake.example).',
    );
    const sources = Array.from({ length: 8 }, (_, index) =>
      source({
        localId: `S${index + 1}`,
        abstract: `resumo-${index + 1}-` + 'a'.repeat(3000),
      }),
    );

    const result = await generateAnswer(
      { query: '  Pergunta veterinária  ', sources },
      { provider },
    );

    expect(result).toMatchObject({
      status: 'generated',
      citedSourceIds: ['S1'],
      sources: expect.arrayContaining([
        expect.objectContaining({ localId: 'S1' }),
        expect.objectContaining({ localId: 'S6' }),
      ]),
    });
    expect(result.status === 'generated' && result.content).toContain('[S1]');
    expect(result.status === 'generated' && result.content).not.toContain(
      'https://',
    );
    expect(result.status === 'generated' && result.content).toContain(
      'não na leitura integral dos artigos',
    );

    const request = vi.mocked(provider.generate).mock.calls[0]?.[0];
    expect(request?.messages[1]?.content).toContain('Pergunta veterinária');
    expect(request?.messages[1]?.content).toContain(
      'resumo-1-' + 'a'.repeat(2490),
    );
    expect(request?.messages[1]?.content).not.toContain('resumo-7-');
    expect(request?.maxTokens).toBe(900);
  });

  it('rejects citations that do not correspond to any supplied source', async () => {
    const provider = mockProvider(
      'Conclusão válida [S1]. Conclusão sem fonte recuperada [S9].',
    );

    const result = await generateAnswer(
      { query: 'Pergunta veterinária', sources: [source({ localId: 'S1' })] },
      { provider },
    );

    expect(result).toEqual({ status: 'error', error: 'invalid-citations' });
  });

  it('rejects a response that contains no citation markers', async () => {
    const provider = mockProvider('Uma síntese sem referências verificáveis.');

    const result = await generateAnswer(
      { query: 'Pergunta veterinária', sources: [source({ localId: 'S1' })] },
      { provider },
    );

    expect(result).toEqual({ status: 'error', error: 'missing-citations' });
  });

  it('returns provider quota and timeout errors without generating fallback claims', async () => {
    const provider: AITextProvider = {
      id: 'cloudflare-workers-ai',
      generate: vi
        .fn()
        .mockResolvedValueOnce({ ok: false, error: 'quota-exceeded' })
        .mockResolvedValueOnce({ ok: false, error: 'timeout' }),
    };
    const input = {
      query: 'Pergunta veterinária',
      sources: [source({ localId: 'S1' })],
    };

    await expect(generateAnswer(input, { provider })).resolves.toEqual({
      status: 'error',
      error: 'quota-exceeded',
    });
    await expect(generateAnswer(input, { provider })).resolves.toEqual({
      status: 'error',
      error: 'timeout',
    });
  });

  it('rejects oversized input before calling the provider', async () => {
    const provider = mockProvider('Texto [S1]');

    const result = await generateAnswer(
      { query: 'q'.repeat(1501), sources: [source({ localId: 'S1' })] },
      { provider },
    );

    expect(result).toEqual({ status: 'error', error: 'invalid-input' });
    expect(provider.generate).not.toHaveBeenCalled();
  });
});

function mockProvider(text: string): AITextProvider {
  return {
    id: 'cloudflare-workers-ai',
    generate: vi.fn(async () => ({
      ok: true as const,
      model: '@cf/zai-org/glm-4.7-flash',
      text,
    })),
  };
}

function source(
  overrides: Partial<NormalizedResearchSource> = {},
): NormalizedResearchSource {
  return {
    localId: 'S1',
    provider: 'openalex',
    providerRecordId: 'W123456789',
    providerRecords: [{ provider: 'openalex', recordId: 'W123456789' }],
    title: 'Estudo veterinário sobre saúde animal',
    authors: ['Pesquisador Exemplo'],
    journal: 'Revista Veterinária',
    publicationYear: 2024,
    abstract: 'Resumo do estudo com resultados observados.',
    landingUrl: 'https://openalex.org/works/W123456789',
    retrievedAt: '2026-12-18T12:00:00.000Z',
    ...overrides,
  };
}
