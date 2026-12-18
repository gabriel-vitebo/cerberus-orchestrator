# Codex provider spike

Uses the existing Codex CLI installation. No API key or SDK. The harness only targets the disposable fixture and requests the CLI's `read-only` sandbox; it is an experiment, not a production adapter.

Requirements: Node.js 24+, npm, installed `codex` CLI. Run `npm ci --ignore-scripts && npm run typecheck && npm test`, then `npm run probe`. The install script for esbuild is intentionally skipped; the platform binary is supplied by its pinned optional package. The harness validates JSONL, structured `AgentResult` output, error events, stdout byte limit, and wall clock timeout. `npm test` uses only synthetic in-memory fixtures; `npm run probe` calls Codex against a copied disposable fixture and never the source repository.

The fixture is disposable and contains no project source. Do not add credentials or real task data. The harness terminates the Codex process on timeout/output overflow and reports nonzero exit and provider error events distinctly. It does not implement session recovery or production process-tree supervision. See `../../architecture/phase-0-report.md` for the observed host result.
