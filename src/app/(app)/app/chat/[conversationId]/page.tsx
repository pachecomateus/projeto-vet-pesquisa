import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChatComposer } from '@/components/chat/chat-composer';
import { ChatTranscript } from '@/components/chat/chat-transcript';
import { DeleteConversationForm } from '@/components/chat/delete-conversation-form';
import { buttonStyles } from '@/components/ui/button';
import { conversationIdSchema } from '@/lib/chat/schemas';
import { getConversation } from '@/lib/chat/queries';

export const metadata: Metadata = {
  title: 'Conversa | VetPesquisa',
};

export default async function ConversationPage({
  params,
}: PageProps<'/app/chat/[conversationId]'>) {
  const { conversationId } = await params;
  const parsedId = conversationIdSchema.safeParse(conversationId);

  if (!parsedId.success) {
    notFound();
  }

  const result = await getConversation(parsedId.data);

  if (result.status === 'not-found') {
    notFound();
  }

  if (result.status === 'error') {
    return (
      <div className="border-line mx-auto max-w-3xl rounded-3xl border bg-white p-6 sm:p-9">
        <h1 className="font-serif text-2xl">
          Não foi possível abrir a conversa
        </h1>
        <p className="text-muted mt-3 text-sm leading-6">
          Tente carregar novamente. As outras conversas do seu histórico
          continuam disponíveis.
        </p>
        <Link
          className={buttonStyles('secondary', 'mt-6')}
          href={`/app/chat/${parsedId.data}`}
        >
          Tentar novamente
        </Link>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <header className="border-line flex flex-wrap items-start justify-between gap-4 rounded-[2rem] border bg-white p-6 shadow-sm sm:p-8">
        <div className="min-w-0">
          <p className="text-primary text-xs font-bold tracking-[0.18em] uppercase">
            Histórico da conversa
          </p>
          <h1 className="mt-3 font-serif text-2xl leading-tight tracking-tight break-words sm:text-3xl">
            {result.conversation.title}
          </h1>
        </div>
        <DeleteConversationForm
          conversationId={result.conversation.id}
          conversationTitle={result.conversation.title}
        />
      </header>

      <ChatTranscript
        hasOlderMessages={result.hasOlderMessages}
        messages={result.messages}
      />

      <div className="border-line rounded-2xl border bg-white p-5 sm:p-7">
        <ChatComposer conversationId={result.conversation.id} />
      </div>

      <p className="border-primary/10 bg-mist/70 text-primary-strong rounded-2xl border p-5 text-sm leading-6">
        As respostas desta etapa são demonstrativas. O assistente não consulta
        artigos nem fornece orientação de diagnóstico ou tratamento.
      </p>
    </section>
  );
}
