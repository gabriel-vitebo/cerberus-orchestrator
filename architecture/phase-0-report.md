# Phase 0 Report

**Date:** 2026-12-18. **Status:** partial technical validation; no production implementation.

## Architecture corrections

Ticket lifecycle status, execution outcome, and agent evaluation decision are independent. A successful UX ticket may be operationally completed while requesting Product changes. Agent approval is evidence/recommendation; human approval is a separate pinned approval record. Orchestrator alone creates tickets and executes GitHub operations.

GitHub access modes: assisted is MVP default and previews every Issue create/update before human confirmation. Supervised automatic mode may preauthorize named low-risk operation categories, while sensitive changes and scope changes remain human-gated. GitHub Project stays central; Issues remain in owning repositories, with multi-repository task support. SQLite owns local operational execution state; GitHub owns shared task content and human edits. Use revision/ETag or observed content hash, idempotency keys, durable outbox and reconciliation. On mismatch, preserve both versions and block for resolution; never overwrite external edits. On outage, retain local intent as pending and disclose stale remote state. Requirement changes increment revision and invalidate dependent approvals. Delegations create linked tickets and bounded context snapshots carrying accepted decisions, rationale, unresolved questions, evidence and revision. Blocking ambiguity blocks advancement; configurable finite rounds escalate to a human; relevant decisions/results can be posted to the Issue by orchestrator.

## TUI prototype

OpenTUI + Solid spike scaffold: `cd experiments/terminal-ui && npm install && npm start`. Installation/run not attempted because host Node is v24.22.1 and OpenTUI's runtime requirement in existing architecture notes is Node 26.4+. No multi-pane behaviors were validated. This is a runtime blocker, not evidence of API failure. Recommendation: conditional; validate on approved Node 26.4+ runtime before choosing OpenTUI. If adopting Node 26 is unacceptable, compare Ink under supported Node rather than selecting a runtime solely for a library.

## Codex CLI prototype

Host: Node v24.22.1; Codex CLI 0.179.0; `codex login status` reported logged in. `codex exec --help` documents `--json`, `--sandbox read-only`, `--cd`; resume help exposes session ID. The initial probe failed because `--ask-for-approval` is unsupported in this installed version. After removing it, invocation failed initializing in-process app-server due to read-only filesystem; no successful agent turn occurred. Probe: `./experiments/codex-provider/probe.sh` (fixture under experiment). Therefore only executable/version/auth status/help flags were validated. JSONL parsing, Zod schema, output schema, cwd observation, no-write behavior, session identity/resume, timeout, cancellation, process-tree cleanup and errors remain unvalidated. No permissions bypass used. Next safe step is rerun in a disposable writable fixture under Codex's `read-only` sandbox, not this source repository.

Documented vs validated: CLI help locally documents read-only sandbox, cwd, JSON mode, resume. Only version and login status were behaviorally validated. Help visibility does not prove these execution capabilities work.

## Decisions / risks / blockers

Pending owner decision: whether Node 26.4+ is acceptable for TUI development; GitHub authorization policy details/category list; conflict resolution UX; GitHub auth mechanism; round/time/cost defaults; supported OS/runtime matrix. TUI feature matrix and Codex execution matrix remain incomplete. No GitHub operations, external repository changes, commits, or production workflows were performed.

## Prioritized next phase backlog (after human review)

1. Decide supported Node/runtime policy and run OpenTUI interaction/resize/focus/confirmation/theme/exit checks or Ink comparison.
2. Repeat Codex experiment on writable disposable fixture with read-only sandbox; implement parser/Zod harness and validate stdout/stderr, session resume, timeout/cancel and error cases.
3. Approve GitHub assisted-mode confirmation UX and supervised-mode operation categories; specify revision/ETag conflict and offline reconciliation contract.
4. Finalize versioned ticket/result/approval schemas and diagram consistency; define round budgets and invalidation impact policy.
5. Only after review, plan production monorepo foundation using pnpm Workspaces and Turborepo. No MVP implementation started.
