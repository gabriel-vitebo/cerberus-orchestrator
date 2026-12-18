# Cerberus Orchestrator

Projeto open source em estágio de arquitetura e validação técnica para coordenar agentes de desenvolvimento com tickets rastreáveis, integração planejada com GitHub e provedores selecionáveis. O problema que pretende resolver é a coordenação de análises e entregas de software com contexto preservado, decisões auditáveis e aprovação humana nos pontos críticos.

Conceitualmente, um orquestrador determinístico distribui tickets aos agentes por adaptadores, mantém estado operacional local e registra tarefas e decisões importantes nas Issues de seus repositórios, acompanhadas por um GitHub Project central. Este repositório ainda não implementa o produto nem conecta agentes reais.

## Documentação

- [Fundação técnica (EN)](architecture/technical-foundation.md)
- [Fundação técnica (PT)](architecture/fundacao-tecnica.md)
- [Análise da fundação](architecture/foundation-analysis.md)
- [Especificações](architecture/specifications/)
- [Diagramas](architecture/diagrams/)
- [Relatório da Fase 0](architecture/phase-0-report.md)
- [Experimento TUI](experiments/terminal-ui/README.md)
- [Experimento Codex](experiments/codex-provider/README.md)

Escolhas futuras de implementação incluem TypeScript, pnpm Workspaces e Turborepo; os protótipos não constituem o monorepo de produção.
