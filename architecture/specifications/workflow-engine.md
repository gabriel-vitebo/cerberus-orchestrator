# Workflow Engine Specification

**Status:** Architectural specification v1.0 (review required)

## 1. Responsibilities

Workflow engine is deterministic application code over versioned task, ticket, result and approval records. It chooses eligible next steps and validates gates; agents provide evidence and recommendations only. Persistence uses transactional state changes plus an outbox for GitHub/provider side effects. Every node is restartable from durable state and idempotency key.

## 2. Planning state machine

```mermaid
stateDiagram-v2
  [*] --> intake
  intake --> product_clarification: essential info missing
  product_clarification --> intake: human answer recorded
  intake --> product_definition: enough intent
  product_definition --> ux_review
  ux_review --> product_revision: changes_requested
  product_revision --> ux_review: new requirements revision
  ux_review --> technical_analysis: approved
  technical_analysis --> product_revision: product ambiguity
  technical_analysis --> ux_review: UX ambiguity
  technical_analysis --> documentation_analysis
  documentation_analysis --> refinement_gate
  refinement_gate --> product_revision: failed checks
  refinement_gate --> ready_for_human_approval: all checks pass
  ready_for_human_approval --> plan_rejected: human rejects
  plan_rejected --> product_revision: correction requested
  ready_for_human_approval --> plan_approved: human approves current hashes
  plan_approved --> [*]
  product_clarification --> cancelled
  product_definition --> blocked
  ux_review --> blocked
  technical_analysis --> blocked
  documentation_analysis --> blocked
```

## 3. Refinement Gate

Gate is a versioned deterministic rule set. Required checks: accepted Product scope and testable criteria; applicable UX review; Developer read-only analysis and affected repo/areas/risks/steps; Documentation impact disposition; dependencies resolved or explicitly accepted as non-blocking; no unresolved blocking questions; required outputs validate; all evidence/approval references pin current `requirementRevision`; GitHub Issue synchronization succeeded or is visibly pending policy decision. Gate result records each check, evidence refs, ruleset version, current requirement hash and pass/fail. A gate pass is not itself human approval.

Human plan approval pins requirement revision/hash, technical plan result, repository base commits, selected repos and execution mode. If any pinned item changes, approval is invalidated before execution and gate reruns as affected. Changes to unrelated notes do not invalidate unless dependency map says relevant; unknown impact invalidates conservatively.

## 4. Execution and validation

Provider result axes remain separate from workflow and approval state. `executionOutcome=succeeded` with `evaluation.decision=changes_requested` is a successful review attempt: the review ticket may complete and a linked corrective ticket is created. `failed`, `timed_out`, or `interrupted` attempts cannot satisfy completion criteria; reconcile/retry or block. A `cancelled` ticket requires cancellation reconciliation. A `blocked` or `needs_human_input` evaluation blocks advancement. Agent `approved` is evidence only; `plan_approved` and other human gates require a separate current human approval record pinned to the required hashes/revisions.

```mermaid
stateDiagram-v2
  [*] --> awaiting_plan_approval
  awaiting_plan_approval --> execution_ready: approved current plan
  execution_ready --> implementing: isolated worktree + execution ticket
  implementing --> implementation_blocked: blocker / interruption
  implementation_blocked --> implementing: recovered and still valid
  implementing --> change_ready: result + artifacts validated
  change_ready --> code_review
  code_review --> developer_correction: changes requested
  developer_correction --> code_review: new diff
  code_review --> po_validation: approved
  po_validation --> developer_correction: acceptance failed
  po_validation --> final_human_review: accepted
  final_human_review --> merge_pending: human approves merge
  final_human_review --> developer_correction: human requests changes
  merge_pending --> completed: external merge observed
  merge_pending --> blocked: merge state uncertain/conflict
  implementing --> cancelled: cancellation reconciled
```

The system may create/update a PR only under a separately approved policy; merge remains human-controlled. Code Review checks the exact current diff and criteria; PO validates delivered behavior against accepted product criteria. Neither substitutes for the other. Final human review precedes user-performed merge. Completion requires observed merged state and required repository/child work complete.

## 5. Refinement loops and limits

Each loop has stable `roundId`, changed requirement IDs, prior finding IDs, semantic fingerprint, ticket count, elapsed time and configured limits. Detect unchanged finding re-emission and cycle repetition; stop automatic dispatch and escalate with alternatives. Limits include maximum automatic rounds, total provider runs, wall time and output budget. Defaults and whether users can raise them are pending. No universal hard-coded round cap is selected here; require a finite configured budget before unattended operation. Human-driven continuation after a limit creates a new budget epoch and audit event.

## 6. Blocking, cancellation, recovery

Blocked workflow records reason, blocking ticket, resolution owner, and resume condition. Cancellation is a durable request that cascades to active provider processes; completion waits for cancellation reconciliation and records partial work. On restart, reload last committed state, reconcile each child process/session and remote GitHub effect, then resume only idempotent safe steps. Never replay an unconfirmed remote write blindly. Reconciliation uncertainty blocks for human action.

## 7. Approval invalidation and event model

Approvals reference immutable subject hashes plus aggregate revisions. Requirement edits, changed repository selection/base commit, changed plan, or changed execution scope invalidate dependent approvals. Invalidation is an appended event, not deletion. Every transition carries actor (`human|orchestrator|system`), event ID, correlation ID, expected revision, timestamp, cause, evidence references and idempotency key. Reject impossible transitions and stale concurrent commands. External events are deduplicated by provider event ID or computed operation key.

## 8. Pending decisions

Approval policy for GitHub Issue creation/updates; whether PR creation requires explicit approval; default loop budgets; stale base commit policy; project status field mapping; multi-repository merge/completion coordination; scope of human acceptance for UX and documentation; recovery semantics when the host exits during signal escalation.
