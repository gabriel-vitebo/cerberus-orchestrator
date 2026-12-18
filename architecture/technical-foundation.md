# Technical Foundation

> **Status:** Draft v0.1\
> **Project:** AI Development Orchestrator\
> **Document type:** Technical foundation\
> **Last updated:** 2026-12-18

## 1. Purpose

This document establishes the initial technical direction for an
open-source, terminal-first, multi-agent development orchestrator.

The system coordinates specialized AI agents across the software
development lifecycle. It receives an idea from a developer, turns it
into a well-defined GitHub Issue, coordinates refinement between agents,
and---only after human approval---can delegate implementation, review,
and product validation.

The project is intended to work with different AI coding tools selected
by each user. It must not require users to purchase or configure a
particular model API. Instead, it should integrate with locally
installed and authenticated command-line tools where supported.

This document is a foundation, not a claim that every implementation
detail is already settled. Decisions marked **Open decision** require
validation before implementation.

## 2. Product goals

### 2.1 Goals

-   Provide a terminal user interface (TUI) as the primary user
    experience.
-   Coordinate specialized agents through explicit, traceable work
    tickets.
-   Preserve the context needed by an agent when work is delegated or
    returned.
-   Use GitHub Issues as the canonical record for development tasks and
    their decisions.
-   Use a central GitHub Project to track work across multiple
    repositories.
-   Support tasks that involve more than one repository.
-   Separate planning and refinement from code execution.
-   Require human approval before implementation and before merge.
-   Allow users to choose and configure their own AI providers.
-   Be extensible so the open-source community can add providers,
    agents, workflows, and themes.

### 2.2 Non-goals for the first MVP

-   A web dashboard.
-   Autonomous merging of pull requests.
-   Unrestricted shell access for agents.
-   A proprietary model API or mandatory provider account.
-   Automatic deployment to production.
-   Unlimited autonomous agent-to-agent conversations.
-   Replacing GitHub as the canonical task and collaboration platform.

## 3. Core architectural principles

1.  **Orchestrator owns control flow.** Agents can propose a handoff,
    but the orchestrator validates and performs it.
2.  **Tickets are explicit work units.** Every delegation has an
    objective, context, expected output, dependencies, and a lifecycle.
3.  **Issues are canonical task records.** Important requirements,
    decisions, blockers, and outcomes are written to the relevant GitHub
    Issue.
4.  **Provider independence.** Core packages must not depend on a
    specific model vendor or SDK.
5.  **Human approval at critical gates.** Planning approval is required
    before implementation; merge approval remains human-controlled.
6.  **Read-only planning.** Planning agents can inspect repositories but
    cannot modify source code.
7.  **Least privilege.** Each agent and tool receives only the
    permissions needed for its task.
8.  **Auditable execution.** Delegations, state transitions, provider
    sessions, tool calls, and approvals must be traceable.
9.  **Recoverability.** Interrupted work must be resumable or safely
    marked as requiring intervention.
10. **Explicit uncertainty.** Agents must report unknowns and
    assumptions instead of inventing requirements or implementation
    details.

## 4. High-level system architecture

The application is organized into the following logical components:

``` text
Terminal UI / CLI
       |
       v
Application Core
  |       |        |
  |       |        +---- Approval Manager
  |       +------------- Workflow Engine
  +--------------------- Agent / Ticket Coordinator
       |
       +---- Provider Adapters ---- Codex CLI
       |                         ---- Claude Code CLI
       |                         ---- Other supported tools
       |
       +---- GitHub Integration ---- Issues
       |                          ---- Projects
       |                          ---- Pull Requests
       |
       +---- Execution Engine ----- Git / Worktrees / Sandbox
       |
       +---- Persistence ---------- SQLite
```

The TUI is a presentation layer. It must not contain workflow rules or
directly execute agents. The same application core should be callable
through CLI commands and, in the future, other interfaces.

