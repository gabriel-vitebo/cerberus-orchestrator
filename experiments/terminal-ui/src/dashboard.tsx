import {
  BoxRenderable,
  ScrollBoxRenderable,
  TextRenderable,
  createCliRenderer,
} from "@opentui/core"
import {
  activity,
  agents,
  demoProviders,
  formatCount,
  tickets,
  usageDemo,
} from "./demo-data.js"
import {
  createInitialState,
  displayPanelLabel,
  effectiveConfig,
  getEffort,
  getModel,
  getProvider,
  handleKey,
  optionsFor,
  panelOrder,
  type DashboardState,
  type PanelId,
} from "./dashboard-state.js"
import { themes } from "./theme.js"
import { COMPACT_BREAKPOINT, layoutModeFor, MIN_HEIGHT, MIN_WIDTH } from "./layout.js"

const VERSION = "0.0.0-phase0"
const renderer = await createCliRenderer({ exitOnCtrlC: true, targetFps: 30 })
const screen = new BoxRenderable(renderer, { flexDirection: "column", padding: 0, gap: 0, backgroundColor: themes[0].background })
renderer.root.add(screen)

let state = createInitialState()
let screenChildren: BoxRenderable[] = []
let focusedTargets: Partial<Record<PanelId, { focus(): void }>> = {}

function text(parent: BoxRenderable, content: string, fg: string, options: { bg?: string; bold?: boolean; wrap?: "none" | "word"; flexGrow?: number } = {}) {
  const item = new TextRenderable(renderer, {
    content,
    fg,
    ...(options.bg ? { bg: options.bg } : {}),
    ...(options.bold ? { attributes: 1 } : {}),
    wrapMode: options.wrap ?? "none",
    truncate: options.wrap !== "word",
    ...(options.flexGrow ? { flexGrow: options.flexGrow } : {}),
  })
  parent.add(item)
  return item
}

function makeBox(options: ConstructorParameters<typeof BoxRenderable>[1]) {
  return new BoxRenderable(renderer, options)
}

function lineRow(parent: BoxRenderable, gap = 2) {
  const row = makeBox({ flexDirection: "row", gap, alignItems: "center" })
  parent.add(row)
  return row
}

function makePanel(id: PanelId, title: string, theme: typeof themes[number], lines: Array<{ text: string; selected?: boolean; tone?: string; wrap?: "none" | "word" }>, height?: number | `${number}%`) {
  const focused = state.focused === id
  const panel = makeBox({
    title: ` ${title} `,
    titleColor: focused ? theme.highlight : theme.secondary,
    border: true,
    borderStyle: "rounded",
    borderColor: focused ? theme.primary : theme.border,
    focusedBorderColor: theme.highlight,
    backgroundColor: theme.panel,
    padding: 1,
    flexDirection: "column",
    gap: 1,
    flexGrow: height === undefined ? 1 : 0,
    ...(height === undefined ? {} : { height }),
    focusable: true,
  })
  const scroll = new ScrollBoxRenderable(renderer, {
    flexGrow: 1,
    scrollY: true,
    scrollX: false,
    viewportCulling: true,
    backgroundColor: theme.panel,
    focusable: false,
  })
  const startScroll = id === "usage" || id === "activity" || id === "details"
    ? state.scroll[id]
    : id === "tickets"
      ? state.selectedTicket * 3
      : id === "agents"
        ? state.selectedAgent * 3
        : 0
  scroll.scrollTop = startScroll
  for (const entry of lines) {
    const row = new TextRenderable(renderer, {
      content: entry.text,
      fg: entry.tone ?? theme.text,
      bg: entry.selected ? theme.selected : theme.panel,
      wrapMode: entry.wrap ?? "word",
      truncate: entry.wrap !== "word",
    })
    scroll.add(row)
  }
  panel.add(scroll)
  focusedTargets[id] = panel
  return panel
}

function activeConfig() {
  return effectiveConfig(state, state.focused === "agents" ? agents[state.selectedAgent].id : undefined)
}

function chip(id: PanelId, title: string, value: string, theme: typeof themes[number]) {
  const focused = state.focused === id
  const box = makeBox({
    title: ` ${title} `,
    titleColor: focused ? theme.highlight : theme.secondary,
    border: true,
    borderStyle: "rounded",
    borderColor: focused ? theme.primary : theme.border,
    focusedBorderColor: theme.highlight,
    backgroundColor: focused ? theme.selected : theme.panel,
    paddingLeft: 1,
    paddingRight: 1,
    height: 3,
    flexGrow: id === "provider" ? 2 : 1,
    focusable: true,
  })
  text(box, value, theme.text)
  focusedTargets[id] = box
  return box
}

