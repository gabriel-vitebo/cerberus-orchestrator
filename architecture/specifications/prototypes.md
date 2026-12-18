# Technical Prototype Plan

**Status:** Experiments specified; none executed in this mission.

These are validation spikes, not product implementations. Use disposable fixtures, no real GitHub mutations, and no source repository writes by provider runs. Record OS, architecture, Node/OpenTUI/provider versions, commands, raw output references and outcome. Do not install dependencies until the architecture is approved.

## TUI: OpenTUI

### Experiment

Build a throwaway terminal screen with dashboard/list/detail panes, resizable split layout, keyboard focus/navigation, confirmation dialog, long text scrolling, narrow terminal reflow, resize handling, custom theme tokens and graceful exit/terminal restoration. Validate the chosen Node runtime and module mode, package native assets, startup and shutdown on target OSes. Compare OpenTUI Core plus one renderer with Ink only if the Node/runtime gate fails.

### Success criteria

- Supported target Node runtime starts without Bun or runtime transpilation beyond the approved build pipeline.
- Keyboard-only navigation works, focus is visible, resize does not corrupt layout, and confirmation cannot be triggered by ordinary navigation.
- Themes replace semantic tokens without embedding color literals across components.
- All panes render and scroll at 80x24 and 120x40, with a usable degraded narrow layout.
- Clean exit restores terminal modes; no uncaught native errors after repeated resize/exit.
- CI can build/run a noninteractive render smoke on each chosen platform.

### Evidence and risks

OpenTUI is a native Zig-backed renderer with TypeScript bindings. Current official runtime guidance states Node.js 26.4+ with ESM and `--experimental-ffi`; Node permission mode additionally needs FFI/native file access. Solid under Node requires compiled TSX. Current docs report platform/package-specific CI coverage; React Node coverage is weaker than Core/Solid. The project foundation's generic Node.js choice therefore does not establish compatibility. See [OpenTUI runtime support](https://opentui.com/docs/getting-started/runtime-support/), [Solid Node setup](https://opentui.com/docs/bindings/solid/), [troubleshooting](https://opentui.com/docs/test-and-debug/troubleshooting/). Pin the intended Node version only after this spike. Risks: native distribution, terminal emulator variability, accessibility/screen-reader gaps, FFI permission model and version/platform matrix.

## Provider: Codex CLI

### Experiment

In a disposable read-only fixture, locate `codex` through PATH and configured absolute path; call version and documented login status if available. Spawn `codex exec --json` with explicit read-only sandbox, explicit `cwd`, prompt sent as argv/stdin according to CLI contract, capture stdout JSONL and stderr concurrently. Validate final event/result and exit code separately. Start a deliberately long bounded task, request cancellation, escalate signals with a short grace, verify process tree exit and preserve partial trace. Investigate documented session resume with returned identifier using the same fixture and pinned CLI version. No `--yolo`, full-access or user source checkout.

### Success criteria

- Detection distinguishes missing executable, unsupported version, unauthenticated/unknown auth and ready state without reading credential files.
- Noninteractive run emits parseable JSONL and final result; malformed/incomplete stream is classified as failure even with zero exit.
- `cwd` is observed to be the fixture; read-only mode cannot modify fixture files.
- Resume demonstrably continues the same provider session rather than starting a new one, or capability is recorded unsupported for the tested version.
- Cancel returns boundedly, reaps descendants, records signal/exit status and retains partial output.
- Stdout/stderr larger than pipe buffers do not deadlock; timeout works; secrets do not appear in logs.

### Risks

CLI output schema/session flags may change; login can be interactive or expire; signal semantics vary by OS; read-only CLI policy may not constrain plugins or external effects; resume may be coupled to CLI-specific session storage. Official Codex documentation describes `exec --json` JSONL and sandbox/approval controls, but exact resume/cancel interoperability must be established on the selected version. See [Codex CLI reference](https://developers.openai.com/codex/cli/reference) and [automation guidance](https://developers.openai.com/blog/eval-skills).

## Exit record

Each experiment report must list blockers, unsupported capability matrix, package/runtime versions, repeat steps, logs with sensitive data removed, explicit decision recommendation and unresolved questions. No prototype result silently converts an open architectural decision into an approved one.
