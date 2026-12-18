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

- OpenTUI Core 0.9.19 declares Node.js >=26.4.0. The spike uses the imperative renderer, centralized theme tokens and key-input APIs; its exact dependency graph is locked.
- Codex CLI 0.179.0 help documents `exec --json`, `--sandbox read-only`, `--cd`, structured-output and session-related options. This is interface documentation, not proof those options can complete a model turn in the supplied host.
- Official Codex App Server documentation and public protocol/source describe `model/list` with model-specific `supportedReasoningEfforts`; `turn/start` per-turn model/effort; streamed thread token-usage updates with context-window data; account rate-limit snapshots/updates with percentages and resets when available; and account usage reads where account/provider auth supports them. The public `codex exec --json` source exports a JSONL process/event view and attaches usage to successful completion; it is not a rich account-limit/catalog API.
- Codex App Server runs through Codex's configured account/provider and has documented account read/login protocol methods. Reuse of the current CLI login profile with the same binary/`CODEX_HOME` is plausible but **not empirically verified** here; no credentials were read or copied.
- The architecture specifications define independent execution outcome, agent evaluation, ticket status and human approval records. Ticket System stores states/records; Agent System specifies attempt/result contracts; Workflow Engine evaluates transition gates; diagrams preserve the same split.
- See [model and usage requirements](specifications/model-usage-monitoring.md) and [provider interface comparison](specifications/provider-system.md#codex-execution-interface-comparison).

### Implemented in the spikes

- OpenTUI Core dashboard with mock-only provider/model/effort catalogs, global defaults and per-agent overrides for future runs, historical snapshot pinning, collapsible usage summary/details, focusable dashboard panes, keyboard tabs, ticket details and theme tokens. The configuration modal is a functioning local selector: Enter applies an in-memory demo value; Esc cancels without changing it. It is not connected to provider execution or human approval workflows.
- Responsive modes: multi-pane wide/two-row, focused-pane compact, plus an explicit below-minimum terminal notice. A controlled PTY resize does not alter config or selected ticket state.
- OpenTUI exact-pinned dependencies and npm lockfile; removed unused Solid/JSX configuration. `typecheck` and deterministic state checks are available as package scripts.
- Codex experiment harness under `experiments/codex-provider`: TypeScript + Zod schemas for JSONL events and structured `AgentResult`, provider-error classification, malformed-output handling, stdout byte checks and a wall-clock guard. It runs against a copied disposable fixture with the requested Codex read-only sandbox. This is test code, not a production adapter; it does not implement session recovery or process-tree supervision.

### Effectively tested

**OpenTUI.** Node v26.15.1, Linux x64, `@opentui/core` 0.9.19. `npm ci --offline --ignore-scripts` installed 16 exact-locked packages; audit reported zero vulnerabilities. `npm run typecheck` passed and `npm run test:state` passed 10 checks. Interactive rendering passed at 80×24. The controlled PTY accepted Tab, Shift+Tab, arrows, Enter, Esc, M, T, U and Q input. The model modal was cancelled, then a second selection used Down + Enter and the render showed Demo Codex B. Usage expanded and showed simulated token/context/limit values. PTY resize events rendered at 120×40, displayed the minimum-size notice at 54×16 (the declared minimum is 54×20), and returned to 80×24 with the expanded usage view. State tests verify selection/config handling in compact mode and responsive breakpoints. Q exited normally with code 0. This validates one Linux node-pty/renderer path, not physical SIGWINCH behavior on user terminal emulators or other operating systems. Node emitted the expected experimental FFI warning.

**Codex CLI.** Host Node v24.22.1; installed `codex-cli 0.179.0`; `codex login status` previously reported logged in. An initial run stopped on a read-only filesystem error while initializing its in-process App Server. The updated `npm run probe` created a temporary fixture copy under `/tmp`, placed `--output-last-message` outside the fixture, and invoked `codex exec --cd <temp>/fixture --sandbox read-only --json ...`. The CLI warned that read-only filesystem prevented PATH alias creation, then stopped with `Not inside a trusted directory and --skip-git-repo-check was not specified` (exit 1) before starting a model turn. An earlier attempt with a disposable `HOME`/`CODEX_HOME` under `/tmp` also could not initialize helper binaries and was rejected as untrusted. No `--skip-git-repo-check`, approval bypass or relaxed sandbox was used. No successful model turn occurred; read-only enforcement against a running agent and fixture immutability were therefore **not tested**. The logged-in profile/auth state was not copied into the disposable environment.

The harness's four synthetic checks passed: JSONL good/malformed events; provider error and byte overflow; valid/invalid structured output; elapsed-time/output limit checks. `npm ci --ignore-scripts` installed exact-pinned packages; typecheck passed. After pinning Zod 4.6.7 to address the npm-reported advisory against 4.1.13, installation reported zero vulnerabilities. The harness does not establish successful Codex integration or exercise a live timeout.

## Remaining limitations and decisions

- OpenTUI resize was exercised through controlled node-pty; resizing in physical terminal emulators, OS portability, 120×40 interaction by a human, and all focus targets still need human review.
- Codex refuses the temporary project because it is not trusted; running in the source repo would expose files outside the fixture, and adding a trust bypass or skipping the CLI trust check would violate the test constraint. Rerun only in a user-approved disposable runtime where the CLI can trust the fixture normally while keeping `--sandbox read-only`; do not relax trust/sandbox controls.
- No authenticated Codex App Server was started. Model catalog, effort capabilities, token events, context window, account limits, reset times, account usage and CLI-profile compatibility remain source-documented but not runtime-tested. Codex thread usage does not itself give authoritative agent/ticket/session grouping; Cerberus would need stable run/thread correlation.
- Codex does not currently expose the resolved auto-compaction threshold in the documented usage snapshot; that threshold remains unavailable.
- Pending owner decisions: supported Node/runtime policy; GitHub authorization categories; conflict resolution UX; auth mechanism; default loop/time/cost budgets; supported OS/runtime matrix; persistence and recovery policy.

## Recommendation

Technically, `codex app-server` is the stronger candidate for Codex-specific interactive model discovery, per-turn settings and usage/limit monitoring; keep `codex exec --json` for bounded headless jobs. Evaluate App Server as an optional Codex adapter and keep the provider-neutral contract unchanged until a runtime spike validates auth, lifecycle and sandbox behavior. This recommendation is based on public documentation/source, not a live integration test.

The specifications and mock TUI are substantially validated, but the requested Codex read-only model turn remains blocked before execution and terminal resize evidence is limited to a controlled PTY. Treat this PR as **not ready for merge yet** until a reviewer accepts the Codex environment blocker or an approved disposable runtime completes the read-only run, and a human reviews the TUI. No GitHub operations or external repository changes were performed.
