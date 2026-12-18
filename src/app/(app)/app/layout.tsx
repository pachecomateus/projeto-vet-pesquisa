import type { ReactNode } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { signOutAction } from '@/app/(auth)/actions';
import { requireUser } from '@/lib/auth/require-user';

export default async function ProtectedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireUser();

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

      <div className="mx-auto grid w-full max-w-7xl gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:px-12 lg:py-10">
        <nav aria-label="Navegação da conta" className="flex gap-2 lg:flex-col">
          <Link
            className="bg-mist text-primary rounded-xl px-4 py-3 text-sm font-semibold"
            href="/app"
          >
            Início
          </Link>
          <Link
            className="text-muted hover:text-primary rounded-xl px-4 py-3 text-sm font-medium transition hover:bg-white"
            href="/app/account"
          >
            Meu perfil
          </Link>
        </nav>

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
