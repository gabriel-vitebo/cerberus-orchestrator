import { activity, agents, demoProviders, tickets, usageDemo, type DemoModel, type DemoProvider, type EffortOption, type ModelConfig } from "./demo-data.js"
import { themes } from "./theme.js"

export type PanelId = "provider" | "model" | "reasoning" | "usage" | "agents" | "tickets" | "activity" | "details"
export type ConfigField = "providerId" | "modelId" | "effortId"
export type ModalState = { field: ConfigField; scope: "global" | string; selected: number; returnFocus: PanelId }

export interface DashboardState {
  focused: PanelId
  selectedAgent: number
  selectedTicket: number
  themeIndex: number
  usageExpanded: boolean
  scroll: Record<"usage" | "activity" | "details", number>
  globalConfig: ModelConfig
  agentOverrides: Record<string, Partial<ModelConfig>>
  modal: ModalState | null
  notice: string
}

export const panelOrder: PanelId[] = ["provider", "model", "reasoning", "usage", "agents", "tickets", "activity", "details"]
const usageLineCount = 4 + 1 + usageDemo.byAgent.length + 1 + usageDemo.byTicket.length + 1 + usageDemo.bySession.length + 2 + 1 + usageDemo.limits.length + 2

export function createInitialState(): DashboardState {
  return {
    focused: "tickets",
    selectedAgent: 0,
    selectedTicket: 0,
    themeIndex: 0,
    usageExpanded: false,
    scroll: { usage: 0, activity: 0, details: 0 },
    globalConfig: { providerId: "codex-demo", modelId: "demo-codex-a", effortId: "balanced" },
    agentOverrides: { ux: { providerId: "codex-demo", modelId: "demo-codex-b", effortId: "deep" } },
    modal: null,
    notice: "All displayed providers, usage and activity are simulated demo data.",
  }
}

export function effectiveConfig(state: DashboardState, agentId?: string): ModelConfig {
  return { ...state.globalConfig, ...(agentId ? state.agentOverrides[agentId] : {}) }
}

export function selectedScope(state: DashboardState): "global" | string {
  return state.focused === "agents" ? agents[state.selectedAgent].id : "global"
}

export function configForScope(state: DashboardState, scope: "global" | string): ModelConfig {
  return scope === "global" ? state.globalConfig : effectiveConfig(state, scope)
}

export function optionsFor(state: DashboardState, field: ConfigField, scope: "global" | string): Array<{ id: string; label: string; description?: string }> {
  const current = configForScope(state, scope)
  if (field === "providerId") return demoProviders.map((provider) => ({ id: provider.id, label: provider.label, description: provider.connection }))
  const provider = getProvider(current.providerId)
  if (field === "modelId") return provider.models.map((model) => ({ id: model.id, label: model.label, description: `${model.contextTokens === null ? "Context window unavailable" : `${model.contextTokens.toLocaleString("en-US")} context · demo capability data`}` }))
  return getModel(current).efforts.map((item) => ({ id: item.id, label: item.label, description: item.description }))
}

export function openConfig(state: DashboardState, field: ConfigField): DashboardState {
  const scope = selectedScope(state)
  const current = configForScope(state, scope)
  const options = optionsFor(state, field, scope)
  const selected = Math.max(0, options.findIndex((item) => item.id === current[field]))
  return { ...state, modal: { field, scope, selected, returnFocus: state.focused } }
}

export function commitConfig(state: DashboardState): DashboardState {
  if (!state.modal) return state
  const modal = state.modal
  const option = optionsFor(state, modal.field, modal.scope)[modal.selected]
  if (!option) return { ...state, modal: null }
  const config = configForScope(state, modal.scope)
  const next = { ...config, [modal.field]: option.id }
  if (modal.field === "providerId") {
    const provider = getProvider(next.providerId)
    if (!provider.models.some((item) => item.id === next.modelId)) {
      next.modelId = provider.models[0].id
      next.effortId = provider.models[0].efforts[0].id
    }
  }
  if (modal.field === "modelId") {
    const model = getModel(next)
    if (!model.efforts.some((item) => item.id === next.effortId)) next.effortId = model.efforts[0].id
  }
  const stateWithConfig = modal.scope === "global"
    ? { ...state, globalConfig: next }
    : { ...state, agentOverrides: { ...state.agentOverrides, [modal.scope]: next } }
  const label = modal.scope === "global" ? "global defaults" : `${agents.find((agent) => agent.id === modal.scope)?.name ?? modal.scope} override`
  const changed = modal.field === "providerId" ? getProvider(next.providerId).label : modal.field === "modelId" ? getModel(next).label : getEffort(next).label
  return { ...stateWithConfig, modal: null, notice: `${label}: ${changed} set for future runs. Existing sessions keep their pinned settings.` }
}

