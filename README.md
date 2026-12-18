# VetPesquisa

Assistente acadêmico para estudantes de Medicina Veterinária. O MVP será desenvolvido por fases, com pesquisa em fontes científicas, síntese educacional e referências rastreáveis. A aplicação não oferece diagnóstico nem tratamento veterinário.

## Requisitos

- Node.js 24.15 ou superior
- npm

## Instalação

```bash
npm install
Copy-Item .env.example .env.local
npm run dev
```

No PowerShell deste ambiente, use `npm.cmd` no lugar de `npm` se a política de execução bloquear `npm.ps1`.

Abra [http://localhost:3000](http://localhost:3000) para ver a aplicação.

## Comandos

```bash
npm run dev          # servidor de desenvolvimento
npm run lint         # ESLint
npm run typecheck    # verificação TypeScript
npm test             # testes unitários uma vez
npm run build        # build de produção
npm run format:check # verifica a formatação
npm run format       # aplica a formatação
```

As variáveis em `.env.local` ainda não são usadas na Fase 0. Nunca coloque credenciais reais em `.env.example` nem envie `.env.local` ao Git.

## Estrutura inicial

- `src/app/`: App Router, layout raiz e estilos globais.
- `src/components/ui/`: componentes visuais compartilhados.
- `src/lib/`: utilitários compartilhados.
- `tests/unit/`: testes unitários.

Veja [PLANO_IMPLEMENTACAO_MVP_VETERINARIA.md](./PLANO_IMPLEMENTACAO_MVP_VETERINARIA.md) para o escopo e as fases do MVP.
