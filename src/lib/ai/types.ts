export type AIErrorCode =
  | 'not-configured'
  | 'invalid-configuration'
  | 'timeout'
  | 'rate-limited'
  | 'quota-exceeded'
  | 'provider-busy'
  | 'request-too-large'
  | 'invalid-response'
  | 'empty-response'
  | 'provider-error'
  | 'missing-citations'
  | 'invalid-citations'
  | 'invalid-input';

export type AIChatMessage = {
  role: 'system' | 'user';
  content: string;
};

export type AIProviderResult =
  { ok: true; model: string; text: string } | { ok: false; error: AIErrorCode };

export interface AITextProvider {
  id: 'cloudflare-workers-ai';
  generate(input: {
    messages: AIChatMessage[];
    maxTokens: number;
    signal?: AbortSignal;
  }): Promise<AIProviderResult>;
}