export function handleKey(state: DashboardState, key: { name: string; shift?: boolean }, width: number): { state: DashboardState; effect?: "quit" } {
  if (state.modal) {
    if (key.name === "escape") return { state: { ...state, focused: state.modal.returnFocus, modal: null, notice: "Configuration cancelled; no future-run settings changed." } }
    const options = optionsFor(state, state.modal.field, state.modal.scope)
    if (key.name === "up") return { state: { ...state, modal: { ...state.modal, selected: (state.modal.selected + options.length - 1) % options.length } } }
    if (key.name === "down") return { state: { ...state, modal: { ...state.modal, selected: (state.modal.selected + 1) % options.length } } }
    if (key.name === "enter" || key.name === "return") return { state: commitConfig(state) }
    return { state }
  }

  if (key.name === "q") return { state, effect: "quit" }
  if (key.name === "tab") {
    const direction = key.shift ? -1 : 1
    const current = panelOrder.indexOf(state.focused)
    return { state: { ...state, focused: panelOrder[(current + direction + panelOrder.length) % panelOrder.length] } }
  }
  if (key.name === "escape") {
    if (state.focused !== "tickets") return { state: { ...state, focused: "tickets" } }
    return { state }
  }
  if (key.name === "t") return { state: { ...state, themeIndex: (state.themeIndex + 1) % themes.length, notice: `Theme: ${themes[(state.themeIndex + 1) % themes.length].name}.` } }
  if (key.name === "u") return { state: { ...state, usageExpanded: !state.usageExpanded, focused: "usage", notice: "Usage is demonstration data; token totals, context window and provider limits are separate metrics." } }
  if (key.name === "p") return { state: openConfig(state, "providerId") }
  if (key.name === "m") return { state: openConfig(state, "modelId") }
  if (key.name === "r") return { state: openConfig(state, "effortId") }

  if (key.name === "up" || key.name === "down") {
    const delta = key.name === "up" ? -1 : 1
    if (state.focused === "agents") return { state: { ...state, selectedAgent: (state.selectedAgent + delta + agents.length) % agents.length } }
    if (state.focused === "tickets") return { state: { ...state, selectedTicket: (state.selectedTicket + delta + tickets.length) % tickets.length } }
    if (state.focused === "activity" || state.focused === "details" || state.focused === "usage") {
      const current = state.scroll[state.focused]
      const maximum = state.focused === "activity" ? activity.length - 1 : state.focused === "details" ? 12 : usageLineCount - 1
      return { state: { ...state, scroll: { ...state.scroll, [state.focused]: Math.max(0, Math.min(maximum, current + delta)) } } }
    }
  }
  if (key.name === "enter" || key.name === "return") {
    if (state.focused === "agents") return { state: openConfig(state, "providerId") }
    if (state.focused === "tickets") return { state: { ...state, focused: "details" } }
    if (state.focused === "provider") return { state: openConfig(state, "providerId") }
    if (state.focused === "model") return { state: openConfig(state, "modelId") }
    if (state.focused === "reasoning") return { state: openConfig(state, "effortId") }
    if (state.focused === "usage") return { state: { ...state, usageExpanded: !state.usageExpanded } }
  }

  // Width is intentionally part of this pure handler: small terminals retain the same focus and selection,
  // while the renderer changes which panel is visible.
  void width
  return { state }
}

export function getProvider(providerId: string): DemoProvider {
  return demoProviders.find((provider) => provider.id === providerId) ?? demoProviders[0]
}

export function getModel(config: ModelConfig): DemoModel {
  return getProvider(config.providerId).models.find((model) => model.id === config.modelId) ?? getProvider(config.providerId).models[0]
}

export function getEffort(config: ModelConfig): EffortOption {
  return getModel(config).efforts.find((item) => item.id === config.effortId) ?? getModel(config).efforts[0]
}

export const displayPanelLabel = (panel: PanelId) => ({ provider: "Provider", model: "Model", reasoning: "Reasoning Effort", usage: "Provider Usage", agents: "Agents", tickets: "Tickets", activity: "Activity", details: "Ticket Details" })[panel]