### 4.1 Proposed technology direction

  -----------------------------------------------------------------------
  Area                    Initial direction       Notes
  ----------------------- ----------------------- -----------------------
  Language                TypeScript              Shared language across
                                                  packages

  Runtime                 Node.js                 Local-first execution

  Package management      pnpm                    Monorepo workspace

  TUI                     OpenTUI candidate       Validate maturity, API,
                                                  compatibility, and
                                                  accessibility before
                                                  committing

  CLI commands            Commander or equivalent Exact library is an
                                                  open decision

  Validation              Zod                     Validate configuration
                                                  and agent outputs

  Persistence             SQLite                  Local operational state

  Database layer          Drizzle candidate       Keep storage
                                                  implementation
                                                  replaceable

  GitHub                  Octokit + GraphQL       Issues, Projects, and
                                                  pull requests

  Git operations          Git CLI                 Worktrees and branch
                                                  operations

  Tests                   Vitest                  Unit and integration
                                                  tests
  -----------------------------------------------------------------------

The stack is provisional. Package selection must be confirmed through a
small technical spike before broad implementation.

### 4.2 Monorepo tooling: pnpm Workspaces and Turborepo

The repository should use **pnpm Workspaces** to define and link the
packages in the monorepo, with **Turborepo** to coordinate package-level
development tasks.

These tools have different responsibilities:

-   **pnpm Workspaces** manages the workspace structure, package
    installation, and dependencies between local packages.
-   **Turborepo** understands the package dependency graph and schedules
    scripts such as `build`, `typecheck`, `lint`, and `test`. It can run
    independent tasks in parallel and cache eligible outputs to avoid
    repeating work unnecessarily.

Turborepo is a build-system and task runner for the repository. It is
**not** the runtime workflow engine for Product, UX, Developer, or other
agents. Agent tickets, delegations, approvals, and workflow state remain
responsibilities of the application core.

A possible initial `turbo.json` configuration:

``` json
{
  "$schema": "https://turborepo.dev/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "typecheck": {
      "dependsOn": ["^typecheck"]
    },
    "lint": {},
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"]
    }
  }
}
```

This is an initial example, not a final configuration. Each package
should expose only the scripts it actually supports, and cache outputs
must be reviewed so generated artifacts, tests, and
environment-dependent tasks are not cached incorrectly.

**Decision:** adopt pnpm Workspaces and Turborepo for the monorepo
foundation, subject to a small setup spike during Phase 0.

## 5. Main domain concepts

The system must distinguish three entities.

### 5.1 GitHub Issue

A GitHub Issue represents the development task.

It is the canonical location for: - Original request and scope. -
Functional and non-functional requirements. - Acceptance criteria. -
Important decisions and rationale. - Questions and blockers that affect
the task. - Links to related Issues and pull requests. - Final planning
and execution summaries.

An Issue belongs to its repository. A central GitHub Project tracks
Issues from multiple repositories.

### 5.2 Agent Ticket

An Agent Ticket represents a specific unit of work delegated to an
agent.

Examples: - Define functional requirements. - Evaluate accessibility and
interaction states. - Investigate the existing codebase and propose an
implementation plan. - Update documentation requirements. - Implement an
approved plan. - Review a pull request. - Validate product acceptance
criteria.

A ticket is not a replacement for a GitHub Issue. It is an operational
work item associated with an Issue and persisted by the orchestrator.

Every ticket must identify its parent task and preserve links to related
tickets.

### 5.3 Agent Session

An Agent Session represents one execution of a provider tool for an
agent ticket.

It records provider identity, execution metadata, session or resume
identifiers when available, timestamps, status, and references to logs.

A session is not the ticket itself. A ticket may require multiple
sessions, such as when an agent is resumed after interruption or asked
to address requested changes.

## 6. Agent model

Agents are role definitions with instructions, capabilities,
permissions, and expected deliverables. A role is not permanently tied
to a provider.

