# Technical Prototype Plan

**Status:** Phase 0 experiments executed where the local environment allowed; this document distinguishes requirements, source documentation and observed behavior. See the individual experiment reports for exact versions and limitations.

These are validation spikes, not product implementations. Use disposable fixtures, no real GitHub mutations, and no source repository writes by provider runs. Record OS, architecture, Node/OpenTUI/provider versions, commands, raw output references and outcome. This approved Phase 0 TUI spike pins and locks its dependencies; do not add unpinned or production dependencies through the experiment.

## TUI: OpenTUI

### Experiment

Build a throwaway terminal dashboard with Header, Provider, Model, Reasoning Effort, collapsible Provider Usage, Agents, Tickets, Activity, Ticket Details and keyboard help. Use centralized, replaceable design tokens: background `#111318`, panel `#181b23`, header `#222735`, primary `#818cf8`, highlight `#a5b4fc`, neutral border `#424653`, selected item `#303450`, primary text `#d1d5db`, secondary text `#9ca3af`. Support Tab/Shift+Tab focus, panel-specific arrow behavior, Enter/Esc, model/provider/effort pickers, themes, detail scrolling, graceful exit, responsive multi-pane and narrow focused-panel layouts. All contents and capability catalogs are fictional. Validate startup/module mode, exact pinned package installation and terminal restoration. The prototype declares 54×20 as its minimum usable size.

### Success criteria

- Supported target Node runtime starts without Bun or runtime transpilation beyond the approved build pipeline.
- Keyboard-only navigation works, focus is visible, resize does not corrupt layout, and confirmation cannot be triggered by ordinary navigation.
- Themes replace semantic tokens without embedding color literals across components.
- All panes render and scroll at 80x24 and 120x40, with a usable degraded narrow layout. Record live dimensions tested separately from pure layout/breakpoint tests.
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

Each experiment report lists blockers, unsupported capability matrix, package/runtime versions, repeat steps, logs with sensitive data removed, explicit recommendation and unresolved questions. OpenTUI resize was exercised through a controlled node-pty at 80×24, 120×40 and a below-minimum size, but physical resize and other OSes remain unvalidated. Codex CLI read-only execution is blocked before a model turn in the supplied host environment; see the Phase 0 report. No prototype result silently converts an open architectural decision into an approved one.
