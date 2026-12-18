# Phase 1 Report — Core Foundation & Provider Integration

**Date:** 2026-12-18  
**Status:** functional local foundation; real Codex turn blocked pending human approval of the disposable CLI trust prompt. Phase is not fully validated.

## Structure and decisions

```text
apps/cli/                 Commander CLI
packages/contracts/       Versioned TypeScript + Zod contracts
packages/core/             Ticket domain and orchestration of one attempt
packages/providers/        Neutral adapter contract, Fake Provider, Codex detection stub
packages/storage/          Local SQLite schema and connection
architecture/              Specifications and reports
experiments/                Preserved Phase 0 OpenTUI and Codex spikes
```

Node.js 24.x is the supported runtime for Core/CLI/storage/providers (`.nvmrc` pins the validated 24.22.1); pnpm 10.28.0 is pinned in `packageManager`. This avoids making the whole product inherit the OpenTUI experiment's Node >=26.4.0 and native FFI requirements. The approved TUI remains unchanged in `experiments/terminal-ui` and is not imported by production packages. No `apps/tui` shell or empty config package was added.

SQLite uses Node 24's built-in `node:sqlite` synchronous API. Drizzle was evaluated: the selected built-in driver has no Drizzle adapter in the pinned Drizzle release; the available `better-sqlite3` route requires native build scripts, complicates reproducible installation, and is not needed for this small local schema. Explicit SQL is kept behind the storage boundary and transactions use `BEGIN IMMEDIATE`/`COMMIT`/`ROLLBACK`. Schema version 1 is initialized idempotently at store open. Node reports the built-in SQLite API as experimental in this Node release; this is a runtime limitation to monitor. WAL mode and foreign keys are enabled. Credentials are never stored.

## Implemented

- pnpm workspace, Turborepo, shared TypeScript, ESLint, Prettier, Vitest, exact dependency versions and committed lockfile.
- Zod contracts for ticket, agent definition/configuration, structured result, execution attempt/outcome, evaluation decision, context, provider capabilities/request/result, usage snapshot and human approval.
- Ticket creation with UUID identity, Product agent/config association, references/dependencies/context hash, guarded state transitions, optimistic revision check, persisted attempts/results/usage/events, and rejection of re-running terminal tickets.
- SQLite records for agents/configurations, tickets, attempts, structured results, usage and append-only events. Reopening a file-backed DB recovers completed ticket and result.
- Neutral `ProviderAdapter`, deterministic Fake Provider and explicit `--confirm` requirement for dispatch. Provider failures and malformed output do not complete a ticket. Fake results are labeled synthetic.
- Commander CLI: help/version, doctor, provider listing and ticket create/list/show/run. Doctor does not reveal account credentials. The Codex adapter is detection-only and execution refuses with a clear pending-validation message.
- GitHub Actions PR/main pipeline with `contents: read` only. Existing experiments were preserved.

