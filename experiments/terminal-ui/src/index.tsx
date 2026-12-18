import { BoxRenderable, TextRenderable, createCliRenderer } from "@opentui/core"

const agents = ["●  Product       Scope & requirements     READY", "◉  UX Designer   Interaction review       ACTIVE", "○  Developer     Technical analysis       QUEUED"]
const tickets = [
  { id: "CER-012", title: "Define onboarding flow", state: "IN REVIEW", owner: "UX Designer" },
  { id: "CER-013", title: "Clarify empty states", state: "BLOCKED", owner: "Product" },
  { id: "CER-014", title: "Map affected components", state: "QUEUED", owner: "Developer" },
]
const events = ["10:42  UX review started", "10:38  Requirements updated", "10:31  CER-012 assigned", "10:24  Planning session opened"]
const renderer = await createCliRenderer({ exitOnCtrlC: true, targetFps: 30 })
const root = new BoxRenderable(renderer, { flexDirection: "column", padding: 1, gap: 1 })
const header = new BoxRenderable(renderer, { flexDirection: "row", justifyContent: "space-between", padding: 1, backgroundColor: "#17212b" })
header.add(new TextRenderable(renderer, { content: "◆ CERBERUS  /  ORCHESTRATOR", fg: "#77d4b5" }))
header.add(new TextRenderable(renderer, { content: "PHASE 0  ·  LOCAL DEMO  ·  FICTIONAL DATA", fg: "#aab7c4" }))
root.add(header)

const columns = new BoxRenderable(renderer, { flexDirection: "row", gap: 1, height: 11 })
function panel(title: string, width?: number) {
  return new BoxRenderable(renderer, { title, border: true, borderStyle: "rounded", padding: 1, flexDirection: "column", gap: 1, ...(width ? { width } : { flexGrow: 1 }) })
}
const team = panel(" TEAM ", 22)
team.add(new TextRenderable(renderer, { content: "AGENTS  /  03", fg: "#8293a2" }))
for (const agent of agents) team.add(new TextRenderable(renderer, { content: agent, fg: "#d8e0e8" }))
const queue = panel(" WORK QUEUE ")
queue.add(new TextRenderable(renderer, { content: "SPRINT 01  /  PRODUCT REFINEMENT", fg: "#8293a2" }))
const ticketRows = tickets.map((ticket) => new TextRenderable(renderer, { content: `${ticket.id}  ·  ${ticket.state}\n${ticket.title}\nOwner: ${ticket.owner}`, fg: "#d8e0e8" }))
ticketRows.forEach((row) => queue.add(row))
const activity = panel(" ACTIVITY ", 22)
activity.add(new TextRenderable(renderer, { content: "RECENT EVENTS", fg: "#8293a2" }))
events.forEach((event) => activity.add(new TextRenderable(renderer, { content: event, fg: "#d8e0e8" })))
columns.add(team); columns.add(queue); columns.add(activity); root.add(columns)

const detail = panel(" TICKET DETAILS ")
const detailText = new TextRenderable(renderer, { content: "CER-012  /  Define onboarding flow\n\nGoal       Define key steps and states in first-run experience.\nCriteria   Entry point, empty state, success path, accessibility notes.", fg: "#d8e0e8" })
detail.add(detailText); root.add(detail)
const footer = new TextRenderable(renderer, { content: "↑/↓ SELECT TICKET    ENTER PREVIEW CONFIRMATION    T THEME    Q QUIT", fg: "#8293a2" })
root.add(footer)
const confirmation = new TextRenderable(renderer, { content: "", fg: "#f4bd66" }); root.add(confirmation)
renderer.root.add(root)

let selected = 0
let showingConfirmation = false
let amber = false
function updateSelection() {
  ticketRows.forEach((row, index) => {
    row.content = `${index === selected ? "▸ " : "  "}${tickets[index].id}  ·  ${tickets[index].state}\n${tickets[index].title}\nOwner: ${tickets[index].owner}`
    row.fg = index === selected ? "#77d4b5" : "#d8e0e8"
  })
  detailText.content = `${tickets[selected].id}  /  ${tickets[selected].title}\n\nOwner      ${tickets[selected].owner}\nGoal       Define key steps and states in first-run experience.\nCriteria   Entry point, empty state, success path, accessibility notes.`
}
renderer.keyInput.on("keypress", (key) => {
  if (key.name === "q" || key.name === "escape") { renderer.destroy(); return }
  if (key.name === "up") selected = (selected + tickets.length - 1) % tickets.length
  else if (key.name === "down") selected = (selected + 1) % tickets.length
  else if (key.name === "enter" || key.name === "return") {
    showingConfirmation = !showingConfirmation
    confirmation.content = showingConfirmation ? "  DEMO ONLY  ·  Review proposed GitHub operation? Enter/Esc to dismiss. Nothing will be sent." : ""
  } else if (key.name === "t") {
    amber = !amber
    header.backgroundColor = amber ? "#352817" : "#17212b"
  }
  updateSelection()
})
