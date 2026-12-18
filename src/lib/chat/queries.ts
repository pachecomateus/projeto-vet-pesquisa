import 'server-only';

import { requireUser } from '@/lib/auth/require-user';
import { createClient } from '@/lib/supabase/server';
import type { ChatMessage, ConversationSummary } from './types';
import { z } from 'zod';

const conversationRowsSchema = z.array(
  z.object({
    id: z.uuid(),
    title: z.string().min(1).max(80),
  }),
);

const conversationRowSchema = z.object({
  id: z.uuid(),
  title: z.string().min(1).max(80),
});

const messageRowsSchema = z.array(
  z.object({
    id: z.uuid(),
    role: z.enum(['user', 'assistant']),
    content: z.string().min(1).max(10000),
    status: z.enum(['pending', 'complete', 'failed']),
    created_at: z.string().min(1),
  }),
);

const CONVERSATION_LIST_LIMIT = 30;
const CONVERSATION_MESSAGE_LIMIT = 250;
const DATABASE_REQUEST_TIMEOUT_MS = 8_000;

export async function getRecentConversations(): Promise<{
  conversations: ConversationSummary[];
  error: boolean;
}> {
  await requireUser();

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('conversations')
      .select('id, title')
      .order('updated_at', { ascending: false })
      .limit(CONVERSATION_LIST_LIMIT)
      .abortSignal(AbortSignal.timeout(DATABASE_REQUEST_TIMEOUT_MS));

    const result = conversationRowsSchema.safeParse(data);

    if (error || !result.success) {
      return { conversations: [], error: true };
    }

    return { conversations: result.data, error: false };
  } catch {
    return { conversations: [], error: true };
  }
}

export type ConversationResult =
  | {
      status: 'ok';
      conversation: ConversationSummary;
      messages: ChatMessage[];
      hasOlderMessages: boolean;
    }
  | { status: 'not-found' }
  | { status: 'error' };

export async function getConversation(
  conversationId: string,
): Promise<ConversationResult> {
  await requireUser();

  try {
    const supabase = await createClient();
    const { data: conversationData, error: conversationError } = await supabase
      .from('conversations')
      .select('id, title')
      .eq('id', conversationId)
      .abortSignal(AbortSignal.timeout(DATABASE_REQUEST_TIMEOUT_MS))
      .maybeSingle();

    if (conversationError) {
      return { status: 'error' };
    }

    if (!conversationData) {
      return { status: 'not-found' };
    }

    const conversation = conversationRowSchema.safeParse(conversationData);

    if (!conversation.success) {
      return { status: 'error' };
    }

    const { data: messageData, error: messageError } = await supabase
      .from('messages')
      .select('id, role, content, status, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(CONVERSATION_MESSAGE_LIMIT + 1)
      .abortSignal(AbortSignal.timeout(DATABASE_REQUEST_TIMEOUT_MS));

    const parsedMessages = messageRowsSchema.safeParse(messageData);

    if (messageError || !parsedMessages.success) {
      return { status: 'error' };
    }

    const hasOlderMessages =
      parsedMessages.data.length > CONVERSATION_MESSAGE_LIMIT;
    const messages = parsedMessages.data
      .slice(-CONVERSATION_MESSAGE_LIMIT)
      .map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        status: message.status,
        createdAt: message.created_at,
      }));

    return {
      status: 'ok',
      conversation: conversation.data,
      messages,
      hasOlderMessages,
    };
  } catch {
    return { status: 'error' };
  }
}