## Install and demonstrate

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm --filter @cerberus/cli exec tsx src/index.ts tickets create --title 'Analisar tarefa' --objective 'Definir requisitos'
pnpm --filter @cerberus/cli exec tsx src/index.ts tickets list
pnpm --filter @cerberus/cli exec tsx src/index.ts tickets run <id> --confirm
pnpm --filter @cerberus/cli exec tsx src/index.ts tickets show <id>
```

The local vertical smoke created ticket `83638490-0e8c-4f3c-9170-a898cf9b8336`, listed it, ran the Fake Provider with explicit confirmation, then showed the persisted completed result. The output explicitly says it is synthetic. The same flow was exercised against a temporary SQLite file and the unit test separately closed and reopened a DB file.

## Verification results

- `pnpm install --frozen-lockfile`: passed with pnpm 10.28.0. No native SQLite extension build scripts are needed by production dependencies.
- `pnpm typecheck`: passed for all five workspace packages.
- `pnpm lint`: passed for all five workspace packages.
- `pnpm test`: passed: 3 contract tests, 7 core/provider/storage tests, and 1 CLI integration test.
- `pnpm build`: passed for all five packages.
- CLI smoke: `--help`, create, list, `doctor`, Fake Provider run and `show` passed. `doctor` observed Node 24.22.1 and Codex executable available; it intentionally cannot infer authentication from files.
- Tests do not require provider authentication and CI uses only Fake Provider. No Codex turn was run, no fixture file changed, and no claim is made that the fixture immutability requirement passed.
- Run configuration test pins model and reasoning effort on the attempt record; failures, invalid structured output and simulated timeout remain nonterminal/blocked rather than successful.

## Codex CLI vs App Server

Installed executable: `codex-cli 0.179.0`. `codex login status` reported the existing ChatGPT sign-in. `codex app-server --print-startup-config` reported protocol/server version 0.179.0. `codex app-server generate-json-schema --experimental` generated the installed-version schema locally; it lists `initialize`, `model/list`, per-turn `turn/start` model/reasoning controls, `thread/tokenUsage/updated`, `account/read`, `account/rateLimits/read`, and `account/usage/read`.

Official references: [Codex App Server](https://developers.openai.com/codex/app-server/) and [Codex CLI reference](https://developers.openai.com/codex/cli/reference/).

An isolated App Server process was started on stdio and shut down with SIGTERM. It initialized and successfully served read-only `account/read`, `model/list`, `account/rateLimits/read` and `account/usage/read` calls using the existing local sign-in; no login or turn method was called. The signed-in account was a ChatGPT Plus account. The live catalog returned model-specific reasoning-effort choices; the default `gpt-6.3-astra` listed low, medium, high, xhigh, max, ultra and persistent. Other models returned different subsets, confirming that effort options cannot be hard-coded globally. The rate-limit snapshot at the time of the probe reported primary 19% used over 300 minutes (reset 2026-12-19 00:23:51 UTC) and secondary 3% used over 10,080 minutes (reset 2026-12-25 19:23:51 UTC). The account usage endpoint returned a lifetime token summary and daily buckets; those account totals are not run usage and are not attributable to a Cerberus ticket, agent or session. No token usage from a model turn, context-window occupancy, per-turn configuration effect, cancellation, session resume, or fixture immutability was tested. The installed schema describes thread token usage and context-window data, but those are documented rather than runtime-observed here.

`codex exec --json` documents JSONL events, `--sandbox read-only`, `--output-schema`, `--output-last-message`, model choice and cwd selection. In Phase 0 the CLI exited before starting a model turn because a disposable `/tmp` project was untrusted. It did not validate authenticated execution, structured output, live events, timeout/cancel behavior, or file immutability. No `--skip-git-repo-check`, sandbox relaxation, config trust edit, API key, credential extraction, or direct model API call was used.

**First adapter recommendation:** use `codex exec --json` for the initial bounded, noninteractive Product analysis once the real trusted-fixture probe passes. It is simpler for this one-shot task, offers structured output and clear process exit/error handling. App Server is a stronger later option for live model catalog, account limits, streamed token/context events and reusable sessions, but it adds protocol lifecycle, approval handling and session reconciliation responsibilities. The neutral provider contract leaves this choice replaceable. Neither real adapter is implemented as production-ready in Phase 1.

## Limitations and human approval required

The acceptance criteria requiring one authenticated Codex turn in a correctly initialized disposable Git repository, structured output validation, timeout/cancellation evidence, and unchanged fixture remain blocked. Codex has to trust the disposable repo using its normal trust mechanism. Do not run this against the Cerberus working tree. The responsible human must create/approve the temporary test repo and accept Codex's normal trust prompt; no trust setting was changed in this phase.

Suggested commands for the responsible human to run in a shell after reviewing the isolated fixture:
Run the following from the repository root after `pnpm install --frozen-lockfile` and `pnpm build`.

```sh
tmpdir="$(mktemp -d /tmp/cerberus-codex-check.XXXXXX)"
repo="$(pwd)"
cp -R experiments/codex-provider/fixture "$tmpdir/fixture"
node --input-type=module -e 'import {writeFileSync} from "node:fs"; import {AgentResultJsonSchema} from "./packages/contracts/dist/index.js"; writeFileSync(process.argv[1], JSON.stringify(AgentResultJsonSchema, null, 2))' "$tmpdir/agent-result.schema.json"
cd "$tmpdir/fixture"
git init
git add .
git -c user.name='Cerberus Fixture' -c user.email='fixture.invalid' commit -m 'Initialize disposable Codex fixture'
# On the first Codex prompt, approve trust only after confirming this disposable path.
codex exec --cd "$tmpdir/fixture" --sandbox read-only --json \
  --output-schema "$tmpdir/agent-result.schema.json" \
  --output-last-message "$tmpdir/agent-result.json" \
  'Analyze the task described in this fixture. Return AgentResult schemaVersion 1.0, ticketId 11111111-1111-4111-8111-111111111111, requirementRevision 1, contextSnapshotId 22222222-2222-4222-8222-222222222222, executionOutcome succeeded, evaluation decision not_applicable and rationale, a concise summary and structured Product requirements. Do not modify any file.'
cd "$repo"
node --input-type=module -e 'import {readFileSync} from "node:fs"; import {AgentResultSchema} from "./packages/contracts/dist/index.js"; const parsed=AgentResultSchema.safeParse(JSON.parse(readFileSync(process.argv[1],"utf8"))); if (!parsed.success) { console.error(parsed.error.message); process.exit(1) } console.log("Zod validation passed")' "$tmpdir/agent-result.json"
git -C "$tmpdir/fixture" status --short
```

Then rerun the probe with fixture byte comparison and explicitly test timeout/cancel in a separately bounded run. If the human does not approve the trust prompt, stop there. There is no automatic trust configuration command in this report.

Other limitations: built-in SQLite is experimental in Node 24; CLI `doctor` currently checks executable presence but does not verify auth; Codex adapter dispatch is intentionally disabled; timeout/cancellation are tested only with simulated providers, not Codex; contracts are initial schema v1.0, not a migration compatibility promise; `apps/tui` and multi-agent workflow are deferred; no GitHub sync/outbox exists.

## PR readiness

The local foundation and deterministic vertical flow are ready for review, but Phase 1 is **not fully validated** and the Codex acceptance criteria remain a blocker. Review the architecture/runtime choice and the disposable Codex trust prompt before opening a PR that claims Phase 1 complete. No commit, push, issue or PR was created.
