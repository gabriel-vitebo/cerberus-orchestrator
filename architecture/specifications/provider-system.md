# Provider System Specification

**Status:** Architectural specification v1.0 (capability evidence checked 2026-12-18; revalidate pinned versions during implementation)

## 1. Boundary and adapter model

The core depends only on a provider-neutral process/session contract. It does not call model-vendor APIs, require vendor API keys, or import a vendor SDK. A CLI adapter may invoke the documented executable using argv (never shell-concatenated prompt text), explicit `cwd`, controlled environment, stdin/stdout/stderr pipes, process-group lifecycle and timeout. Native HTTP adapters are a separate optional integration; Ollama's local API must not be mislabeled as CLI integration. Community adapters register an ID, version, capabilities, configuration schema and executable resolver; no dynamic code loading in MVP.

```ts
interface ProviderAdapter {
  id: string; adapterVersion: string;
  detect(): Promise<DetectionResult>; capabilities(): ProviderCapabilities;
  start(request: ProviderRequest, handlers: ProviderEventHandlers): Promise<ExecutionHandle>;
  resume?(request: ResumeRequest, handlers: ProviderEventHandlers): Promise<ExecutionHandle>;
  cancel?(handle: ExecutionHandle, signal: "interrupt"|"terminate"|"kill"): Promise<CancelResult>;
}
```

Request pins executable/version, argv template, cwd, input/context references, output contract, policy profile, timeout and correlation ID. Events normalize `started`, `text_delta`, `tool_activity` (metadata only), `structured_output`, `warning`, `usage` (if exposed), `completed`, `failed`, `cancelled`. Preserve raw stream as restricted diagnostic artifact; normalized events are not assumed semantically identical across providers. Result records exit code, signal, timestamps, stderr reference, parser status, provider session ID (nullable), and adapter/provider version.

Capabilities are tri-state `supported|unsupported|unknown`, with evidence and tested version: noninteractive, auth-status-check, streaming, structured-output mode, resumable-session, cancel-signal, permission enforcement, working-directory selection, read-only mode, and process event protocol. Capability claims are not upgraded based on existence of a flag alone.

## 2. Documented integration evidence and limitations

| Integration | Noninteractive / output | Auth | Resume / stream | Permissions / cwd / cancel |
|---|---|---|---|---|
| Codex CLI | `codex exec`; `--json` emits JSONL events; `--output-schema` and `--output-last-message` documented | Uses Codex CLI's own login/config; do not inspect credential store. Auth status command/version to verify in spike | `codex exec resume [SESSION_ID]` and JSONL events documented; verify session behavior in pinned version | `--cd`, sandbox (`read-only`, `workspace-write`, `danger-full-access`) and approval controls exist; never choose dangerous bypass. Spawn in cwd; cancel via OS signals/process tree, then reconcile |
| Codex App Server | `codex app-server` JSON-RPC over stdio; streaming thread/turn/tool/usage notifications; model catalog and structured account operations | Runs through Codex's configured account/provider; protocol has account read/login operations. Reuse of the current CLI profile is expected when the same CLI binary and `CODEX_HOME` are used, but was not empirically verified here. Never read or copy credential files. | Stateful thread/turn lifecycle; supports per-turn model/effort, thread history, streamed token usage and rate-limit updates | App Server owns the Codex harness and its permission/approval flows. Client must implement initialization, protocol version handling, request correlation, approval UI and cancellation lifecycle. Local stdio is the Phase 0 candidate transport; do not expose a remote server by default. |
| Claude Code CLI | `claude -p`; JSON output with `--json-schema`; stream-json emits newline-delimited events | `claude auth status` reports status and method; respect account/subscription and configured backend | `--continue`/`--resume` documented; stream events available. Check `is_error` and `structured_output` presence; session ID appears in JSON | `--allowedTools` and permission modes; project hooks/MCP can run in non-bare `-p` without interactive trust prompt. Bare mode changes auth behavior and skips integrations. Spawn with OS `cwd`. SIGINT ends current turn; SIGTERM exits while leaving turn unfinished and runs cleanup hooks (exit 143) |
| Gemini CLI | `-p/--prompt` headless; `--output-format json|stream-json` documented | Existing CLI auth methods; no credential scraping; interactive check may be required | `--resume` session selection and `stream-json` events (`init`, `message`, `tool_use`, `tool_result`, `error`, `result`) documented; headless resumed input behavior/version edge cases require spike | `--approval-mode`, sandbox and `--yolo` exist; never use YOLO by default. Process cwd; OS signal cancel. Do not claim all tools can be restricted equivalently without testing |
| Ollama | `ollama run` can accept prompt non-interactively but isn't a coding-agent protocol. Local `/api/chat` supports streaming NDJSON and non-stream JSON; JSON schema format and tool calls depend on API/model support | Local runtime commonly needs no model API key; cloud endpoints have their own auth. Local endpoint security/network exposure is deployment concern | HTTP request conversation can be continued by sending history; no provider-managed coding CLI session-resume contract assumed. Streaming via API | No built-in repository sandbox or permission gate is implied by generation API. Orchestrator would own tool execution and isolation. HTTP adapter cwd is not applicable; coding CLI wrapper would need separate design. Cancel HTTP/process request then ensure child tools are stopped |

