import Link from 'next/link';
import { buttonStyles } from '@/components/ui/button';

const researchSteps = [
  {
    number: '01',
    title: 'Faça uma pergunta',
    description: 'Escreva sua dúvida acadêmica em linguagem natural.',
  },
  {
    number: '02',
    title: 'Consulte a literatura',
    description: 'Encontre registros em bases científicas reconhecidas.',
  },
  {
    number: '03',
    title: 'Explore as evidências',
    description: 'Leia uma síntese ligada às fontes recuperadas.',
  },
];

export default function Home() {
  return (
    <main className="bg-background text-foreground min-h-screen overflow-hidden">
      <div className="paper-texture">
        <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
          <Link
            aria-label="VetPesquisa, início"
            className="flex items-center gap-3"
            href="/"
          >
            <span className="bg-primary flex size-11 items-center justify-center rounded-2xl text-white shadow-sm">
              <svg
                aria-hidden="true"
                className="size-6"
                fill="none"
                viewBox="0 0 24 24"
              >
                <path
                  d="M5 18.5V6.8c0-.7.8-1.1 1.4-.7L12 10l5.6-3.9c.6-.4 1.4 0 1.4.7v11.7c0 .8-.9 1.2-1.5.7L12 15l-5.5 4.2c-.6.5-1.5.1-1.5-.7Z"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.6"
                />
                <path
                  d="M12 10v5"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="1.6"
                />
              </svg>
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-base font-semibold tracking-tight">
                VetPesquisa
              </span>
              <span className="text-muted mt-1 text-[10px] font-semibold tracking-[0.16em] uppercase">
                Assistente acadêmico
              </span>
            </span>
          </Link>

          <nav
            aria-label="Navegação principal"
            className="text-muted hidden items-center gap-8 text-sm font-medium md:flex"
          >
            <Link
              className="hover:text-primary transition-colors"
              href="#fluxo"
            >
              Como funciona
            </Link>
            <Link
              className="hover:text-primary transition-colors"
              href="#compromissos"
            >
              Compromissos
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              className="text-muted hover:text-primary px-2 py-2 text-sm font-semibold transition-colors sm:px-3"
              href="/login"
            >
              Entrar
            </Link>
            <Link
              className={buttonStyles(
                'primary',
                'min-h-10 px-3 py-2 text-xs sm:px-4 sm:text-sm',
              )}
              href="/signup"
            >
              Criar conta
            </Link>
          </div>
        </header>

        <section className="relative mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-14 px-5 pt-14 pb-20 sm:px-8 md:pt-20 lg:grid-cols-[1.04fr_0.96fr] lg:gap-16 lg:px-12 lg:pt-24 lg:pb-28">
          <div className="relative z-10 max-w-2xl">
            <div className="border-primary/10 text-primary mb-7 inline-flex items-center gap-2 rounded-full border bg-white/80 px-3.5 py-2 text-xs font-semibold tracking-wide shadow-sm">
              <span className="bg-accent size-2 rounded-full" />
              Pesquisa acadêmica em Medicina Veterinária
            </div>

            <h1 className="text-foreground max-w-2xl font-serif text-5xl leading-[1.04] tracking-[-0.045em] sm:text-6xl lg:text-[4.5rem]">
              Ciência para apoiar
              <span className="text-primary mt-1 block">
                a sua próxima descoberta.
              </span>
            </h1>

            <p className="text-muted mt-7 max-w-xl text-base leading-8 sm:text-lg">
              Pesquise a literatura científica veterinária, compreenda os
              resultados com apoio de IA e acompanhe cada referência até sua
              fonte original.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link className={buttonStyles()} href="/signup">
                Criar conta gratuita
                <ArrowIcon />
              </Link>
              <Link className={buttonStyles('quiet')} href="#fluxo">
                Veja como funciona
              </Link>
            </div>

            <div className="border-line text-muted mt-11 flex flex-wrap gap-x-8 gap-y-3 border-t pt-6 text-sm">
              <div className="flex items-center gap-2.5">
                <CheckIcon />
                Referências rastreáveis
              </div>
              <div className="flex items-center gap-2.5">
                <CheckIcon />
                Acesso legal em primeiro lugar
              </div>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
            <div
              aria-hidden="true"
              className="bg-accent/20 absolute -top-14 -right-12 size-48 rounded-full blur-3xl"
            />
            <div
              aria-hidden="true"
              className="bg-primary/10 absolute -bottom-10 -left-12 size-48 rounded-full blur-3xl"
            />

            <div className="shadow-panel relative rounded-[2rem] border border-white/70 bg-white/85 p-3 backdrop-blur-sm sm:p-4">
              <div className="bg-forest overflow-hidden rounded-[1.5rem] p-6 text-white sm:p-8">
                <div className="flex items-start justify-between gap-5">
                  <div>
                    <p className="text-xs font-semibold tracking-[0.18em] text-white/55 uppercase">
                      Uma busca transparente
                    </p>
                    <h2 className="mt-2 text-2xl font-medium tracking-tight sm:text-3xl">
                      Da pergunta à evidência
                    </h2>
                  </div>
                  <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-white/75">
                    VISÃO DO MVP
                  </span>
                </div>

                <div className="mt-9 space-y-5">
                  {researchSteps.map((step, index) => (
                    <div className="flex gap-4" key={step.number}>
                      <div className="flex flex-col items-center">
                        <span className="text-mint flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 font-mono text-xs">
                          {step.number}
                        </span>
                        {index < researchSteps.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="mt-2 h-5 w-px bg-white/20"
                          />
                        )}
                      </div>
                      <div className="pt-0.5">
                        <h3 className="text-sm font-semibold sm:text-base">
                          {step.title}
                        </h3>
                        <p className="mt-1 text-sm leading-6 text-white/60">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 border-t border-white/15 pt-5">
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-white/50 uppercase">
                    Fontes previstas no MVP
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {['PubMed', 'Europe PMC', 'OpenAlex'].map((source) => (
                      <span
                        className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs text-white/80"
                        key={source}
                      >
                        {source}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="fluxo-title"
          className="border-line border-y bg-white/70"
          id="fluxo"
        >
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-5 py-14 sm:px-8 md:grid-cols-[0.8fr_1.2fr] md:items-start md:py-16 lg:px-12">
            <div>
              <p className="text-primary text-xs font-bold tracking-[0.18em] uppercase">
                Pesquisa com contexto
              </p>
              <h2
                className="mt-3 max-w-sm font-serif text-3xl leading-tight tracking-tight sm:text-4xl"
                id="fluxo-title"
              >
                Cada resposta começa nas fontes.
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <FeatureCard
                number="01"
                title="Busque"
                description="Perguntas acadêmicas em linguagem natural, com literatura científica como ponto de partida."
              />
              <FeatureCard
                number="02"
                title="Entenda"
                description="Sínteses educativas que deixam claras as fontes e os limites dos resultados disponíveis."
              />
              <FeatureCard
                number="03"
                title="Consulte"
                description="Metadados verificáveis e links para páginas oficiais e versões autorizadas."
              />
            </div>
          </div>
        </section>

        <section
          aria-labelledby="compromissos-title"
          className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-5 py-12 sm:px-8 sm:py-14 md:flex-row md:items-center md:justify-between lg:px-12"
          id="compromissos"
        >
          <div className="flex max-w-3xl items-start gap-4">
            <span className="bg-amber-soft text-amber-ink mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl">
              <InfoIcon />
            </span>
            <div>
              <h2 className="text-sm font-semibold" id="compromissos-title">
                Uma ferramenta para aprender
              </h2>
              <p className="text-muted mt-1.5 text-sm leading-6">
                O VetPesquisa tem finalidade acadêmica. Não realiza diagnóstico,
                não prescreve tratamentos e não substitui a avaliação de um
                médico-veterinário.
              </p>
            </div>
          </div>
          <p className="text-muted shrink-0 text-xs font-medium">
            Literatura científica, com transparência sobre as evidências.
          </p>
        </section>

        <footer className="border-line border-t bg-white/50">
          <div className="text-muted mx-auto flex w-full max-w-7xl flex-col gap-2 px-5 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
            <span className="text-foreground font-semibold">VetPesquisa</span>
            <span>Assistente acadêmico de Medicina Veterinária</span>
          </div>
        </footer>
      </div>
    </main>
  );
}

function FeatureCard({
  description,
  number,
  title,
}: {
  description: string;
  number: string;
  title: string;
}) {
  return (
    <article className="border-line shadow-primary/[0.03] rounded-2xl border bg-white p-5 shadow-sm">
      <p className="text-primary/65 font-mono text-xs font-medium">{number}</p>
      <h3 className="mt-4 text-sm font-semibold">{title}</h3>
      <p className="text-muted mt-2 text-sm leading-6">{description}</p>
    </article>
  );
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 20 20">
      <path
        d="M4.2 10h11.6m0 0-4.6-4.6m4.6 4.6-4.6 4.6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      className="text-primary size-4"
      fill="none"
      viewBox="0 0 20 20"
    >
      <path
        d="m5 10.2 3.2 3.2L15.5 6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 20 20">
      <circle
        cx="10"
        cy="10"
        r="7.25"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M10 9v4m0-6.5h.01"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}
