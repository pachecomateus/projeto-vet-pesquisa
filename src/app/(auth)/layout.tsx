import type { ReactNode } from 'react';
import Link from 'next/link';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="bg-background text-foreground min-h-screen px-5 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto w-full max-w-6xl">
        <Link className="inline-flex items-center gap-3" href="/">
          <span className="bg-primary flex size-10 items-center justify-center rounded-2xl text-white">
            <span aria-hidden="true" className="font-serif text-xl">
              V
            </span>
          </span>
          <span className="text-sm font-semibold tracking-tight">
            VetPesquisa
          </span>
        </Link>

        <div className="border-line shadow-panel mt-8 grid overflow-hidden rounded-[2rem] border bg-white lg:min-h-[650px] lg:grid-cols-[0.95fr_1.05fr]">
          <aside className="bg-forest relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
            <div
              aria-hidden="true"
              className="bg-primary/40 absolute -top-20 -right-20 size-72 rounded-full blur-3xl"
            />
            <div className="relative">
              <p className="text-mint text-xs font-semibold tracking-[0.2em] uppercase">
                Pesquisa com evidências
              </p>
              <h2 className="mt-6 max-w-md font-serif text-4xl leading-tight tracking-tight">
                Conhecimento científico para acompanhar sua formação.
              </h2>
              <p className="mt-5 max-w-sm text-sm leading-7 text-white/65">
                Encontre literatura veterinária, acompanhe as referências e
                consulte versões autorizadas dos artigos.
              </p>
            </div>
            <p className="relative text-xs leading-5 text-white/50">
              Ferramenta acadêmica. Não substitui a avaliação de um
              médico-veterinário.
            </p>
          </aside>

          <section className="flex items-center px-6 py-10 sm:px-12 lg:px-16">
            <div className="mx-auto w-full max-w-md">{children}</div>
          </section>
        </div>
      </div>
    </main>
  );
}