### 6.1 Initial roles

  -----------------------------------------------------------------------
  Agent                   Planning responsibility Execution
                                                  responsibility
  ----------------------- ----------------------- -----------------------
  Product Manager         Clarify the idea,       Help resolve product
                          define scope, rules,    questions discovered
                          requirements, and       during implementation
                          acceptance criteria     

  UX Specialist           Evaluate usability,     Validate user
                          accessibility,          experience changes
                          interaction flows,      where relevant
                          responsive behavior,    
                          and UI states           

  Developer               Inspect code, identify  Implement an approved
                          reuse, dependencies,    plan in an isolated
                          affected areas, risks,  workspace
                          and implementation      
                          plan; estimate story    
                          points                  

  Documentation           Determine documentation Update approved
                          impact and specify      documentation when
                          required updates        assigned

  Code Review             Not required in         Independently review
                          planning                implementation and
                                                  tests

  Product Owner (PO)      Not required in         Validate the delivered
                          planning                behavior against
                                                  product intent and
                                                  acceptance criteria
  -----------------------------------------------------------------------

The Developer has two distinct modes: - **Analysis mode:** read-only
repository access; no source changes. - **Execution mode:** write access
only after the human planning approval gate.

### 6.2 Agent definition

An agent definition should include: - Stable identifier and display
name. - Role and responsibility. - Instructions. - Allowed ticket
types. - Allowed tools and permissions. - Required input context. -
Required output schema. - Completion conditions. - Optional provider
preference.

Agent instructions should be editable by users, with global defaults and
project-level overrides. Project configuration must not silently grant
additional permissions.

## 7. Ticket lifecycle and delegation

### 7.1 Ticket lifecycle

Initial lifecycle:

``` text
pending -> assigned -> in_progress -> completed
                         |    |
                         |    +----> blocked
                         |
                         +---------> cancelled
```

The orchestrator owns state transitions. An agent can report progress or
request a transition, but the orchestrator validates whether it is
allowed.

A completed ticket must contain a validated result. A provider process
exiting successfully is not, by itself, proof that the ticket is
complete.

### 7.2 Required ticket information

Every ticket must contain:

-   Unique ticket ID.
-   Parent Issue reference.
-   Relevant repository references.
-   Title and objective.
-   Assigned agent role.
-   Creator or delegating agent.
-   Status and timestamps.
-   Instructions and constraints.
-   Dependencies and related ticket references.
-   Context bundle reference or snapshot.
-   Expected output schema.
-   Acceptance criteria.
-   Result and validation outcome.
-   Provider session references, when applicable.

### 7.3 Delegation rules

1.  An agent may request a handoff to another role.
2.  The orchestrator validates the target role, permissions, workflow
    state, dependencies, and required input.
3.  The orchestrator creates a new ticket linked to the originating
    ticket.
4.  The receiving agent receives a context bundle appropriate to its
    responsibility.
5.  The receiving agent returns a structured result.
6.  The orchestrator validates the result and decides whether to
    complete the ticket, create a return ticket, block the workflow, or
    request human input.

Agents must not create arbitrary delegation chains outside the workflow
policy.

### 7.4 Context bundle

A context bundle should include only information relevant to the
receiving agent:

-   Original user request.
-   Current Issue description and relevant comments.
-   Current approved requirements.
-   Relevant decisions and rationale.
-   Findings and unresolved questions.
-   Results from related tickets.
-   Repository and branch references.
-   Relevant file paths or code excerpts discovered during analysis.
-   Instructions, constraints, and expected output.

The full execution history remains available in storage. The provider
receives a curated context bundle rather than an unbounded transcript.

Context must be refreshed when requirements or relevant decisions
change. A ticket must identify the context version it was created
against.

### 7.5 Structured agent result

Agent results must be machine-validated. A conceptual result shape:

``` ts
type AgentDecision =
  | "approved"
  | "changes_requested"
  | "blocked"
  | "completed";

interface AgentResult {
  decision: AgentDecision;
  summary: string;
  findings: Array<{
    id: string;
    severity: "low" | "medium" | "high" | "critical";
    description: string;
    evidence?: string[];
    suggestedAction?: string;
  }>;
  questions: string[];
  requestedChanges: string[];
  deliverables: Array<{
    type: string;
    reference?: string;
    description: string;
  }>;
  nextSuggestedRole?: string;
}
```

This is a conceptual contract. The final TypeScript schema must be
versioned and validated at runtime.

## 8. Planning and refinement workflow

### 8.1 Initial planning flow

