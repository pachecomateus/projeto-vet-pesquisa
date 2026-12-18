'use client';

import type { FormEvent } from 'react';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { deleteConversationAction } from '@/app/(app)/app/chat/actions';
import { initialChatActionState } from '@/lib/chat/types';

export function DeleteConversationForm({
  conversationId,
  conversationTitle,
}: {
  conversationId: string;
  conversationTitle: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteConversationAction,
    initialChatActionState,
  );

  function confirmDelete(event: FormEvent<HTMLFormElement>) {
    if (
      !window.confirm(
        `Excluir “${conversationTitle}” e todas as mensagens desta conversa?`,
      )
    ) {
      event.preventDefault();
    }
  }

  return (
    <div>
      <form action={formAction} onSubmit={confirmDelete}>
        <input name="conversationId" type="hidden" value={conversationId} />
        <Button
          aria-label={`Excluir conversa: ${conversationTitle}`}
          className="min-h-9 px-3 py-2 text-xs"
          disabled={pending}
          type="submit"
          variant="quiet"
        >
          {pending ? 'Excluindo…' : 'Excluir'}
        </Button>
      </form>
      {state.message && (
        <p
          className="mt-1 max-w-48 text-xs leading-5 text-red-800"
          role="alert"
        >
          {state.message}
        </p>
      )}
    </div>
  );
}
