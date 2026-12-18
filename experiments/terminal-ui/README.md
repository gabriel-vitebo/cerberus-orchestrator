# Terminal UI spike

OpenTUI dashboard with fictional agents, tickets, activity, details and confirmation preview. It does not connect to agents, repositories or GitHub.

## Run

OpenTUI Core requires Node.js 26.4.0+ and ESM. This experiment starts Node with the required experimental FFI flag. Node 26.15.1 is installed in the project environment. With nvm:

```sh
cd experiments/terminal-ui
nvm use 26.15.1
npm install
npm start
```

If `nvm use` says the version is missing, install Node 26.15.1, open a new shell, then repeat. Running `npm install` under Node 24 may warn about `EBADENGINE`; that warning is expected, but the app cannot run on Node 24.

Keys: Up/Down selects a ticket, Enter shows/dismisses a confirmation preview, T changes the theme accent, Q or Esc exits. Ctrl-C also exits.

## Dependencies and results

Dependencies: `@opentui/core`, `tsx`, `typescript`. Core render and keyboard handling were observed under Node 26.15.1. The sandbox cannot answer terminal capability queries, so visual layout and resize behavior require a regular local terminal check. Focus management is global rather than per-widget. The experiment uses OpenTUI's imperative Core API; Solid was removed after its child composition raised a runtime exception.