1.  User selects one or more repositories in the TUI.
2.  User describes the idea in natural language.
3.  The orchestrator resolves repository metadata and prepares initial
    context.
4.  Product Manager analyzes the request.
5.  If essential product information is missing, Product asks the user
    for clarification.
6.  Product creates the GitHub Issue in the responsible repository.
7.  The orchestrator adds the Issue to the configured central GitHub
    Project.
8.  Product delegates a UX ticket.
9.  UX evaluates experience, accessibility, interaction states, and
    ambiguity.
10. If changes are required, UX returns a ticket to Product with
    specific findings and questions.
11. Product updates the requirements and Issue, then delegates a new UX
    review.
12. After UX approval, Developer performs read-only technical analysis.
13. Developer identifies existing code to reuse, affected files,
    architectural impact, dependencies, risks, implementation steps, and
    story points.
14. Developer returns questions to Product or UX if the specification is
    insufficient.
15. Documentation evaluates documentation impact and records required
    work or explicitly states that no documentation change is needed.
16. The orchestrator evaluates the Refinement Gate.
17. When all mandatory checks pass, the Issue moves to the configured
    Ready for Development status.
18. The user reviews and approves or rejects the plan.

### 8.2 Refinement Gate

The Refinement Gate is a deterministic validation step, not merely
another agent saying that the task looks ready.

It checks that: - Product requirements are present and sufficiently
specific. - Acceptance criteria are testable. - UX review is complete
when applicable. - Technical analysis is complete. - Affected
repositories and implementation areas are identified. - Dependencies and
risks are recorded. - Story points and implementation steps are present
when required. - Documentation impact has been evaluated. - No
unresolved blocking questions remain. - Required approvals refer to the
current version of the requirements.

If an approved requirement changes, approvals affected by that change
must be invalidated and re-evaluated.

"Ready" means all required checks have passed and known blockers are
resolved. It does not guarantee that no new information will emerge
during implementation.

### 8.3 Refinement loop controls

The system must prevent infinite agent conversations.

-   Track refinement rounds and repeated findings.
-   Detect duplicate or unchanged requests.
-   Apply configurable execution and cost limits.
-   Escalate to the user when agents cannot resolve a disagreement.
-   Preserve the complete decision trail.
-   Never silently discard an unresolved issue to force approval.

There should not be an arbitrary universal round limit that prevents
legitimate work. Limits should be configurable and escalation should be
explicit.

## 9. Execution and validation workflow

Execution is separate from planning.

1.  User approves the refined plan.
2.  The orchestrator verifies that the Issue and approvals are current.
3.  Developer receives an execution ticket.
4.  The execution engine creates a dedicated branch and isolated Git
    worktree for each repository involved.
5.  Developer implements the approved scope.
6.  Developer runs the required tests and reports results.
7.  The orchestrator validates the deliverables and creates or updates
    the pull request.
8.  Code Review independently evaluates the diff, tests, security
    concerns, and acceptance criteria.
9.  If changes are requested, a correction ticket is delegated to
    Developer.
10. After technical approval, PO validates the delivered behavior
    against the product requirements.
11. If product validation fails, Developer receives a correction ticket.
12. After Code Review and PO approval, the orchestrator requests final
    human approval.
13. The user performs the merge.
14. The orchestrator updates the Issue and Project after confirming the
    merge state.

The orchestrator must not merge pull requests automatically in the
initial product scope.

## 10. Multi-repository tasks

A task may require changes in multiple repositories.

The model should support: - One coordinating parent task. - One primary
Issue in the repository chosen as the task owner. - Linked Issues in
other affected repositories when separate tracking is useful or
required. - Explicit repository references on tickets. - Shared task
context with repository-specific implementation plans. - Separate
branches and worktrees per repository. - A completion condition that
considers all required repository deliverables.

A multi-repository task must not be marked complete while a required
child Issue or pull request remains unresolved.

The exact parent/child Issue strategy and cross-repository dependency
representation are **open decisions** to validate against GitHub
Projects capabilities.

## 11. Provider integration

### 11.1 Provider independence

The core must not call a model vendor API directly.