function compactChip(id: PanelId, label: string, value: string, theme: typeof themes[number]) {
  const focused = state.focused === id
  const item = makeBox({
    flexDirection: "row",
    height: 1,
    backgroundColor: focused ? theme.selected : theme.background,
    focusable: true,
  })
  text(item, `${label}: ${value}`, focused ? theme.highlight : theme.text)
  focusedTargets[id] = item
  return item
}

function progressBar(available: number, width = 18) {
  const filled = Math.round(Math.max(0, Math.min(100, available)) / 100 * width)
  return `${"█".repeat(filled)}${"░".repeat(width - filled)} ${available}% available`
}

function occupancyBar(usedPercent: number, width = 18) {
  const filled = Math.round(Math.max(0, Math.min(100, usedPercent)) / 100 * width)
  return `${"█".repeat(filled)}${"░".repeat(width - filled)} ${usedPercent}% occupied`
}

function usageLines(theme: typeof themes[number]) {
  const token = usageDemo.tokens
  const currentModel = getModel(activeConfig())
  const contextCapacity = currentModel.contextTokens
  const contextPercent = contextCapacity === null ? null : Math.round(usageDemo.context.used / contextCapacity * 100)
  const lines: Array<{ text: string; tone?: string; wrap?: "none" | "word" }> = [
    { text: usageDemo.label, tone: theme.warning },
    { text: "TOKEN CONSUMPTION · demo counters, not subscription quota", tone: theme.highlight },
    { text: `In ${token.input} · Out ${token.output} · Cache ${token.cachedInput} · Reason ${token.reasoningOutput} · Total ${token.total}` },
    { text: "Cached input is included in input; reasoning output is included in output.", tone: theme.secondary },
    { text: "Tokens by agent", tone: theme.highlight },
    ...usageDemo.byAgent.map((item) => ({ text: `  ${item}` })),
    { text: "Tokens by ticket", tone: theme.highlight },
    ...usageDemo.byTicket.map((item) => ({ text: `  ${item}` })),
    { text: "Tokens by session", tone: theme.highlight },
    ...usageDemo.bySession.map((item) => ({ text: `  ${item}` })),
    { text: "CONTEXT WINDOW · separate from token totals and provider usage limits", tone: theme.highlight },
    { text: contextCapacity === null
      ? `${currentModel.label}   Context window and occupancy unavailable in this demo catalog.`
      : `${currentModel.label}   ${formatCount(usageDemo.context.used)} / ${formatCount(contextCapacity)} tokens   ${occupancyBar(contextPercent!)}` },
    { text: "Provider subscription limits · demonstration values only", tone: theme.highlight },
    ...usageDemo.limits.map((item) => ({ text: `${item.name}: ${progressBar(item.availablePercent)} · renews ${item.renewsAt}` })),
    { text: `Last updated: ${usageDemo.refreshedAt}` },
    { text: "Unavailable in this demo: live account quota, authoritative per-agent/session allocation, and actual refresh time.", tone: theme.secondary },
  ]
  return lines
}

