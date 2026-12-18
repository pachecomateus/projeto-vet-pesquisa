import Link from 'next/link';
import { buttonStyles } from '@/components/ui/button';

export default function AppHomePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="border-line rounded-[2rem] border bg-white p-6 shadow-sm sm:p-10">
        <p className="text-primary text-xs font-bold tracking-[0.18em] uppercase">
          Seu espaço acadêmico
        </p>
        <h1 className="mt-4 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
          Bem-vindo ao VetPesquisa.
        </h1>
        <p className="text-muted mt-4 max-w-2xl text-sm leading-7 sm:text-base">
          Seu cadastro está pronto. Complete os dados opcionais do perfil para
          personalizar sua experiência de estudo.
        </p>
        <div className="mt-7">
          <Link className={buttonStyles()} href="/app/account">
            Completar meu perfil
          </Link>
        </div>
      </div>

      <div className="border-primary/10 bg-mist/70 text-primary-strong mt-6 rounded-2xl border p-5 text-sm leading-6">
        O assistente tem finalidade acadêmica e não substitui a avaliação de um
        médico-veterinário.
      </div>
    </div>
  );
}
