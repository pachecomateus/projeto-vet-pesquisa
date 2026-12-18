import { Suspense, type ReactNode } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ChatNavigation } from '@/components/chat/chat-navigation';
import { signOutAction } from '@/app/(auth)/actions';
import { requireUser } from '@/lib/auth/require-user';
import { getRecentConversations } from '@/lib/chat/queries';

export default function ProtectedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<ProtectedAppFallback />}>
      <ProtectedAppContent>{children}</ProtectedAppContent>
    </Suspense>
  );
}

function ProtectedAppFallback() {
  return (
    <div
      aria-busy="true"
      className="bg-background text-foreground min-h-screen"
      role="status"
    >
      <main className="mx-auto flex min-h-screen w-full max-w-7xl items-start px-5 py-12 sm:px-8 lg:px-12">
        <p className="text-muted text-sm">Carregando seu espaço acadêmico…</p>
      </main>
    </div>
  );
}

async function ProtectedAppContent({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const { conversations, error: historyError } = await getRecentConversations();

  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="border-line border-b bg-white">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-12">
          <Link className="flex items-center gap-3" href="/app">
            <span className="bg-primary flex size-10 items-center justify-center rounded-2xl text-white">
              <span aria-hidden="true" className="font-serif text-xl">
                V
              </span>
            </span>
            <span>
              <span className="block text-sm font-semibold">VetPesquisa</span>
              <span className="text-muted mt-0.5 block text-[10px] font-semibold tracking-[0.14em] uppercase">
                Área acadêmica
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <span className="text-muted hidden max-w-56 truncate text-xs sm:block">
              {user.email}
            </span>
            <form action={signOutAction}>
              <Button
                className="min-h-10 px-4 py-2 text-xs"
                variant="secondary"
              >
                Sair
              </Button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl gap-5 px-5 py-6 sm:px-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8 lg:px-12 lg:py-10">
        <div className="lg:hidden">
          <details className="border-line rounded-2xl border bg-white p-4">
            <summary className="text-foreground cursor-pointer text-sm font-semibold">
              Menu e histórico
            </summary>
            <div className="mt-5">
              <ChatNavigation conversations={conversations} />
              {historyError && (
                <p className="mt-4 text-sm text-red-800" role="alert">
                  Não foi possível carregar o histórico.
                </p>
              )}
            </div>
          </details>
        </div>

        <aside className="hidden lg:block">
          <ChatNavigation conversations={conversations} />
          {historyError && (
            <p className="mt-4 px-3 text-sm text-red-800" role="alert">
              Não foi possível carregar o histórico.
            </p>
          )}
        </aside>

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
