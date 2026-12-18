# Ticket System Specification

**Status:** Architectural specification v1.0 (review required)  
**Scope:** Operational work records; GitHub Issues remain canonical task records.

## 1. Decisions and invariants

1. An `AgentTicket` is an immutable-identity, versioned work unit. It never replaces a GitHub Issue.
2. The orchestrator alone commits state transitions. Agents return proposals and evidence.
3. Every ticket pins the exact requirement revision and context manifest used at dispatch. A ticket cannot be silently rebased onto newer requirements.
4. A provider exit code is transport evidence, not a completion decision. Completion requires a valid `AgentResult` and satisfied ticket criteria.
5. Operational history is append-only. Corrections supersede records; they do not erase them.
6. Context sent to a provider is a curated, deterministic projection of versioned facts, not a transcript dump.

## 2. Identifiers and relationships

Use opaque UUIDv7 identifiers for `taskId`, `ticketId`, `sessionId`, `contextSnapshotId`, `resultId`, `approvalId`, and `eventId`; preserve external GitHub node IDs and repository coordinates separately. Use monotonic integer `revision` per task requirement set and per ticket aggregate. IDs are never reused.

Relationships: one `Task` has one primary `GitHubIssueRef`, zero or more linked issue/repository references, many tickets, requirement revisions and context snapshots. A ticket has one task, optional parent ticket, zero or more child/return tickets, dependencies and sessions, one current assignment, and zero or more superseding ticket IDs. A return is a new ticket with `returnOfTicketId`; it does not reopen or overwrite the prior ticket.

## 3. AgentTicket contract (versioned JSON)

```ts
interface AgentTicket {
  schemaVersion: "1.0";
  ticketId: string; taskId: string; revision: number;
  parentTicketId?: string; returnOfTicketId?: string;
  kind: "clarification"|"product_definition"|"ux_review"|"technical_analysis"|
    "documentation_analysis"|"implementation"|"code_review"|"product_validation";
  title: string; objective: string;
  createdBy: {type:"human"|"orchestrator"|"agent"; id:string};
  assignment: {role: AgentRole; agentDefinitionVersion: string; providerPreference?: string};
  status: TicketStatus; priority?: "low"|"normal"|"high"|"urgent";
  issueRefs: GitHubIssueRef[]; repositories: RepositoryRef[];
  requirementRevision: number; contextSnapshotId: string; contextManifestHash: string;
  constraints: string[]; acceptanceCriteria: AcceptanceCriterion[];
  expectedOutput: {schemaId:string; schemaVersion:string; requiredSections:string[]};
  dependencies: Array<{ticketId:string; condition:"completed"|"approved"|"artifact_available"}>;
  delegation?: {requestedByTicketId:string; requestedRole:AgentRole; rationale:string};
  resultRef?: string; sessionIds: string[]; supersedesTicketIds: string[];
  createdAt: string; updatedAt: string; startedAt?: string; completedAt?: string;
  cancellation?: {requestedAt:string; requestedBy:string; reason:string; outcome?:string};
}
type TicketStatus = "pending"|"assigned"|"in_progress"|"blocked"|"completed"|"cancelled";
```

`AcceptanceCriterion` carries stable `criterionId`, human-readable `statement`, `verification` (`agent_report`, `artifact_reference`, `human_decision`, or `deterministic_check`), and `required`. Repositories include stable repo ID, `owner/name`, local path reference (never copied into remote records without consent), and optional base commit. GitHub references include host, owner, repo, issue number and node ID when known.

The schema is a wire contract, not a finalized database schema. Unknown schema versions are rejected or quarantined, never interpreted permissively.

## 4. Lifecycle and allowed transitions

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> assigned: assign
  pending --> cancelled: cancel
  assigned --> in_progress: start
  assigned --> blocked: prerequisite unavailable
  assigned --> cancelled: cancel
  in_progress --> completed: valid result + criteria pass
  in_progress --> blocked: blocker / human input / retry exhausted
  in_progress --> cancelled: cancellation reconciled
  blocked --> assigned: unblock and reassign
  blocked --> in_progress: resume same assignment
  blocked --> cancelled: cancel
  completed --> [*]
  cancelled --> [*]
```

Terminal tickets are immutable. Corrections, new requirements, or a rejected result create a linked ticket. A workflow may mark a completed ticket stale, but must preserve its historical terminal state and record a new rework ticket. State change is an atomic transaction that appends a `TicketTransition` with actor, prior/new status, reason, command/idempotency key, timestamp, and expected aggregate revision. Stale revision conflicts are rejected.

## 5. Operations

- **Create:** orchestrator validates issue/repository refs, objective, role, criteria, schema, dependency graph, current requirement revision and context snapshot before persisting `pending`.
- **Assign/delegate:** validate workflow permits target role, role can accept `kind`, permissions are sufficient, dependencies are met and context is built. Create child ticket and relationship atomically; only then dispatch.
- **Return:** agent emits a structured result with `decision=changes_requested` or `blocked`; orchestrator validates it, completes the work ticket with its result, and creates a new ticket for the target role when policy allows. `returnOfTicketId` and `parentTicketId` point to prior work. A return is not a provider session continuation.
- **Complete:** require matching `requirementRevision`, valid result schema, all required criteria evidence, no unresolved blocking questions, and successful domain checks. Persist result before transition.
- **Cancel:** record request first; signal provider if running; wait for termination/reconciliation. Status becomes `cancelled` only after known process outcome or an explicit `cancelled_pending_reconciliation` operational marker (the latter is an execution state, not a new ticket status). Partial output is retained and cannot count as completion.
- **Block:** require reason, blocker type, evidence, and resolution owner or required human input. Unblocking records a new event and rechecks dependencies and revision validity.

Agents may request delegation with target role, objective, rationale, input artifacts, expected output, and criteria. The request itself cannot mutate state. The orchestrator rejects unknown roles, cycles, unauthorized write modes, unmet dependencies, excessive fan-out, stale requirement versions, or workflow-incompatible transitions with a machine-readable rejection and user-visible explanation.

## 6. Context transfer and versioning

Every context snapshot contains a manifest: source IDs and versions, included fact IDs, excluded categories, hashes, creation time, token/byte estimates, and builder version. Snapshot payload has bounded sections: (a) task intent and current requirements, (b) accepted decisions with rationale and author, (c) only findings relevant to this ticket, (d) unresolved questions, (e) dependency result summaries and artifact links, (f) repo/commit/path evidence, (g) constraints and output contract. No raw chain-of-thought or full provider transcript is included.

Facts use stable IDs and typed status `proposed|accepted|rejected|superseded`; accepted facts include decision provenance and requirement revision. A requirement edit creates revision `n+1`, a change record and impact map. Snapshots remain immutable. Before dispatch and before approval, check that referenced revision remains current; if not, mark dispatch stale and rebuild or request human review.

### Return example: Product → UX → Product → Developer

Task `TASK-01` / GitHub `acme/app#42`, requirements revision 1:

