# VetPesquisa

Assistente acadêmico para estudantes de Medicina Veterinária. O MVP será desenvolvido por fases, com pesquisa em fontes científicas, síntese educacional e referências rastreáveis. A aplicação não oferece diagnóstico nem tratamento veterinário.

## Requisitos

- Node.js 24.15 ou superior
- npm
- Docker Desktop (para iniciar o Supabase local e executar testes pgTAP)

## Instalação

```bash
npm install
Copy-Item .env.example .env.local
```

Configure `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` usando os valores do projeto Supabase. Esses valores públicos não substituem as políticas RLS. Nunca coloque a chave `service_role` no navegador.

No PowerShell deste ambiente, use `npm.cmd` no lugar de `npm` se a política de execução bloquear `npm.ps1`.

## Desenvolvimento

```bash
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

## Supabase local

Com Docker Desktop em execução:

```bash
npm run db:start
npm run db:migrate
npm run db:test
```

O `db:migrate` aplica migrations pendentes no banco local sem recriá-lo; use-o para preservar usuários e dados de desenvolvimento. O `db:reset` recria o banco local a partir das migrations e apaga os dados locais; reserve-o para um banco descartável ou backup confirmado. Os testes pgTAP cobrem isolamento entre usuários para perfis, conversas e mensagens. O chat da Fase 2 grava uma resposta demonstrativa fixa, sem consultar artigos nem usar IA. O Supabase local envia mensagens de confirmação e recuperação para a caixa de captura local, não para e-mails reais.

Para um projeto hospedado, configure no painel do Supabase a URL do site e a URL permitida de callback `/auth/callback`. Ative confirmação de e-mail e configure SMTP antes de divulgar cadastro público. Defina `NEXT_PUBLIC_APP_URL` para a origem HTTPS da implantação.

## Comandos

```bash
npm run lint         # ESLint
npm run typecheck    # verificação TypeScript
npm test             # testes unitários
npm run db:migrate   # aplica migrations pendentes no Supabase local
npm run db:test      # testes pgTAP no Supabase local
npm run build        # build de produção
npm run format:check # verifica a formatação
npm run format       # aplica a formatação
```

As outras variáveis em `.env.example` ficam reservadas para fases futuras. Nunca coloque credenciais reais em `.env.example` nem envie `.env.local` ao Git.

## Estrutura

- `src/app/`: App Router, autenticação, páginas e ações de servidor.
- `src/components/`: componentes compartilhados de interface.
- `src/lib/`: clientes Supabase, validação e regras de autenticação.
- `supabase/migrations/`: migrations versionadas.
- `supabase/tests/`: testes de banco pgTAP.
- `tests/unit/`: testes unitários Vitest.

Veja [PLANO_IMPLEMENTACAO_MVP_VETERINARIA.md](./PLANO_IMPLEMENTACAO_MVP_VETERINARIA.md) para o escopo e as fases do MVP.
