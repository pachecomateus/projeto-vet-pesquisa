'use client';

import { useEffect, useRef } from 'react';
import type { ChatMessage } from '@/lib/chat/types';

export function ChatTranscript({
  messages,
  hasOlderMessages = false,
}: {
  messages: ChatMessage[];
  hasOlderMessages?: boolean;
}) {
  const scrollContainer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scrollContainer.current;

    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages.length]);

  return (
    <div
      aria-label="Mensagens da conversa"
      className="border-line max-h-[min(58vh,44rem)] min-h-44 overflow-y-auto rounded-2xl border bg-white p-4 sm:p-6"
      ref={scrollContainer}
      role="log"
      aria-live="polite"
      aria-relevant="additions text"
    >
      {hasOlderMessages && (
        <p className="text-muted mb-5 text-center text-xs">
          Exibindo as 250 mensagens mais recentes desta conversa.
        </p>
      )}

      {messages.length === 0 ? (
        <div className="flex min-h-36 items-center justify-center text-center">
          <p className="text-muted max-w-md text-sm leading-6">
            Sua conversa começará quando você enviar a primeira pergunta.
          </p>
        </div>
      ) : (
        <ol className="space-y-5">
          {messages.map((message) => {
            const isUser = message.role === 'user';
            const timestamp = new Date(message.createdAt);
            const timeLabel = Number.isNaN(timestamp.getTime())
              ? null
              : new Intl.DateTimeFormat('pt-BR', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                  timeZone: 'America/Sao_Paulo',
                }).format(timestamp);

            return (
              <li
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                key={message.id}
              >
                <article
                  className={`max-w-[min(90%,48rem)] rounded-2xl px-4 py-3 sm:px-5 sm:py-4 ${
                    isUser
                      ? 'bg-primary text-white'
                      : 'border-line bg-background text-foreground border'
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <p className="text-xs font-bold">
                      {isUser ? 'Você' : 'Assistente · demonstração'}
                    </p>
                    {timeLabel && (
                      <time
                        className={`text-[11px] ${isUser ? 'text-white/75' : 'text-muted'}`}
                        dateTime={message.createdAt}
                      >
                        {timeLabel}
                      </time>
                    )}
                  </div>
                  <p className="text-sm leading-6 break-words whitespace-pre-wrap">
                    {message.content}
                  </p>
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
