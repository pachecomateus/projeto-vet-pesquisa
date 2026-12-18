import type { Metadata } from 'next';
import { ChatComposer } from '@/components/chat/chat-composer';
import { ChatTranscript } from '@/components/chat/chat-transcript';

export const metadata: Metadata = {
  title: 'Nova conversa | VetPesquisa',
};

export default function NewChatPage() {
  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div className="border-line rounded-[2rem] border bg-white p-6 shadow-sm sm:p-9">
        <p className="text-primary text-xs font-bold tracking-[0.18em] uppercase">
          Chat acadêmico
        </p>
        <h1 className="mt-3 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
          Nova conversa
        </h1>
        <p className="text-muted mt-3 max-w-2xl text-sm leading-6">
          Faça uma pergunta para testar o histórico e a interface do chat. Nesta
          fase, as mensagens são salvas, mas ainda não há pesquisa científica
          nem resposta gerada por IA.
        </p>
      </div>

      <ChatTranscript messages={[]} />

      <div className="border-line rounded-2xl border bg-white p-5 sm:p-7">
        <ChatComposer />
      </div>

      <p className="border-primary/10 bg-mist/70 text-primary-strong rounded-2xl border p-5 text-sm leading-6">
        O VetPesquisa tem finalidade acadêmica e não substitui a avaliação de um
        médico-veterinário.
      </p>
    </section>
  );
}