1. Product ticket `T-P1` creates accepted facts `F-1` (users can save a draft), `F-2` (draft is private), and criteria `AC-1` (draft survives reload). It delegates `T-U1` to UX with snapshot `CTX-U1`: original intent, these accepted facts, current screen evidence, and questions relevant to interaction/accessibility. It does not include the Product conversation transcript.
2. UX returns result `R-U1`, `changes_requested`, finding `UX-7`: no stated behavior for an expired session; evidence points to `AC-1`. It requests a Product decision, not a broad discussion. Orchestrator completes `T-U1` and creates return `T-P2` (`returnOfTicketId=T-U1`) with snapshot `CTX-P2` containing `F-1/F-2`, `AC-1`, `UX-7`, the exact evidence, and only related unresolved question. Earlier UX notes already resolved are absent.
3. Product decides that drafts remain local until reauthentication, adds `F-3` and `AC-2`, increments requirements to revision 2, updates the Issue with decision and rationale, and creates UX re-review `T-U2`. `CTX-U2` is rebuilt from current accepted facts plus only UX-7 disposition and changed behavior. UX approves; orchestrator records approval against requirement revision 2 and context hash.
4. Developer analysis ticket receives revision 2, approved criteria, relevant UX findings, repository/commit facts, and explicit read-only permission. No chat transcript is sent. Result links affected paths and plan. Workflow can evaluate Refinement Gate.

This preserves decisions through fact IDs, provenance, revision history and links, while minimizing repeated conversation. The full transcript, if retained under the chosen retention policy, is an audit artifact and never a default prompt source.

## 7. Dependencies, result, errors

Dependencies form a directed acyclic graph. Reject self-reference and cycles transactionally. A dependency condition must be explicit; `completed` does not imply `approved`. Dependency invalidation propagates to downstream readiness without rewriting historical results.

`AgentResult` requires `schemaVersion`, `resultId`, `ticketId`, `requirementRevision`, `contextSnapshotId`, `executionOutcome` (`succeeded|failed|cancelled|timed_out|interrupted`) and `evaluation.decision` (`approved|changes_requested|blocked|needs_human_input|not_applicable`) with rationale, concise summary, criterion evidence, findings (stable ID/severity/evidence/action), assumptions, questions, deliverables (`type`, URI or local artifact reference, digest), delegation requests, and reported limitations. These fields and `TicketStatus` are independent axes. A valid UX review with `executionOutcome=succeeded` and `evaluation.decision=changes_requested` can complete the UX ticket and create a linked Product return ticket. Failed, timed-out or interrupted execution is not success evidence; cancellation becomes `cancelled` only after process reconciliation. A `blocked` or `needs_human_input` evaluation requires a blocked workflow/ticket outcome. Agent `approved` is a recommendation, never human approval; human approval is a separate immutable record bound to scope, hash, requirement revision and human actor. Only the Workflow Engine can satisfy approval gates from that record. Provider output is parsed as untrusted input; validation errors create a failed attempt event, not a completed ticket. Store raw provider output separately with restricted access/retention; redact secrets before logs/context. Distinguish spawn failure, authentication failure, timeout, user cancellation, signal termination, malformed output, schema rejection, provider error, GitHub sync conflict, and local persistence failure. Retry only transient errors with bounded policy and idempotency keys; never repeat an external side effect without reconciliation.

## 8. Persistence, recovery, audit

SQLite is the proposed local operational store. Use transactional writes for ticket+transition+outbox event; store event sequence and schema version. Exact journal mode, encryption-at-rest strategy, backup policy, and retention remain pending decisions. Recovery scans nonterminal tickets and provider sessions, reconciles process liveness and GitHub observations, then resumes only if provider capability and pinned context are valid; otherwise mark blocked for intervention. Do not infer success from a missing process.

Append-only audit events include actor, action, entity/revision, timestamp, correlation ID, idempotency key, old/new state, reason, and source reference. Secrets and unnecessary prompt contents are excluded. GitHub updates use an outbox/reconciliation pattern: local intent is durable, remote mutation is idempotent where possible, observed remote ID/version is recorded, and conflicts are surfaced rather than overwritten.

## 9. Open decisions retained

Pending: durable context payload storage and size limits; transcript retention and redaction rules; multi-repository parent/child Issue convention; concurrency policy for simultaneous requirement edits; SQLite encryption/backup; exact public wire schema and migration policy. These specifications define safe defaults but do not approve those unresolved product choices.
