# Cerberus Orchestrator

Projeto open source local-first para coordenar agentes de desenvolvimento com tickets rastreáveis. A Fase 1 implementa a fundação e um fluxo vertical com agente Product; a execução real do Codex permanece pendente pela validação de confiança da fixture descartável.

O orquestrador determinístico mantém estado operacional local em SQLite e despacha tarefas através de adaptadores. A integração com GitHub e o workflow multiagente permanecem fora desta fase.

## Requisitos e instalação

- Node.js 24 LTS (24.22.1 validado); Core, CLI, storage e providers rodam neste runtime.
- pnpm 10.28.0, fixado por `packageManager`.
- A TUI experimental OpenTUI continua isolada e requer Node.js >=26.4.0 e FFI; ela não é dependência do runtime do Core.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm build && pnpm typecheck && pnpm lint && pnpm test
pnpm --filter @cerberus/cli exec tsx src/index.ts --help
```

Use `CERBERUS_DB_PATH` para escolher o arquivo SQLite; o padrão é `~/.cerberus/cerberus.sqlite`.

## Comandos

```sh
pnpm --filter @cerberus/cli exec tsx src/index.ts doctor
pnpm --filter @cerberus/cli exec tsx src/index.ts providers list
pnpm --filter @cerberus/cli exec tsx src/index.ts tickets create --title 'Analisar tarefa' --objective 'Definir requisitos'
pnpm --filter @cerberus/cli exec tsx src/index.ts tickets list
pnpm --filter @cerberus/cli exec tsx src/index.ts tickets show <id>
pnpm --filter @cerberus/cli exec tsx src/index.ts tickets run <id> --confirm
```

Execução de agente requer `--confirm`. `fake` é determinístico e sintético. Codex só poderá ser selecionado quando a validação real em ambiente descartável for concluída. O fluxo não oferece acesso de escrita a repositórios.

## Documentação

- [Fundação técnica (EN)](architecture/technical-foundation.md)
- [Fundação técnica (PT)](architecture/fundacao-tecnica.md)
- [Análise da fundação](architecture/foundation-analysis.md)
- [Especificações](architecture/specifications/)
- [Diagramas](architecture/diagrams/)
- [Relatório da Fase 0](architecture/phase-0-report.md)
- [Experimento TUI](experiments/terminal-ui/README.md)
- [Experimento Codex](experiments/codex-provider/README.md)

O monorepo de produção está organizado em `apps/cli`, `packages/{contracts,core,providers,storage}`, `architecture` e os experimentos preservados em `experiments`. Ver [relatório da Fase 1](architecture/phase-1-report.md) para decisões, evidências e limitações.
