import type { NormalizedResearchSource } from '../../lib/research/types';

interface SourceCardProps {
  source: NormalizedResearchSource;
}

export function SourceCard({ source }: SourceCardProps) {
  const status = source.accessStatus ?? 'not_checked';
  const copy = accessCopy[status];
  const fullTextLink =
    status === 'open_access' || status === 'repository_copy'
      ? safeExternalUrl(source.fullTextUrl)
      : undefined;
  const pageLink =
    status === 'publisher_page'
      ? safeExternalUrl(source.accessPageUrl)
      : undefined;
  const recordLink = safeExternalUrl(source.landingUrl);
  const doiLink = source.doi
    ? safeExternalUrl(
        `https://doi.org/${source.doi.split('/').map(encodeURIComponent).join('/')}`,
      )
    : undefined;
  const actionLink = fullTextLink ?? pageLink ?? recordLink;
  const actionLabel = fullTextLink
    ? 'Abrir texto completo'
    : pageLink
      ? 'Abrir página do periódico'
      : 'Abrir registro original';

  return (
    <article className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {source.localId ? (
            <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-emerald-800">
              [{source.localId}]
            </p>
          ) : null}
          <h3 className="font-serif text-xl leading-snug text-slate-900">
            {source.title}
          </h3>
        </div>
        <span
          className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900"
          aria-label={`Status de acesso: ${copy.label}`}
        >
          {copy.label}
        </span>
      </div>

      {source.authors.length > 0 ? (
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {source.authors.slice(0, 8).join(', ')}
          {source.authors.length > 8 ? ' e outros autores' : ''}
        </p>
      ) : null}

      {source.journal || source.publicationYear ? (
        <p className="mt-1 text-sm text-slate-600">
          {[source.journal, source.publicationYear].filter(Boolean).join(' · ')}
        </p>
      ) : null}

      <p className="mt-4 text-sm leading-6 text-slate-700">
        {copy.description}
      </p>

      {source.license ? (
        <p className="mt-2 text-xs text-slate-500">
          Licença informada: {source.license}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {actionLink ? (
          <a
            className="inline-flex min-h-10 items-center rounded-full bg-emerald-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            href={actionLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            {actionLabel}
          </a>
        ) : null}
        {doiLink ? (
          <a
            className="text-sm font-medium text-emerald-900 underline decoration-emerald-900/30 underline-offset-4 hover:decoration-emerald-900"
            href={doiLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            DOI {source.doi}
          </a>
        ) : null}
        {source.pmid ? (
          <span className="text-xs text-slate-500">PMID {source.pmid}</span>
        ) : null}
      </div>
    </article>
  );
}

const accessCopy = {
  open_access: {
    label: 'Acesso aberto',
    description:
      'Uma versão de texto completo foi localizada em uma fonte autorizada.',
  },
  repository_copy: {
    label: 'Versão em repositório',
    description:
      'Uma versão de texto completo foi localizada em um repositório identificado.',
  },
  publisher_page: {
    label: 'Página do periódico',
    description:
      'O registro do periódico foi localizado; o acesso integral não foi confirmado.',
  },
  restricted_or_unknown: {
    label: 'Acesso não localizado',
    description: 'Não encontramos uma versão de acesso aberto nesta consulta.',
  },
  not_checked: {
    label: 'Acesso não verificado',
    description:
      'A disponibilidade do texto completo ainda não foi verificada.',
  },
} satisfies Record<
  NonNullable<NormalizedResearchSource['accessStatus']>,
  { label: string; description: string }
>;

function safeExternalUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password)
      return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}
