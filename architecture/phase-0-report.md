# Phase 0 Report

**Date:** 2026-12-18. **Status:** architecture and experimental spikes only; no production implementation.

## Architecture corrections

The four state records are independent:

- `AgentResult.executionOutcome` records process/attempt execution (`succeeded|failed|cancelled|timed_out|interrupted`).
- `AgentResult.evaluation.decision` records the agent's recommendation (`approved|changes_requested|blocked|needs_human_input|not_applicable`). An execution can succeed while recommending changes.
- `TicketStatus` records operational workflow (`pending|assigned|in_progress|blocked|completed|cancelled`). A valid, complete UX review result with `executionOutcome=succeeded` and `decision=changes_requested` may complete its UX ticket and create a linked Product return ticket. A provider failure alone does not complete a ticket.
- Human approval is a separate immutable approval record pinned to subject hash/revision and actor. Agent `approved` is never human approval and cannot satisfy a human gate.

Ticket System owns ticket/result records and validates transitions; Agent System defines the result and role contract but cannot mutate workflow; Workflow Engine determines transitions and gates from validated records; diagrams now annotate the same separation. Orchestrator alone commits transitions and executes GitHub operations.

GitHub access modes: assisted is the proposed default and previews every Issue create/update before human confirmation. Supervised automatic mode may preauthorize named low-risk operation categories, while sensitive changes and scope changes remain human-gated. GitHub Project stays central; Issues remain in owning repositories, with multi-repository task support. SQLite owns local operational execution state; GitHub owns shared task content and human edits. Use revision/ETag or observed content hash, idempotency keys, durable outbox and reconciliation. On mismatch, preserve both versions and block for resolution; never overwrite external edits. On outage, retain local intent as pending and disclose stale remote state. Requirement changes increment revision and invalidate dependent approvals. Delegations create linked tickets and bounded context snapshots carrying accepted decisions, rationale, unresolved questions, evidence and revision. Blocking ambiguity blocks advancement; configurable finite rounds escalate to a human.

## Evidence categories

### Documented capabilities

- OpenTUI Core 0.9.19 declares a Node.js >=26.4.0 runtime and the prototype uses its imperative renderer and key-input API.
- Codex CLI 0.179.0 help lists `exec --json`, `--sandbox read-only`, `--cd`, structured-output and session-related options. Help text proves only that the installed CLI documents those options.
- The architecture specifications define independent execution outcome, agent evaluation, ticket status and human approval records, with the Orchestrator enforcing workflow gates.

### Implemented in the spikes

- OpenTUI Core dashboard with fictional data, keyboard selection, ticket details, a real local confirm/cancel dialog, header accent toggle and quit handling. Nothing is sent externally. Resize support is not claimed.
- Pinned OpenTUI dependencies with a lockfile and removed unused Solid/JSX configuration.
- Codex experiment harness under `experiments/codex-provider`: TypeScript + Zod schemas for JSONL events and structured `AgentResult`, provider-error classification, malformed-output handling, stdout byte checks and a wall-clock guard. It runs against a copied disposable fixture with the requested Codex read-only sandbox. This is test code, not a production adapter; it does not implement session recovery or process-tree supervision.

### Effectively tested

**OpenTUI.** Node v26.15.1, Linux x64, workspace interactive PTY at 80×24; `@opentui/core` 0.9.19. `npm ci --offline --ignore-scripts` installed from the committed lockfile; `npm start` passed the runtime check and rendered. Down selection updated CER-012 → CER-013 and details. Enter opened a bordered dialog with explicit Enter/Esc actions; Esc cancelled and showed a cancellation footer message, while Enter confirmed and showed a distinct confirmation footer message. T changed the header background. Q exited and restored terminal modes; Ctrl-C also restored modes in an earlier run. Resize was **not tested** because the PTY interface did not expose a window-size change signal. Node emitted the expected experimental FFI warning.

**Codex CLI.** Host Node v24.22.1; `codex-cli 0.179.0`; `codex login status` reported logged in. `codex exec --cd fixture --sandbox read-only --json ...` was attempted from the experiment; CLI emitted a read-only filesystem error initializing its in-process app-server before a turn. A second attempt used a disposable `HOME` under `/tmp` so startup could write outside the repository; CLI refused to create helper binaries because its `CODEX_HOME` was under system temp and rejected the directory as untrusted. No `--skip-git-repo-check`, approval bypass or relaxed sandbox was used. No successful model turn occurred; read-only enforcement against a running agent and fixture immutability were therefore **not tested**. The profile/auth state was not copied into the disposable home.

The harness's four synthetic checks passed: JSONL good/malformed events; provider error and byte overflow; valid/invalid structured output; elapsed-time/output limit checks. `npm ci --ignore-scripts` installed exact-pinned packages; typecheck passed. After pinning Zod 4.6.7 to address the npm-reported advisory against 4.1.13, installation reported zero vulnerabilities. The harness does not establish successful Codex integration or exercise a live timeout.

## Remaining limitations and decisions

- OpenTUI resize behavior still needs a real terminal resize check; current evidence is from a PTY at one size only.
- Codex cannot initialize in the supplied restricted environment while also keeping its project trust/read-only controls intact. Rerun only in an approved disposable runtime that supports normal Codex initialization; do not relax trust/sandbox controls.
- Pending owner decisions: supported Node/runtime policy; GitHub authorization categories; conflict resolution UX; auth mechanism; default loop/time/cost budgets; supported OS/runtime matrix; persistence and recovery policy.

## Recommendation

The documentation and local TUI spike are substantially validated, but the Codex read-only execution experiment remains blocked and TUI resize remains unverified. Treat this PR as **not ready for merge** until the Codex result is either validated in a compatible disposable environment or explicitly accepted as a documented blocker by the PR reviewers. No GitHub operations, external repository changes, commits, merges or pushes were performed.