function panelLines(id: PanelId, theme: typeof themes[number]) {
  if (id === "agents") return [
    { text: `${agents.length.toString().padStart(2, "0")} AGENTS · DEMO`, tone: theme.secondary },
    ...agents.map((agent, index) => ({
      text: `${index === state.selectedAgent ? "▸" : " "} ${agent.name}  ·  ${agent.state}\n   ${agent.role}\n   ${getModel(effectiveConfig(state, agent.id)).label} / ${getEffort(effectiveConfig(state, agent.id)).label}`,
      selected: index === state.selectedAgent,
      tone: index === state.selectedAgent ? theme.highlight : theme.text,
    })),
    { text: "M/R/P configure a provider/model/effort snapshot for this agent's future runs.", tone: theme.secondary, wrap: "word" as const },
  ]
  if (id === "tickets") return [
    { text: "SPRINT 01 · PRODUCT REFINEMENT · DEMO", tone: theme.secondary },
    ...tickets.map((ticket, index) => ({
      text: `${index === state.selectedTicket ? "▸" : " "} ${ticket.id}  ·  ${ticket.state}\n   ${ticket.title}\n   Owner: ${ticket.owner}`,
      selected: index === state.selectedTicket,
      tone: index === state.selectedTicket ? theme.highlight : theme.text,
    })),
  ]
  if (id === "activity") return [
    { text: "RECENT EVENTS · ALL SIMULATED", tone: theme.secondary },
    ...activity.map((item) => ({ text: item })),
  ]
  if (id === "details") {
    const ticket = tickets[state.selectedTicket]
    return [
      { text: `${ticket.id}  /  ${ticket.title}`, tone: theme.highlight },
      { text: `Status       ${ticket.state}` },
      { text: `Owner        ${ticket.owner}` },
      { text: `Summary      ${ticket.summary}`, wrap: "word" as const },
      { text: "Acceptance criteria", tone: theme.highlight },
      { text: "  • Entry point is discoverable and keyboard accessible." },
      { text: "  • Empty, success, loading and error states are documented." },
      { text: "  • Scope matches the pinned requirement revision." },
      { text: "Pinned execution snapshot · immutable demo record", tone: theme.secondary },
      { text: `  Model       ${ticket.pinnedModel}` },
      { text: `  Effort      ${ticket.pinnedEffort}` },
      { text: `  Session     ${ticket.session}` },
      { text: "Changing defaults only applies to future runs; this record stays unchanged.", tone: theme.warning, wrap: "word" as const },
    ]
  }
  if (id === "usage") return usageLines(theme)
  const current = activeConfig()
  const provider = getProvider(current.providerId)
  const model = getModel(current)
  const effort = getEffort(current)
  const catalog = demoProviders.find((item) => item.id === provider.id)
  return [
    { text: `Provider: ${provider.label}` },
    { text: `Connection: ${provider.connection}`, tone: theme.warning },
    { text: `Model: ${model.label}` },
    { text: `Reasoning effort: ${effort.label}` },
    { text: `Available models for this simulated provider: ${catalog?.models.length ?? 0}` },
    { text: "Model and effort options come from the selected provider's demo capability catalog.", wrap: "word" as const },
    { text: "M model · R effort · P provider · Enter edits focused setting", tone: theme.secondary },
  ]
}

function addFooter(theme: typeof themes[number], width: number) {
  const compact = width < 100
  const footer = makeBox({ flexDirection: "row", height: compact ? 2 : 1, gap: 1, alignItems: "center" })
  const footerText = width < 70
    ? "Tab/Shift+Tab focus · ↑↓ move · Enter · Esc\nP/M/R config · U usage · T theme · Q quit"
    : compact
      ? "Tab / Shift+Tab focus · ↑↓ move/scroll · Enter select · Esc back\nP provider · M model · R effort · U usage · T theme · Q quit"
      : "Tab / Shift+Tab focus   ↑/↓ move or scroll   Enter select   Esc back   P provider   M model   R effort   U usage   T theme   Q quit"
  text(footer, footerText, theme.secondary, { wrap: "none" })
  return footer
}

function addTabs(parent: BoxRenderable, theme: typeof themes[number], compact: boolean) {
  const ids = compact ? [panelOrder.slice(0, 4), panelOrder.slice(4)] : [panelOrder]
  for (const group of ids) {
    const row = lineRow(parent, 1)
    row.height = 1
    for (const id of group) {
    const selected = state.focused === id
      const label = compact && id === "reasoning" ? "Reasoning" : compact && id === "details" ? "Details" : displayPanelLabel(id)
      text(row, `${selected ? "[" : " "}${label}${selected ? "]" : " "}`, selected ? theme.highlight : theme.secondary)
    }
  }
}

function addContentPanel(parent: BoxRenderable, id: PanelId, title: string, theme: typeof themes[number], height?: number | `${number}%`) {
  const p = makePanel(id, title, theme, panelLines(id, theme), height)
  parent.add(p)
  return p
}

