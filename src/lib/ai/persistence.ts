import 'server-only';

import { z } from 'zod';
import { requireUser } from '../auth/require-user';
import { createClient } from '../supabase/server';
import { successfulResearchAnswerSchema } from './schemas';
import type { SuccessfulResearchAnswer } from './generate-answer';

export type SaveResearchAnswerResult =
  { status: 'saved'; messageId: string } | { status: 'error' };

const saveResearchAnswerInputSchema = z.object({
  conversationId: z.uuid(),
  answer: successfulResearchAnswerSchema,
});

export async function saveResearchAnswer(rawInput: {
  conversationId: string;
  answer: SuccessfulResearchAnswer;
}): Promise<SaveResearchAnswerResult> {
  const input = saveResearchAnswerInputSchema.safeParse(rawInput);
  if (!input.success) return { status: 'error' };

  await requireUser();

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .rpc('save_research_answer', {
        p_conversation_id: input.data.conversationId,
        p_content: input.data.answer.content,
        p_model: input.data.answer.model,
        p_provider_metadata: {
          provider: input.data.answer.provider,
          promptVersion: input.data.answer.promptVersion,
          citedSourceIds: input.data.answer.citedSourceIds,
          evidenceNote: input.data.answer.evidenceNote,
          status: input.data.answer.status,
        },
        p_sources: input.data.answer.sources,
      })
      .abortSignal(AbortSignal.timeout(8_000));

    const messageId = z.uuid().safeParse(data);
    if (error || !messageId.success) return { status: 'error' };

    return { status: 'saved', messageId: messageId.data };
  } catch {
    return { status: 'error' };
  }
}
