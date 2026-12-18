# Foundation Analysis and Decision Register

**Status:** Review draft, 2026-12-18  
**Inputs:** `architecture/technical-foundation.md`, `architecture/fundacao-tecnica.md`
**Scope:** Analysis only; existing open decisions are retained.

## Findings

### Contradictions and underspecified decisions

1. **Workflow authority versus provider tools:** the foundation says the orchestrator owns flow and agents cannot directly change state, but also treats CLIs as agents with tool access. It does not define how provider-native delegation, hooks, MCP tools, file edits or GitHub actions are disabled/mediated. Claude headless mode can load project hooks/MCP without interactive trust in ordinary mode. Agent System now requires refusing assignments if policy cannot be enforced.
2. **Ticket lifecycle is too small:** initial state diagram omits reassignment, cancellation from `pending/assigned/blocked`, error/retry distinction, immutable completed records, return-ticket semantics, and transitions owned by the orchestrator. See Ticket System.
3. **Context preservation has no version contract:** “refresh when changed” does not define source versions, pinning, stale dispatch, decision provenance, token bounds, transcript retention or return-ticket summarization. These are specified structurally; payload storage, size and retention remain pending.
4. **Structured result is ambiguous:** the conceptual union mixes workflow decisions (`approved`, `completed`, `blocked`) and review actions, has no schema version, ticket/revision binding, criterion evidence, assumptions, artifact digest, or distinction between malformed response and a negative decision.
5. **Approval is not bound to content:** the foundation requires approvals but does not specify what exact scope/revision is approved or how requirement changes invalidate approval. Workflow spec pins hashes/revisions; policy details remain pending.
6. **Issue and SQLite authority can conflict:** GitHub is canonical for task facts while SQLite is operational, but no outbox, idempotency, conflict resolution, external edit detection or partial-failure protocol is specified. Specifications require reconciliation and prohibit silent overwrite; exact GitHub write approvals remain pending.
7. **Execution model overstates worktree isolation:** a worktree isolates files/branch, not OS process privileges, secrets, network, or arbitrary filesystem access. The foundation acknowledges this but does not choose enforcement or supported OS matrix. No choice is invented here.
8. **MVP scope versus execution:** MVP acceptance ends at Product/UX planning without source edits, while the implementation sequence labels later Developer analysis, execution and review as subsequent phases. This is coherent only if “MVP” means planning MVP; clarify product naming and release boundary.
9. **Framework list lacks justification:** Zod, Drizzle, Octokit, Vitest and Commander are proposals without comparative criteria or firm approval. pnpm/Turborepo alone are marked adopted subject to a spike. No additional library commitment is made.
10. **Multi-repository completion lacks authority model:** parent/child Issues, cross-repository dependencies, partial merges and Project item state are explicitly open and remain so.
11. **“Local-first” plus GitHub canonical has availability implications:** workflows may be unable to start/safely finish while GitHub is unavailable, yet offline behavior and conflict strategy are not specified.
12. **Extensibility conflicts with trust boundary:** community providers/agents/workflows/themes are goals, but executable plugin trust, version compatibility and permission grants are unaddressed. Specs limit MVP agents to validated data/config and defer executable extension trust.
13. **Concurrent edits and provider resumption:** foundation lists concurrency as open but offers no stale-write rule, aggregate revision or provider-specific resume semantics. Specifications add optimistic revision checks; concurrency policy and exact supported provider versions remain pending.

### Provider evidence and caveats

Provider System links current vendor documentation and records capabilities by integration, rather than pretending there is one common API. CLI behavior changes over time and must be checked against pinned versions. In particular, Ollama's documented local chat endpoint is a model runtime API, not by itself a repo-aware coding agent with sessions or sandbox. Claude's noninteractive mode has project integration and signal lifecycle caveats. Gemini headless modes have output formats and session flags, but version behavior should be exercised. Codex headless execution has JSONL, output schema, sandbox and `exec resume` documented; execution cancellation still requires process lifecycle validation.

OpenTUI docs now require Node.js 26.4+ with ESM and `--experimental-ffi`; this is a moving runtime prerequisite and raises compatibility/distribution questions. The existing foundation's generic Node.js decision does not settle this.

## Risks

- **Security:** prompt injection through repo/Issue data; provider hooks/MCP/tool permissions; secret exposure in prompt/logs; process tree escaping; unsafe community adapters.
- **Reliability:** GitHub/local split-brain, duplicate side effects, stale approvals, terminal/process crash, uncertain cancellation, lost or partial provider output.
- **Portability:** OpenTUI native artifacts/FFI and provider CLI support differ by OS, architecture and version.
- **Scalability:** SQLite is suitable to validate local single-user operation but does not by itself settle multi-process locking, multi-user/cloud operation, large context storage or event retention.
- **Maintainability:** evolving CLI flags/output schemas, duplicated provider-specific policy mapping, bilingual document drift, broad initial scope, custom workflow engine complexity.
- **Product:** too many roles and GitHub workflows before the core Product→UX loop is proven; approval interruptions may make long orchestration cumbersome.

## Pending project-owner decisions

The original ten open decisions in both foundation documents remain pending: execution deployment model; TUI framework; provider protocols/version support; GitHub auth and permissions; final ticket/storage schema; context storage/versioning; concurrency; multi-repository issue model; config precedence; distribution. Additional decisions recorded in specifications include transcript retention/redaction, permission sandbox, default loop budgets, PR creation policy, adapter trust/discovery, Ollama support form, approval policy for Issue writes, and supported OS/Node matrix. None is approved by this analysis.

## Recommendation for implementation readiness

Do not start execution-agent features until the first-phase blockers are resolved: Node/OpenTUI prototype and runtime policy; GitHub credential/permission mode; provider versions and tested capability matrix; ticket/context persistence and migration rules; local concurrency/recovery; and enforceable read-only/write isolation. Start with a planning-only vertical slice using Product → UX → Product, GitHub Issue writes behind a clear human policy, a local event log, and no repository mutation. Treat Developer analysis as the first expansion; keep execution behind a separately approved gate.