function renderModal(theme: typeof themes[number]) {
  if (!state.modal) return undefined
  const options = optionsFor(state, state.modal.field, state.modal.scope)
  const agentName = agents.find((agent) => agent.id === state.modal?.scope)?.name
  const scope = state.modal.scope === "global" ? "GLOBAL DEFAULT · FUTURE RUNS" : `${agentName ?? state.modal.scope.toUpperCase()} · FUTURE RUNS`
  const field = state.modal.field === "providerId" ? "Provider" : state.modal.field === "modelId" ? "Model" : "Reasoning Effort"
  const modal = makeBox({
    title: ` ${field.toUpperCase()} CONFIGURATION `,
    titleColor: theme.highlight,
    border: true,
    borderStyle: "rounded",
    borderColor: theme.primary,
    focusedBorderColor: theme.highlight,
    backgroundColor: theme.panel,
    padding: 1,
    flexDirection: "column",
    gap: 1,
    position: "absolute",
    top: "20%",
    left: renderer.width < 70 ? "5%" : "15%",
    width: renderer.width < 70 ? "90%" : "70%",
    zIndex: 100,
    focusable: true,
  })
  text(modal, scope, theme.warning)
  const scroll = new ScrollBoxRenderable(renderer, { flexGrow: 1, scrollY: true, viewportCulling: true, backgroundColor: theme.panel, focusable: false })
  for (const [index, option] of options.entries()) {
    const active = index === state.modal.selected
    const row = new TextRenderable(renderer, {
      content: `${active ? "▸" : " "} ${option.label}${option.description ? `\n   ${option.description}` : ""}`,
      fg: active ? theme.highlight : theme.text,
      bg: active ? theme.selected : theme.panel,
      wrapMode: "word",
    })
    scroll.add(row)
  }
  modal.add(scroll)
  text(modal, "↑/↓ choose · Enter apply to future runs · Esc cancel", theme.secondary)
  return modal
}

function clearScreen() {
  for (const child of screenChildren) {
    screen.remove(child)
    child.destroy()
  }
  screenChildren = []
  focusedTargets = {}
}