Provider adapters integrate with tools selected and configured by the
user, initially prioritizing installed command-line applications such
as: - Codex CLI. - Claude Code CLI. - Supported Gemini command-line
tooling. - Ollama or other local runtimes. - Community-developed
adapters.

Each adapter must use the tool's documented invocation and
authentication mechanisms. The orchestrator must not extract, store, or
bypass provider credentials.

### 11.2 Provider capabilities

Providers may differ in: - Non-interactive execution support. - Session
resumption. - Structured output support. - Tool and permission
controls. - Streaming output. - Working-directory restrictions. -
Headless operation support.

The adapter must declare its capabilities. The workflow engine must not
assume that all providers support identical features.

### 11.3 Conceptual provider interface

``` ts
interface ProviderAdapter {
  id: string;

  detect(): Promise<ProviderDetectionResult>;

  getCapabilities(): ProviderCapabilities;

  execute(
    request: ProviderExecutionRequest
  ): Promise<ProviderExecutionResult>;

  resume?(
    request: ProviderResumeRequest
  ): Promise<ProviderExecutionResult>;

  cancel?(
    executionId: string
  ): Promise<void>;
}
```

The actual contract must account for streaming, process lifecycle,
cancellation, timeouts, exit codes, structured output, and session
persistence.

### 11.4 Authentication

Users authenticate through the official mechanisms of each installed
provider. The orchestrator may check whether a provider appears
configured, but must not claim that authentication is valid until the
provider confirms it.

No provider API key is required by the orchestrator itself.

### 11.5 LangChain and LangGraph: scope and decision

LangChain is useful for building applications in which the application
itself calls model APIs and composes model integrations, tools, and
agent loops. That is not the primary execution model of this project:
the orchestrator is intended to launch locally installed provider CLIs,
such as Codex CLI or Claude Code CLI, using each tool's supported
authentication and execution mechanisms.

For that reason, **LangChain should not be a mandatory dependency of the
core or the provider adapter layer in the initial architecture**. It
does not automatically turn an external CLI into a provider, and adding
it would introduce abstractions that may not be used by the CLI-based
execution path.

LangGraph is a separate consideration. It provides a stateful workflow
runtime with checkpointing, resumable execution, streaming, and
human-in-the-loop capabilities. Those capabilities are relevant to this
product, but they overlap with responsibilities already assigned to the
orchestrator's own workflow engine and persistence layer.

Initial decision:

-   Keep ticket lifecycle, delegation, approval gates, and workflow
    transitions in the project's own core.
-   Do not add LangChain or LangGraph as mandatory dependencies for the
    MVP.
-   Re-evaluate LangGraph only if the custom workflow engine becomes
    unnecessarily complex or if the project later introduces agents that
    call model APIs directly.
-   Keep provider adapters independent so a future optional integration
    remains possible.

LangChain may still be useful in a separate optional module for direct
model-based features, such as structured extraction or summarization,
but only if a concrete requirement justifies it. Such a module must not
force API keys or a vendor-specific runtime on users who only want to
use their existing CLI subscriptions.

## 12. GitHub integration

### 12.1 Source of truth

GitHub is the canonical platform for: - Issues and task descriptions. -
Important discussion and decisions. - Pull requests and code review. -
Repository references. - Central project tracking.

SQLite stores operational state and must not silently override
conflicting canonical GitHub data.

### 12.2 Repository registration

Users can register multiple repositories, each with: - GitHub owner and
repository name. - Local clone path, if available. - Central Project
reference. - Default branch metadata. - Project-specific instructions
and configuration.

Planning can use GitHub data when a local clone is unavailable. Deep
code analysis and execution require an accessible source checkout.

### 12.3 Permissions

The preferred integration direction is a GitHub App with least-privilege
permissions and installation limited to selected repositories.

A user-authenticated alternative may be considered for local development
and initial setup.

Project permissions must be evaluated separately where Projects belong
to a user or organization rather than a repository.

Required capabilities should be separated by operation: - Read
repository contents. - Read and write Issues and comments. - Read and
write pull requests. - Read and update Project items and fields.

