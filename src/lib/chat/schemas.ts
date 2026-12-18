import { z } from 'zod';

export const conversationIdSchema = z.uuid();

const optionalConversationIdSchema = z.preprocess(
  (value) => (value === null || value === '' ? null : value),
  conversationIdSchema.nullable(),
);

export const sendDemoMessageSchema = z.object({
  conversationId: optionalConversationIdSchema,
  content: z.string().trim().min(1).max(1500),
});

export function createConversationTitle(question: string): string {
  const normalized = question.trim().replace(/\s+/g, ' ');

  if (!normalized) {
    return 'Nova pesquisa';
  }

  const characters = Array.from(normalized);

  if (characters.length <= 80) {
    return normalized;
  }

  return `${characters.slice(0, 79).join('').trimEnd()}…`;
}