This table distinguishes documented interface from tested compatibility. CLI flags change: implementation must pin minimum versions, run detection, refuse unsafe fallback, and revalidate this table. Official evidence: [Codex CLI reference](https://developers.openai.com/codex/cli/reference), [OpenAI Codex CLI automation guidance](https://developers.openai.com/blog/eval-skills), [Claude CLI reference](https://code.claude.com/docs/en/cli-reference), [Claude programmatic/headless guide](https://code.claude.com/docs/en/headless), [Gemini headless reference](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/headless.md), [Gemini configuration/session flags](https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/configuration.md), [Ollama streaming API](https://docs.ollama.com/api/streaming), [Ollama chat API](https://docs.ollama.com/api/chat).

### Codex execution interface comparison

`codex exec --json` is a suitable documented surface for bounded headless jobs: it emits JSONL events and can constrain the final response with `--output-schema`. It has a compact process/exit-code contract and is the interface exercised by the separate disposable-fixture spike. Its JSONL usage is not a complete account-monitoring API; in the public implementation, usage is retained and attached to successful completion events, while live account-rate-limit snapshots, provider model catalogs and rich thread lifecycle are not the purpose of that stream.

`codex app-server` is a JSON-RPC client/server protocol over stdio, with initialization, threads and turns, notifications, model catalog, thread token usage, account usage and rate-limit methods. It better matches an interactive controller that needs dynamic Codex model/effort options and account-limit monitoring. It brings a larger protocol and security/UI responsibility surface, and some methods depend on provider/account authentication and may be unavailable for other providers. The current workspace did not start an authenticated App Server, so its documented behavior is not an implementation test.

**Recommendation:** keep `codex exec --json` as the proven direction for the one-shot/headless provider spike. If Cerberus later needs Codex-native model discovery, per-turn settings, streaming thread events and account-limit visibility, evaluate an optional Codex App Server adapter in a separate spike. Do not replace or specialize the provider-neutral core contract now; retain capability declarations and allow other providers to expose less. Existing CLI profile compatibility is plausible through the same executable/profile, but remains unverified and must be tested without moving credentials.

References: [Codex App Server docs](https://developers.openai.com/codex/app-server/), [Codex CLI reference](https://developers.openai.com/codex/cli/reference), [Codex JSONL event processor source](https://github.com/openai/codex/blob/main/codex-rs/exec/src/event_processor_with_jsonl_output.rs), [App Server protocol source](https://github.com/openai/codex/tree/main/codex-rs/app-server-protocol).

## 3. Process safety and authentication

Resolve executable using configured absolute path or PATH lookup; report version and path, do not execute arbitrary repository scripts during detection. Pass argv elements separately, set explicit working directory, close stdin when unused, concurrently drain stdout and stderr to prevent deadlock, parse bounded chunks, cap retained output and redact secrets. Never invoke a shell to interpolate prompt, paths or user content. Child process must receive only required environment variables; do not copy all secrets into logs.

Reuse provider-native authentication. Detection may report `available`, `missing`, `unknown`, or `interactive_login_required`; authentication validity is provider asserted, not inferred from files. Do not extract tokens. If provider requires interactive auth, stop dispatch and ask user to authenticate in its own CLI.

Cancellation is layered: request interrupt (SIGINT where supported), wait bounded grace, terminate (SIGTERM), then kill process tree only as final configured escalation. Mark execution outcome unknown until exit/reconciliation; preserve partial output. OS-specific process-tree behavior must be validated on supported platforms. Resume is optional: absent/failed resume creates a fresh session with the same immutable context if policy permits, never silently claims continuation.

Permission translation is conservative. If a workflow requires read-only but adapter cannot enforce it and no external sandbox does, refuse provider assignment. `cwd` limits path context, not filesystem access. Never map approval mode to automatic unrestricted execution. Tool-call events are observations, not independent authorization.

## 4. Community adapter contract

Adapters declare stable IDs, semantic version, supported orchestrator contract version, capabilities with evidence, config schema, version detection, event mapping and cancellation semantics. Conformance documentation should cover malformed output, stderr flood, executable disappearance, timeout, auth unavailable, resume failure, cancellation escalation and cwd verification. Community code execution trust, signing and distribution remain open decisions; MVP can support built-in adapters only.

## 5. Open decisions

Pending: which CLI versions/platforms are supported; whether Ollama is deferred or shipped as an HTTP model adapter; exact common structured-result envelope vs prompt/schema-only contract; whether provider session IDs/transcripts may be retained and for how long; sandbox implementation and policy across macOS/Linux/Windows; adapter discovery and trust model. No SDK dependency is approved.