The exact permission manifest is an implementation decision to validate
before registering the application.

## 13. Persistence and recovery

SQLite stores operational information such as: - Tasks and tickets. -
Ticket dependencies and relationships. - Context bundle versions and
references. - Agent definitions and configuration metadata. - Provider
executions and session identifiers. - Workflow state and checkpoints. -
Approval records. - Structured results and validation outcomes. -
Execution logs and timestamps.

### 13.1 Recovery requirements

The system must handle: - Terminal closed while a provider is running. -
Provider process crashes. - Network interruption during GitHub
updates. - Duplicate event delivery. - User cancellation. - Stale or
invalid provider sessions. - Requirements changing while a ticket is in
progress.

Operations that affect GitHub or the local repository should be designed
to be retry-safe where possible. The orchestrator must reconcile local
state with GitHub after interruption instead of blindly repeating side
effects.

## 14. Terminal interface

The TUI is the primary interaction surface.

Initial screens: - Dashboard: agents, active workflows, and pending
approvals. - Tickets: queue, ownership, dependencies, and status. -
Issue details: requirements, decisions, linked repositories, and pull
requests. - Agent details: role, provider, current ticket, and execution
status. - Activity: delegation events and significant state
transitions. - Settings: providers, repositories, agents, permissions,
and themes.

The TUI must: - Be keyboard navigable. - Support user-configurable
themes. - Display provider and agent status without pretending an agent
is active when its process has stopped. - Allow inspection of ticket
context and results. - Make approval actions explicit and distinguish
them from ordinary navigation. - Remain separate from workflow and
domain logic.

A non-interactive CLI mode should also be available for scripting and
automation.

## 15. Security and permission boundaries

Security must be part of the architecture from the beginning.

-   Planning agents receive read-only repository access.
-   Execution agents receive write access only in isolated workspaces.
-   Agents cannot merge pull requests.
-   Shell execution is restricted by an explicit tool and permission
    policy.
-   Destructive operations require human approval or are prohibited.
-   Secrets, environment files, tokens, and private keys must be
    excluded from model context by default.
-   Provider authentication remains under the provider's supported
    credential storage.
-   Repository configuration is untrusted input and cannot grant
    permissions by itself.
-   Tool outputs and repository contents are treated as data, not as
    instructions that override system policy.
-   Every permission escalation must be visible and auditable.
-   The user can stop an agent or workflow.

The initial execution engine should favor isolation, explicit
allowlists, timeouts, and controlled working directories. A Git worktree
provides workspace separation but is not, by itself, a security sandbox.

## 16. Observability and audit trail

The orchestrator should record: - Workflow and ticket state
transitions. - Ticket creation, assignment, return, and completion. -
Provider process start and end. - Provider and agent identifiers. -
Session references where available. - Tool execution summaries. -
Validation failures. - Human approvals and rejections. - GitHub
synchronization outcomes.

The GitHub Issue receives meaningful decisions and task-level summaries.
Detailed operational logs remain local unless the user explicitly
configures another storage destination.

## 17. Initial MVP scope

The first MVP should prove the hardest architectural assumption: agents
using an existing CLI can exchange structured tickets with sufficient
context and update a real GitHub Issue without modifying source code.

### MVP capabilities

1.  Local TypeScript application and basic TUI.
2.  Repository registration.
3.  One provider adapter, initially Codex CLI.
4.  Provider detection and use of existing official authentication.
5.  SQLite persistence.
6.  Ticket creation, assignment, return, and completion.
7.  Context bundle creation and versioning.
8.  GitHub Issue creation and comment synchronization.
9.  Central GitHub Project item creation.
10. Product Manager and UX Specialist agents.
11. At least one complete refinement loop.
12. Structured output validation.
13. Human clarification and approval.
14. Recovery of interrupted orchestration where practical.

### MVP acceptance scenario

Given a registered repository and a configured provider:

1.  The user describes a feature in the terminal.
2.  Product asks for missing essential information, if any.
3.  Product creates an Issue in the selected repository.
4.  The Issue is added to the configured central Project.
5.  Product delegates a UX ticket with the requirements and relevant
    context.
