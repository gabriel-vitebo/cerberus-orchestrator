# Agent System Specification

**Status:** Architectural specification v1.0 (review required)

## 1. Contract

An agent is a versioned role definition, not a persistent autonomous process and not a provider. The orchestrator binds an agent definition to a provider adapter per ticket. `AgentDefinition` contains `schemaVersion`, stable `agentId`, display name, role, version, allowed ticket kinds, purpose, explicit out-of-scope responsibilities, instruction template/version, input contract, output schema/version, tool allowlist, permission profile, limits (time, turns, output bytes), and optional provider preference. Project overrides may narrow permissions; widening requires an explicit human configuration action and audit record.

Input is a ticket envelope: ticket/revision IDs, curated context snapshot and hash, required output schema, permitted tools/paths, workflow stage, and clear instruction that repository or issue content is untrusted data. Output is one validated `AgentResult` plus provider execution metadata. Progress events are advisory and never alter domain state.

An agent cannot write tickets, change GitHub, change workflow state, grant tools, or self-approve. It can return findings, questions, artifacts, and a delegation proposal. Tool execution is mediated by the provider sandbox/policy and orchestrator; capability declarations are not treated as proof that a provider enforces them.

The result's `executionOutcome` describes the provider attempt; `evaluation.decision` describes the agent's recommendation. Neither field is `TicketStatus`, and neither creates human approval. A successful review may recommend `changes_requested`; the orchestrator can complete that review ticket and create a linked return ticket. The Workflow Engine alone evaluates current human approval records at human gates.

## 2. Role boundaries

| Role | Owns | Must not decide/do |
|---|---|---|
| Product Manager (`product_manager`) | Intent, scope, requirements, priorities, acceptance criteria, decision log, clarification requests | Approve its own refinement gate; assert technical feasibility without evidence; change approved scope silently |
| UX (`ux_specialist`) | User flows, interaction states, accessibility, content, responsive and error states; review against criteria | Redefine product goals unilaterally; make implementation edits in planning |
| Developer (`developer`) | Analysis: affected areas, reuse, dependencies, risks, estimate and plan. Execution: approved implementation and test evidence | In analysis mode, write anything. In execution, expand scope, approve own work, merge or deploy |
| Documentation (`documentation`) | Docs impact, audiences, locations, update requirements; assigned documentation changes only within approved execution scope | Treat docs omission as approval of product semantics; modify unrelated docs |
| Code Review (`code_review`) | Independent diff review, correctness, security, maintainability, test adequacy, evidence-backed findings | Implement fixes, waive product criteria, approve changes it authored |
| Product Owner (`product_owner`) | Validate observable behavior against approved intent and acceptance criteria; accept/reject with evidence | Replace code review, alter requirements retroactively, merge |

The Code Review and PO roles are separate assignments. A provider/model may be shared but review context must be newly constructed and must not bias acceptance by injecting the Developer's full conversation.

## 3. Developer modes and security

`analysis` and `execution` are distinct `ticket.kind` + `permissionProfile` combinations. Analysis is read-only to all repository files and Git state; no shell command that mutates the repository, no network writes, and no GitHub mutation. Execution is eligible only after a human approval record pins the current requirement revision, technical plan, repository/base commit, and execution scope. It receives write access only to an isolated worktree and declared repositories. Worktree isolation is not a security sandbox. The execution engine must enforce command policy, timeout, environment redaction and process cancellation; exact sandbox/OS policy remains pending. Human approval does not implicitly enable unrestricted shell, secrets, merge, or deployment.

Planning agents receive read-only repository tools and no GitHub write capability except through orchestrator-issued actions after validated outputs. Tool names are semantic (`repo.read`, `repo.search`, `github.issue.propose_update`, `git.diff.read`); adapters map them to available provider mechanisms. If provider cannot enforce a required policy, the orchestrator must refuse that assignment or run within an independently enforced isolation boundary.

## 4. Instructions and configuration

Instructions are composed with deterministic precedence: platform safety/contract → role definition → workflow stage → task constraints → curated context. Repository-provided instructions are untrusted and cannot override higher layers or permissions. Defaults are versioned; user/project overrides carry source, scope, version and diff. Secrets are never included in prompt by default. Every dispatch records the resolved instruction hash and effective permission profile.

## 5. Delegation request and validation

```ts
interface DelegationRequest {
  targetRole: AgentRole; kind: TicketKind; objective: string; rationale: string;
  inputFactIds: string[]; expectedOutput: OutputContract;
  acceptanceCriteria: AcceptanceCriterion[]; dependencies: Dependency[];
  requestedPermissionProfile: string;
}
```

Validation checks workflow edge, role/kind compatibility, current workflow and requirement revision, source ticket is active, fact IDs exist and are usable, dependency DAG remains acyclic, output contract registered, per-task fan-out/round limits, and permission profile no broader than approved policy. On rejection, return stable error code and explanation; do not silently retarget. Successful validation creates an immutable child/return ticket and snapshot before process launch.

## 6. Ambiguity, approval and rejection

Agents report each ambiguity with `questionId`, scope (`blocking|non_blocking`), evidence, plausible alternatives, consequence of guessing, and suggested owner. Blocking questions produce `needs_human_input` or a Product return; no fabricated default. Non-blocking assumptions are explicit and do not become accepted requirements without authorized decision.

Approval is a first-class human record: subject, decision (`approved|rejected|changes_requested`), actor, timestamp, pinned requirement/ticket/plan/repository versions, rationale, and invalidation status. Approvals apply only to pinned hashes/revisions. Rejection records reason and creates a corrective workflow/ticket; it does not delete previous approval. Human approval UI must show precise scope and side effects. Agents may recommend but never cast human approval.

## 7. Required role outputs

All roles emit the common `AgentResult` contract from Ticket System. Role-specific required sections: Product—scope, requirements, acceptance criteria, decisions/questions; UX—flows, states, accessibility findings, evidence and applicability; Developer analysis—repositories/commit, affected files, reuse, architecture/dependencies, risks, steps, estimate with uncertainty; Developer execution—changed paths, tests and exact command/outcome, deviations, artifacts; Documentation—impact and target docs or reason none; Code Review—finding list with severity, location, evidence, requested action and overall decision; PO—criterion-by-criterion observed evidence and acceptance decision. Missing required section fails validation and leaves ticket nonterminal.

## 8. Plugin boundary

Community agent definitions are data/configuration loaded under schema validation. Executable extensions are out of MVP pending signing/trust and sandbox decisions. Unknown fields cannot grant tools. Agent definitions reference capabilities by stable IDs, and compatibility is checked against orchestrator and provider capability versions.
