import { z } from "zod"

export const AgentResult = z.object({
  schemaVersion: z.string(),
  resultId: z.string(),
  ticketId: z.string(),
  requirementRevision: z.number().int().nonnegative(),
  contextSnapshotId: z.string(),
  executionOutcome: z.enum(["succeeded", "failed", "cancelled", "timed_out", "interrupted"]),
  evaluation: z.object({
    decision: z.enum(["approved", "changes_requested", "blocked", "needs_human_input", "not_applicable"]),
    rationale: z.string(),
    summary: z.string(),
  }),
}).passthrough()

export const JsonlEvent = z.object({
  type: z.string(),
}).passthrough()

export type HarnessError = { kind: "provider_error" | "invalid_jsonl" | "invalid_output" | "limit_exceeded"; message: string }

export function parseJsonl(text: string, maxBytes: number): { events?: z.infer<typeof JsonlEvent>[]; error?: HarnessError } {
  if (Buffer.byteLength(text) > maxBytes) return { error: { kind: "limit_exceeded", message: "stdout byte limit exceeded" } }
  const events: z.infer<typeof JsonlEvent>[] = []
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue
    let value: unknown
    try { value = JSON.parse(line) } catch { return { error: { kind: "invalid_jsonl", message: `invalid JSON on line ${index + 1}` } } }
    const parsed = JsonlEvent.safeParse(value)
    if (!parsed.success) return { error: { kind: "invalid_jsonl", message: `event on line ${index + 1} has no string type` } }
    if (parsed.data.type === "error") return { error: { kind: "provider_error", message: String(parsed.data.message ?? "Codex emitted an error event") } }
    events.push(parsed.data)
  }
  return { events }
}

export function parseStructuredOutput(text: string): { data?: z.infer<typeof AgentResult>; error?: HarnessError } {
  let value: unknown
  try { value = JSON.parse(text) } catch { return { error: { kind: "invalid_output", message: "structured output is not valid JSON" } } }
  const parsed = AgentResult.safeParse(value)
  return parsed.success ? { data: parsed.data } : { error: { kind: "invalid_output", message: parsed.error.message } }
}

export function checkLimits(startedAt: number, now: number, timeoutMs: number, outputBytes: number, maxOutputBytes: number): HarnessError | undefined {
  if (now - startedAt > timeoutMs) return { kind: "limit_exceeded", message: "wall clock timeout exceeded" }
  if (outputBytes > maxOutputBytes) return { kind: "limit_exceeded", message: "stdout byte limit exceeded" }
}
