# Codex provider spike

Uses existing Codex CLI install and login. No API key or SDK. Fixture only; execution read-only.

Requirements: Node.js (host 24.22.1), installed `codex` CLI. Run `./probe.sh`; inspect JSONL stdout and stderr. Successful probe emits JSONL and leaves fixture unchanged.

Validated: executable detection, version (`codex-cli 0.179.0`), `codex login status` reports logged in, exec interface is invokable. Not yet validated: safe sandboxed run, JSONL parsing, schema/Zod, session resume, cancellation, timeout, error taxonomy. See `../../architecture/phase-0-report.md`.
