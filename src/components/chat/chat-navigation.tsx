'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DeleteConversationForm } from '@/components/chat/delete-conversation-form';
import { buttonStyles } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import type { ConversationSummary } from '@/lib/chat/types';

export function ChatNavigation({
  conversations,
}: {
  conversations: ConversationSummary[];
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Navegação acadêmica" className="space-y-6">
      <div className="space-y-2">
        <Link
          className={buttonStyles('primary', 'w-full justify-start rounded-xl')}
          href="/app/chat"
        >
          <span aria-hidden="true" className="text-lg leading-none">
            +
          </span>
          Nova conversa
        </Link>
        <Link
          aria-current={pathname === '/app/account' ? 'page' : undefined}
          className={cn(
            'block rounded-xl px-4 py-3 text-sm font-medium transition',
            pathname === '/app/account'
              ? 'bg-mist text-primary'
              : 'text-muted hover:text-primary hover:bg-white',
          )}
          href="/app/account"
        >
          Meu perfil
        </Link>
      </div>

      <section aria-labelledby="conversation-history-heading">
        <h2
          className="text-muted px-3 text-xs font-bold tracking-[0.14em] uppercase"
          id="conversation-history-heading"
        >
          Histórico recente
        </h2>

        {conversations.length === 0 ? (
          <p className="text-muted mt-3 px-3 text-sm leading-6">
            Suas conversas salvas aparecerão aqui.
          </p>
        ) : (
          <ul className="mt-3 space-y-1">
            {conversations.map((conversation) => {
              const href = `/app/chat/${conversation.id}`;
              const active = pathname === href;

              return (
                <li
                  className="rounded-xl border border-transparent p-1"
                  key={conversation.id}
                >
                  <div className="flex items-start gap-1">
                    <Link
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'min-w-0 flex-1 rounded-lg px-3 py-2.5 text-sm leading-5 break-words transition',
                        active
                          ? 'bg-mist text-primary font-semibold'
                          : 'text-muted hover:text-primary hover:bg-white',
                      )}
                      href={href}
                      title={conversation.title}
                    >
                      {conversation.title}
                    </Link>
                    <DeleteConversationForm
                      conversationId={conversation.id}
                      conversationTitle={conversation.title}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </nav>
  );
}
