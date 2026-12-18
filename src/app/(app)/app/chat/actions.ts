'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { ChatActionState } from '@/lib/chat/types';
import { DEMO_ASSISTANT_CONTENT } from '@/lib/chat/demo-content';
import {
  conversationIdSchema,
  createConversationTitle,
  sendDemoMessageSchema,
} from '@/lib/chat/schemas';
import { requireUser } from '@/lib/auth/require-user';
import { createClient } from '@/lib/supabase/server';

const DATABASE_REQUEST_TIMEOUT_MS = 8_000;

export async function sendDemoMessageAction(
  _previousState: ChatActionState,
  formData: FormData,
): Promise<ChatActionState> {
  const input = sendDemoMessageSchema.safeParse({
    conversationId: formData.get('conversationId'),
    content: formData.get('content'),
  });

  if (!input.success) {
    return {
      status: 'error',
      message: 'Escreva uma mensagem de até 1.500 caracteres.',
    };
  }

  await requireUser();

  let conversationId: string;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .rpc('create_demo_exchange', {
        p_conversation_id: input.data.conversationId,
        p_question: input.data.content,
        p_title: createConversationTitle(input.data.content),
        p_assistant_content: DEMO_ASSISTANT_CONTENT,
      })
      .abortSignal(AbortSignal.timeout(DATABASE_REQUEST_TIMEOUT_MS));

    const result = conversationIdSchema.safeParse(data);

    if (error || !result.success) {
      return {
        status: 'error',
        message: 'Não foi possível salvar a mensagem. Tente novamente.',
      };
    }

    conversationId = result.data;
  } catch {
    return {
      status: 'error',
      message: 'Não foi possível salvar a mensagem. Tente novamente.',
    };
  }

  revalidatePath('/app', 'layout');
  redirect(`/app/chat/${conversationId}`);
}

export async function deleteConversationAction(
  _previousState: ChatActionState,
  formData: FormData,
): Promise<ChatActionState> {
  const input = conversationIdSchema.safeParse(formData.get('conversationId'));

  if (!input.success) {
    return {
      status: 'error',
      message: 'Não foi possível excluir esta conversa.',
    };
  }

  await requireUser();

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('conversations')
      .delete()
      .eq('id', input.data)
      .select('id')
      .abortSignal(AbortSignal.timeout(DATABASE_REQUEST_TIMEOUT_MS))
      .maybeSingle();

    if (error || !data) {
      return {
        status: 'error',
        message: 'Conversa não encontrada ou não foi possível excluí-la.',
      };
    }
  } catch {
    return {
      status: 'error',
      message: 'Não foi possível excluir a conversa agora.',
    };
  }

  revalidatePath('/app', 'layout');
  redirect('/app/chat');
}