function render() {
  const theme = themes[state.themeIndex]
  renderer.setBackgroundColor(theme.background)
  screen.backgroundColor = theme.background
  clearScreen()

  const header = makeBox({ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingLeft: 1, paddingRight: 1, height: 1, backgroundColor: theme.header })
  text(header, "◆ CERBERUS · DEV CONTROL", theme.highlight, { bold: true })
  text(header, renderer.width < 70 ? "v0.0 · OFFLINE · DEMO" : `v${VERSION} · DISCONNECTED · DEMO`, theme.secondary)
  screen.add(header); screenChildren.push(header)

  const width = renderer.width
  const height = renderer.height
  const layoutMode = layoutModeFor(width, height)
  const config = activeConfig()
  const provider = getProvider(config.providerId)
  const model = getModel(config)
  const effort = getEffort(config)
  const settingsRow = lineRow(screen, 1)
  if (width < COMPACT_BREAKPOINT) {
    settingsRow.height = 1
    settingsRow.add(compactChip("provider", "P", provider.label.replace(" · DEMO", ""), theme))
    settingsRow.add(compactChip("model", "M", model.label, theme))
    settingsRow.add(compactChip("reasoning", "R", effort.label, theme))
  } else {
    settingsRow.height = 3
    settingsRow.add(chip("provider", "PROVIDER", provider.label, theme))
    settingsRow.add(chip("model", "MODEL", model.label, theme))
    settingsRow.add(chip("reasoning", "REASONING EFFORT", effort.label, theme))
  }
  screenChildren.push(settingsRow)

  const usageSummary = makeBox({
    title: " PROVIDER USAGE ",
    titleColor: state.focused === "usage" ? theme.highlight : theme.secondary,
    border: true,
    borderStyle: "rounded",
    borderColor: state.focused === "usage" ? theme.primary : theme.border,
    focusedBorderColor: theme.highlight,
    backgroundColor: theme.panel,
    paddingLeft: 1,
    paddingRight: 1,
    flexDirection: "column",
    height: state.usageExpanded && layoutMode !== "minimum" ? 8 : 3,
    focusable: true,
  })
  const demoTokens = usageDemo.tokens
  if (state.usageExpanded && layoutMode !== "minimum") {
    const narrow = width < 100
    const currentModel = getModel(config)
    const contextPercent = currentModel.contextTokens === null ? null : Math.round(usageDemo.context.used / currentModel.contextTokens * 100)
    text(usageSummary, "DEMONSTRATION DATA · no live provider account", theme.warning)
    text(usageSummary, narrow
      ? `Tokens In ${formatCount(demoTokens.input)} · Out ${formatCount(demoTokens.output)} · Total ${formatCount(demoTokens.total)}`
      : `Tokens In ${formatCount(demoTokens.input)} · Out ${formatCount(demoTokens.output)} · Cache ${formatCount(demoTokens.cachedInput)} · Reason ${formatCount(demoTokens.reasoningOutput)} · Total ${formatCount(demoTokens.total)}`, theme.text, { wrap: "none" })
    text(usageSummary, contextPercent === null
      ? "Context window unavailable · separate from subscription limits"
      : `Context ${formatCount(usageDemo.context.used)} / ${formatCount(currentModel.contextTokens!)} · ${contextPercent}% occupied`, theme.text, { wrap: "none" })
    text(usageSummary, "Demo limit: 72% available · renews 2026-12-22 · simulated", theme.text, { wrap: "none" })
    text(usageSummary, "Tab to Provider Usage for breakdown · U collapse", theme.secondary)
  } else if (state.usageExpanded) {
    text(usageSummary, "DEMO usage details return after resize · focus and selection preserved", theme.warning, { wrap: "none" })
  } else {
    text(usageSummary, `DEMO · In ${formatCount(demoTokens.input)} · Out ${formatCount(demoTokens.output)} · Total ${formatCount(demoTokens.total)} · U details`, theme.secondary, { wrap: "none" })
  }
  focusedTargets.usage = usageSummary
  screen.add(usageSummary); screenChildren.push(usageSummary)

  const content = makeBox({ flexDirection: "column", gap: 1, flexGrow: 1, minHeight: 0 })
  if (layoutMode === "minimum") {
    const warning = makePanel("tickets", "TERMINAL TOO SMALL", theme, [
      { text: `Current size: ${width} columns × ${height} rows.` },
      { text: `Minimum usable size: ${MIN_WIDTH} × ${MIN_HEIGHT}. Resize the terminal; focus and selection are preserved.`, tone: theme.warning, wrap: "word" },
    ])
    content.add(warning)
  } else if (layoutMode === "compact") {
    addTabs(content, theme, true)
    addContentPanel(content, state.focused, displayPanelLabel(state.focused).toUpperCase(), theme)
  } else if (layoutMode === "wide") {
    const upper = makeBox({ flexDirection: "row", gap: 1, flexGrow: 1, minHeight: 0 })
    upper.add(addContentPanel(upper, "agents", "AGENTS", theme))
    upper.add(addContentPanel(upper, "tickets", "TICKETS", theme))
    upper.add(addContentPanel(upper, "activity", "ACTIVITY", theme))
    const lower = makeBox({ flexDirection: "row", gap: 1, height: "34%", minHeight: 7 })
    lower.add(addContentPanel(lower, state.focused === "usage" ? "usage" : "details", state.focused === "usage" ? "PROVIDER USAGE · DEMO" : "TICKET DETAILS", theme))
    content.add(upper); content.add(lower)
  } else {
    addTabs(content, theme, width < 110)
    const upper = makeBox({ flexDirection: "row", gap: 1, flexGrow: 1, minHeight: 0 })
    upper.add(addContentPanel(upper, "agents", "AGENTS", theme))
    upper.add(addContentPanel(upper, "tickets", "TICKETS", theme))
    const lower = makeBox({ flexDirection: "row", gap: 1, flexGrow: 1, minHeight: 0 })
    lower.add(addContentPanel(lower, "activity", "ACTIVITY", theme))
    lower.add(addContentPanel(lower, state.focused === "usage" ? "usage" : "details", state.focused === "usage" ? "PROVIDER USAGE · DEMO" : "TICKET DETAILS", theme))
    content.add(upper); content.add(lower)
  }
  screen.add(content); screenChildren.push(content)

  const footer = addFooter(theme, width)
  screen.add(footer); screenChildren.push(footer)

  const modal = renderModal(theme)
  if (modal) {
    screen.add(modal)
    screenChildren.push(modal)
  }
  const focusTarget = modal ?? focusedTargets[state.focused]
  focusTarget?.focus()
}

function resizeLayout() {
  // State and current panel stay intact; only the visible arrangement is recomputed.
  render()
}

renderer.on("resize", resizeLayout)
renderer.keyInput.on("keypress", (key) => {
  const result = handleKey(state, key, renderer.width)
  state = result.state
  if (result.effect === "quit") {
    renderer.destroy()
    return
  }
  render()
})

render()

