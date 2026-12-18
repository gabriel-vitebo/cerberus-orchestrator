export type EffortOption = { id: string; label: string; description: string }
export type DemoModel = { id: string; label: string; contextTokens: number | null; efforts: EffortOption[] }
export type DemoProvider = { id: string; label: string; connection: string; models: DemoModel[] }
export type ModelConfig = { providerId: string; modelId: string; effortId: string }

const effort = (id: string, label: string): EffortOption => ({ id, label, description: `${label} · simulated capability` })

export const demoProviders: DemoProvider[] = [
  {
    id: "codex-demo",
    label: "Codex CLI · DEMO",
    connection: "SIMULATED · no CLI connection",
    models: [
      { id: "demo-codex-a", label: "Demo Codex A", contextTokens: 256_000, efforts: [effort("low", "Low"), effort("balanced", "Balanced"), effort("deep", "Deep")] },
      { id: "demo-codex-b", label: "Demo Codex B", contextTokens: 128_000, efforts: [effort("balanced", "Balanced"), effort("deep", "Deep"), effort("max", "Max")] },
    ],
  },
  {
    id: "local-demo",
    label: "Local Runtime · DEMO",
    connection: "SIMULATED · no local process",
    models: [
      { id: "demo-local-small", label: "Demo Local Small", contextTokens: 64_000, efforts: [effort("fast", "Fast"), effort("balanced", "Balanced")] },
      { id: "demo-local-unknown", label: "Demo Local Unknown Window", contextTokens: null, efforts: [effort("balanced", "Balanced")] },
    ],
  },
]

export const agents = [
  { id: "product", name: "Product", role: "Scope & requirements", state: "READY" },
  { id: "ux", name: "UX Designer", role: "Interaction review", state: "ACTIVE" },
  { id: "developer", name: "Developer", role: "Technical analysis", state: "QUEUED" },
  { id: "documentation", name: "Documentation", role: "Docs impact", state: "IDLE" },
]

export const tickets = [
  { id: "CER-012", title: "Define onboarding flow", state: "IN REVIEW", owner: "UX Designer", session: "session-demo-021", pinnedModel: "Demo Codex A", pinnedEffort: "Balanced", summary: "Define entry point, empty state, success path and accessibility notes." },
  { id: "CER-013", title: "Clarify empty states", state: "BLOCKED", owner: "Product", session: "session-demo-022", pinnedModel: "Demo Codex B", pinnedEffort: "Deep", summary: "Resolve the recovery behavior before UX can continue." },
  { id: "CER-014", title: "Map affected components", state: "QUEUED", owner: "Developer", session: "Not started", pinnedModel: "Not started", pinnedEffort: "Not started", summary: "Identify affected areas and read-only analysis steps." },
  { id: "CER-015", title: "Document onboarding changes", state: "QUEUED", owner: "Documentation", session: "Not started", pinnedModel: "Not started", pinnedEffort: "Not started", summary: "Identify user-facing documentation affected by the approved flow." },
]

export const activity = [
  "10:42  UX review started · DEMO",
  "10:38  Requirements updated · DEMO",
  "10:31  CER-012 assigned · DEMO",
  "10:24  Planning session opened · DEMO",
  "10:12  Product scope accepted · DEMO",
  "09:58  CER-015 queued · DEMO",
  "09:41  Context snapshot captured · DEMO",
  "09:22  Workspace initialized · DEMO",
  "09:11  Agent definitions loaded · DEMO",
  "08:56  Provider profile selected · DEMO",
  "08:40  Planning cycle created · DEMO",
]

export const usageDemo = {
  label: "DEMONSTRATION DATA · not connected to provider account",
  tokens: { input: 178_420, output: 42_180, cachedInput: 63_000, reasoningOutput: 12_400, total: 220_600 },
  context: { used: 61_100 },
  limits: [
    { name: "Demo weekly window", availablePercent: 72, renewsAt: "2026-12-22 09:00 BRT · simulated" },
    { name: "Demo short window", availablePercent: 48, renewsAt: "2026-12-18 13:00 BRT · simulated" },
  ],
  byAgent: ["UX Designer · 91,200", "Product · 64,800", "Developer · 43,300", "Documentation · 21,300"],
  byTicket: ["CER-012 · 91,200", "CER-013 · 64,800", "CER-014 · 43,300", "CER-015 · 21,300"],
  bySession: ["session-demo-021 · 91,200", "session-demo-022 · 64,800", "session-demo-023 · 43,300", "session-demo-024 · 21,300", "Not started · unavailable"],
  refreshedAt: "2026-12-18 10:42 BRT · simulated",
}

export const formatCount = (count: number) => new Intl.NumberFormat("en-US").format(count)
