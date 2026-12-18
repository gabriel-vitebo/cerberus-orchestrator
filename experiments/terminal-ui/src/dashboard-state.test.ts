import assert from "node:assert/strict"
import { activity, tickets } from "./demo-data.js"
import { createInitialState, effectiveConfig, handleKey, optionsFor, type DashboardState } from "./dashboard-state.js"
import { layoutModeFor } from "./layout.js"

let passed = 0
function check(name: string, fn: () => void) {
  fn()
  passed += 1
  console.log(`PASS ${name}`)
}

const press = (state: DashboardState, name: string, options: { shift?: boolean } = {}) => handleKey(state, { name, ...options }, 80).state

check("Tab and Shift+Tab move focus and keep selected content", () => {
  let state = createInitialState()
  state = press(state, "tab")
  assert.equal(state.focused, "activity")
  state = press(state, "tab", { shift: true })
  assert.equal(state.focused, "tickets")
  assert.equal(state.selectedTicket, 0)
})

check("arrows select agents and tickets; detail and activity scroll have bounds", () => {
  let state: DashboardState = { ...createInitialState(), focused: "tickets" }
  state = press(state, "down")
  assert.equal(state.selectedTicket, 1)
  state = { ...state, focused: "agents" }
  state = press(state, "down")
  assert.equal(state.selectedAgent, 1)
  state = { ...state, focused: "activity" }
  state = press(state, "up")
  assert.equal(state.scroll.activity, 0)
  state = press(state, "down")
  assert.equal(state.scroll.activity, 1)
  for (let i = 0; i < activity.length + 4; i++) state = press(state, "down")
  assert.equal(state.scroll.activity, activity.length - 1)
})

check("usage expansion is explicit and independent from token/context/limit data", () => {
  let state = createInitialState()
  state = press(state, "u")
  assert.equal(state.usageExpanded, true)
  assert.equal(state.focused, "usage")
  for (let i = 0; i < 40; i++) state = press(state, "down")
  assert.equal(state.scroll.usage, 26)
  state = press(state, "u")
  assert.equal(state.usageExpanded, false)
})

check("global model edits apply to future runs and leave pinned ticket records unchanged", () => {
  let state = createInitialState()
  const pinnedModel = tickets[0].pinnedModel
  state = press(state, "m")
  assert.equal(state.modal?.scope, "global")
  state = press(state, "down")
  state = press(state, "enter")
  assert.equal(state.globalConfig.modelId, "demo-codex-b")
  assert.equal(tickets[0].pinnedModel, pinnedModel)
  assert.match(state.notice, /future runs/i)
})

check("agent options are scoped and reasoning choices depend on the selected model", () => {
  let state: DashboardState = { ...createInitialState(), focused: "agents", selectedAgent: 1 }
  const globalBefore = { ...state.globalConfig }
  state = press(state, "r")
  assert.equal(state.modal?.scope, "ux")
  assert.deepEqual(optionsFor(state, "effortId", "ux").map((item) => item.id), ["balanced", "deep", "max"])
  state = press(state, "down")
  state = press(state, "enter")
  assert.equal(effectiveConfig(state, "ux").effortId, "max")
  assert.deepEqual(state.globalConfig, globalBefore)
  state = { ...state, focused: "provider" }
  state = press(state, "p")
  state = press(state, "down")
  state = press(state, "enter")
  assert.equal(state.globalConfig.providerId, "local-demo")
  assert.equal(effectiveConfig(state, "ux").providerId, "codex-demo")
})

check("provider changes use that provider's model and effort catalog", () => {
  let state: DashboardState = { ...createInitialState(), focused: "provider" }
  state = press(state, "p")
  state = press(state, "down")
  state = press(state, "enter")
  assert.equal(state.globalConfig.providerId, "local-demo")
  assert.equal(optionsFor(state, "modelId", "global").length, 2)
  state = press(state, "m")
  assert.deepEqual(optionsFor(state, "effortId", "global").map((item) => item.id), ["fast", "balanced"])
})

check("dialog cancellation restores originating focus without changing settings", () => {
  let state: DashboardState = { ...createInitialState(), focused: "model" }
  const before = { ...state.globalConfig }
  state = press(state, "m")
  state = press(state, "down")
  state = press(state, "escape")
  assert.equal(state.focused, "model")
  assert.equal(state.modal, null)
  assert.deepEqual(state.globalConfig, before)
})

check("Escape returns every other panel to Tickets", () => {
  for (const focused of ["provider", "model", "reasoning", "usage", "agents", "activity", "details"] as const) {
    const state = { ...createInitialState(), focused }
    assert.equal(press(state, "escape").focused, "tickets")
  }
  assert.equal(press({ ...createInitialState(), focused: "tickets" }, "escape").focused, "tickets")
})

check("theme toggles, terminal width preserves state, and quit is a distinct effect", () => {
  const initial = createInitialState()
  const themed = press(initial, "t")
  assert.equal(themed.themeIndex, 1)
  const narrowResize = handleKey({ ...themed, selectedTicket: 2 }, { name: "tab" }, 54).state
  assert.equal(narrowResize.selectedTicket, 2)
  assert.equal(handleKey(narrowResize, { name: "q" }, 80).effect, "quit")
})

check("responsive breakpoints retain a usable minimum and cover wide, two-row and compact terminals", () => {
  assert.equal(layoutModeFor(140, 40), "wide")
  assert.equal(layoutModeFor(100, 30), "two-row")
  assert.equal(layoutModeFor(80, 24), "compact")
  assert.equal(layoutModeFor(53, 24), "minimum")
  assert.equal(layoutModeFor(54, 16), "minimum")
  assert.equal(layoutModeFor(54, 20), "compact")
  assert.equal(layoutModeFor(80, 15), "minimum")
})

console.log(`${passed} dashboard-state checks passed`)
