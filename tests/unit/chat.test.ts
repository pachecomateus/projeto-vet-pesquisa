import { describe, expect, it } from 'vitest';
import {
  conversationIdSchema,
  createConversationTitle,
  sendDemoMessageSchema,
} from '../../src/lib/chat/schemas';

describe('sendDemoMessageSchema', () => {
  it('accepts a new conversation with a non-empty question', () => {
    expect(
      sendDemoMessageSchema.safeParse({
        conversationId: null,
        content: '  Como funciona a imunidade inata?  ',
      }).success,
    ).toBe(true);
  });

  it('accepts a message for a UUID conversation', () => {
    expect(
      sendDemoMessageSchema.safeParse({
        conversationId: 'c91a0db9-1732-4c0e-b5ea-5267fb4176d4',
        content: 'Pergunta de teste',
      }).success,
    ).toBe(true);
  });

  it('rejects an empty or oversized message', () => {
    expect(
      sendDemoMessageSchema.safeParse({
        conversationId: null,
        content: '  ',
      }).success,
    ).toBe(false);
    expect(
      sendDemoMessageSchema.safeParse({
        conversationId: null,
        content: 'a'.repeat(1501),
      }).success,
    ).toBe(false);
  });

  it('rejects malformed conversation identifiers', () => {
    expect(
      sendDemoMessageSchema.safeParse({
        conversationId: 'not-a-uuid',
        content: 'Pergunta de teste',
      }).success,
    ).toBe(false);
    expect(conversationIdSchema.safeParse('not-a-uuid').success).toBe(false);
  });
});

describe('createConversationTitle', () => {
  it('collapses whitespace in the first question', () => {
    expect(createConversationTitle('  Pergunta   de\n teste  ')).toBe(
      'Pergunta de teste',
    );
  });

  it('limits titles to 80 characters without splitting emoji', () => {
    const title = createConversationTitle(`${'a'.repeat(78)}🦊xyz`);

    expect(Array.from(title)).toHaveLength(80);
    expect(title.endsWith('…')).toBe(true);
    expect(title.includes('\uFFFD')).toBe(false);
  });
});
