# Terminal UI spike

OpenTUI Core dashboard with fictional agents, tickets, activity and detail data. It has no connection to agents, repositories or GitHub. The confirmation dialog records only a local demo decision and sends no request.

## Run

Requirements: Node.js 26.4.0 or newer and a compatible interactive terminal. The experiment was run with Node.js 26.15.1 on Linux x64 in the workspace PTY (80×24). Dependencies are exact-pinned in `package.json` and `package-lock.json`.

```sh
nvm use 26.15.1
npm ci
npm start
```

Keys: Up/Down selects a ticket; Enter opens the confirmation dialog; Enter confirms the local demo choice; Esc cancels it; T switches the header accent; Q or Esc outside the dialog exits. Ctrl-C also exits.

## Observed validation

Run on 2026-12-18 using Node.js v26.15.1, Linux x64, interactive workspace PTY (80 columns × 24 rows), `@opentui/core` 0.9.19:

| Check | Result |
|---|---|
| Startup and initial render | Passed; native OpenTUI screen rendered in the PTY. Node printed the expected experimental FFI warning. |
| Selection/navigation | Passed; Down moved the selection from CER-012 to CER-013 and updated ticket details. |
| Confirmation dialog | Passed; Enter opened a bordered dialog showing the proposed local-only action and `Enter: confirm / Esc: cancel`. |
| Cancel | Passed; Esc closed the dialog and showed a cancellation message in the footer. |
| Confirm | Passed; Enter closed the dialog and showed a distinct confirmation message in the footer. No network action exists. |
| Theme | Passed; T changed the header background from `#17212b` to `#352817`. |
| Exit | Passed; Q restored the terminal and exited. Ctrl-C also restored the terminal during an earlier run. |
| Resize | Not tested: the provided PTY interface does not expose a window-size change signal. The layout's behavior during an actual terminal resize remains unverified. |

This prototype uses OpenTUI's imperative Core API. No Solid package or JSX runtime configuration remains. These checks validate the spike only, not a production interaction model or support matrix.
