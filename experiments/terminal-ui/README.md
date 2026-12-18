# Terminal UI spike

OpenTUI Core dashboard with fictional agents, tickets, activity, model capability catalogs and usage data. It has no connection to agents, provider accounts, repositories or GitHub. The configuration modal applies only local demo defaults to hypothetical future runs; a per-agent edit pins that agent's provider/model/effort tuple, while agents without overrides follow global defaults. Pinned historical ticket snapshots are not changed.

## Run

Requires Node.js >=26.4.0 and a compatible interactive terminal. Validated with Node.js v26.15.1, Linux x64, OpenTUI Core 0.9.19. Exact dependency versions and the npm lockfile are stored in this experiment.

```sh
nvm use 26.15.1
npm ci
npm run typecheck
npm run test:state
npm start
```

Keys: Tab / Shift+Tab move focus, arrows select items or scroll the focused content, Enter opens/applies the focused selection, Esc cancels or returns, P/M/R open provider/model/reasoning catalogs, U opens/collapses usage, T changes theme, Q exits. Model and effort options come from the selected mock provider catalog and are not a universal list.

## Evidence

Observed on 2026-12-18, Node.js v26.15.1, Linux x64, interactive workspace terminal (80×24), `@opentui/core` 0.9.19:

| Check | Result |
|---|---|
| Startup / initial dashboard | Passed; OpenTUI rendered using its native FFI. Node emitted its expected experimental FFI warning. |
| Focus navigation | Tab and Shift+Tab focus changes and visible focused labels are covered by state checks and PTY input; all eight focus targets still need human review in a terminal emulator. |
| Selection and ticket details | Arrow selection opened the selected ticket details. Canceling the configuration modal kept the current config; the in-memory model changed from Demo Codex A to Demo Codex B only after Down + Enter. Pinned historical ticket config remains unchanged. |
| Configuration | Provider/model/effort catalog and global/agent scoping passed state checks. The modal is an actual keyboard selection UI: Enter applies only in-memory demo config and Esc discards it. It performs no provider action. |
| Theme | Theme tokens are centralized; `T` state transition is covered by the state test and PTY input. Both palettes remain simulated presentation only. |
| Usage | Expanded summary and detailed usage panel rendered in the controlled PTY. Token values, context-window occupancy, limit bars/reset time, attribution and refresh timestamp are simulated; unavailable context/account values are called out. |
| Responsive breakpoints | Pure tests cover 140×40 wide, 100×30 two-row, 80×24 compact and below-minimum sizes. |
| Resize | Controlled Linux `node-pty` resized the running UI through 120×40 (wide), 54×16 (minimum-size notice), and 80×24 (compact). The UI returned to the expanded usage view and exited normally with code 0. State tests verify selected-item/config retention across layout changes. Physical resize behavior across terminal emulators/OSes remains unverified. |
| Exit | Q exited and restored terminal modes; the controlled resized PTY process exited with code 0. |

The usable minimum is 54 columns × 20 rows. Smaller terminals display a resize notice while preserving focus/selection/configuration state. Wide/two-row layouts show several panes; narrow layouts switch to a focused panel with two rows of tabs. No Solid binding, Solid JSX runtime, or unused Solid config remains.

### Data and limits

Everything rendered as provider usage, provider status, agents, tickets, activity and model capability is demo data. Per-agent/ticket/session attribution is a simulated Cerberus grouping. It does not come from Codex. No real account, quota, refresh timestamp, execution session or model is queried. A model with no context capacity in the demo catalog explicitly reports the context window as unavailable.

See `../../architecture/phase-0-report.md` for the system-level evidence and pending Codex CLI sandbox blocker.