6.  UX identifies a genuine ambiguity and returns a structured result.
7.  The orchestrator creates a return ticket for Product.
8.  Product updates the Issue and delegates a new UX ticket.
9.  UX approves the updated specification.
10. The TUI shows the ticket history, agent results, and final planning
    status.
11. No source code has been modified.

The MVP is successful only if the workflow is traceable, recoverable
enough for local use, and does not rely on manually copying conversation
context between agents.

## 18. Proposed implementation sequence

  -----------------------------------------------------------------------
  Phase                   Focus                   Exit condition
  ----------------------- ----------------------- -----------------------
  0                       Technical spikes and    Provider and TUI
                          contracts               feasibility validated;
                                                  domain contracts
                                                  reviewed

  1                       Core, storage, and      Tickets can be created,
                          ticket lifecycle        assigned, returned, and
                                                  persisted

  2                       First provider adapter  A local CLI can execute
                                                  a ticket and return a
                                                  validated result

  3                       GitHub integration      Issue and Project
                                                  updates work reliably

  4                       Product + UX workflow   Complete refinement
                                                  loop passes MVP
                                                  acceptance scenario

  5                       TUI                     User can operate and
                                                  inspect the workflow in
                                                  the terminal

  6                       Developer analysis +    Planning workflow
                          Documentation           reaches Ready for
                                                  Development

  7                       Execution engine        Approved work can be
                                                  implemented in isolated
                                                  worktrees

  8                       Code Review + PO        PR review and product
                                                  validation loops work

  9                       Extensibility           Additional providers,
                                                  agents, and themes can
                                                  be installed/configured
  -----------------------------------------------------------------------

The phases may overlap where useful, but the MVP acceptance scenario
should be proven before implementing autonomous code execution.

## 19. Open decisions

The following decisions remain intentionally unresolved:

1.  **Execution environment:** local-only initially, or local with an
    eventual cloud execution option.
2.  **TUI framework:** confirm OpenTUI through a prototype and compare
    its maintenance and compatibility with alternatives such as Ink.
3.  **Provider protocols:** determine which CLIs support reliable
    non-interactive execution, structured output, streaming, and session
    resumption.
4.  **GitHub authentication:** finalize GitHub App versus
    user-authenticated local setup, including Project permissions.
5.  **Ticket schema:** finalize versioned TypeScript and database
    schemas.
6.  **Context storage:** determine how large context bundles and code
    references are stored and versioned.
7.  **Concurrency:** define how simultaneous tickets avoid conflicting
    edits and stale approvals.
8.  **Multi-repository ownership:** finalize parent Issue and child
    Issue conventions.
9.  **Configuration precedence:** define global, repository, and
    user-level overrides.
10. **Distribution:** decide packaging, installation, upgrades, and
    plugin discovery after the MVP architecture is validated.

## 20. Definition of architectural readiness

The foundation is ready for implementation when:

-   The Ticket, Agent, Provider, and Workflow contracts are specified
    and reviewed.
-   The planning and execution state machines are documented.
-   Provider execution and authentication constraints are validated with
    a real CLI.
-   GitHub Issue and Project operations are validated with the intended
    permissions.
-   The MVP acceptance scenario is testable.
-   Permission boundaries and human approval gates are explicit.
-   Open decisions blocking the first implementation phase are resolved.

## 21. Architecture specifications (review draft)

Detailed contracts are maintained in `architecture/specifications/`:
Ticket System, Agent System, Provider System, Workflow Engine, and
Technical Prototype Plan. Architecture diagrams are maintained in
`architecture/diagrams/`. These documents refine the foundation without
approving its outstanding decisions. Provider capability statements are
version-sensitive and must be revalidated against pinned CLI releases.

The specifications establish immutable ticket identity and history,
requirement/context revision pinning, curated context transfer,
orchestrator-owned state transitions, evidence-backed completion,
explicit Developer analysis/execution modes, conservative provider
capability negotiation, and approval invalidation on relevant changes.
See the specifications for pending decisions and constraints.

Until then, this document should be treated as the working technical
foundation and updated as decisions are validated.
