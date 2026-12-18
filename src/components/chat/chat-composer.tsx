'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { sendDemoMessageAction } from '@/app/(app)/app/chat/actions';
import { initialChatActionState } from '@/lib/chat/types';

export function ChatComposer({ conversationId }: { conversationId?: string }) {
  const [state, formAction, pending] = useActionState(
    sendDemoMessageAction,
    initialChatActionState,
  );
  const [content, setContent] = useState('');

  return (
    <form action={formAction} className="space-y-4">
      {conversationId && (
        <input name="conversationId" type="hidden" value={conversationId} />
      )}

      <div>
        <label
          className="text-foreground mb-2 block text-sm font-semibold"
          htmlFor="chat-message"
        >
          Sua pergunta
        </label>
        <textarea
          aria-describedby="chat-message-help"
          className="border-line text-foreground focus:border-primary focus:ring-primary/10 min-h-32 w-full resize-y rounded-2xl border bg-white px-4 py-3 text-sm leading-6 outline-none focus:ring-3"
          id="chat-message"
          maxLength={1500}
          name="content"
          onChange={(event) => setContent(event.target.value)}
          placeholder="Escreva uma pergunta acadêmica para testar o chat…"
          required
          value={content}
        />
        <div className="text-muted mt-2 flex flex-wrap justify-between gap-2 text-xs leading-5">
          <p id="chat-message-help">
            Não inclua dados pessoais de tutores ou pacientes.
          </p>
          <p aria-live="polite">{content.length}/1.500</p>
        </div>
      </div>

      {state.message && (
        <p
          aria-live="polite"
          className="rounded-xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
          role="alert"
        >
          {state.message}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted max-w-xl text-xs leading-5">
          Esta etapa salva mensagens e exibe uma resposta fixa de demonstração;
          não consulta artigos nem usa IA.
        </p>
        <Button disabled={pending} type="submit">
          {pending ? 'Salvando…' : 'Enviar pergunta'}
        </Button>
      </div>
    </form>
  );
}
