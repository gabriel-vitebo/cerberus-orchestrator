import assert from "node:assert/strict"
import { checkLimits, parseJsonl, parseStructuredOutput } from "./harness.js"

const checks: Array<[string, () => void]> = []
function test(name: string, check: () => void) { checks.push([name, check]) }

test("parses JSONL events and rejects malformed lines", () => {
  assert.equal(parseJsonl('{"type":"thread.started"}\n{"type":"turn.completed"}', 1000).events?.length, 2)
  assert.equal(parseJsonl('{bad}', 1000).error?.kind, "invalid_jsonl")
})
test("surfaces provider errors and enforces stdout bounds", () => {
  assert.equal(parseJsonl('{"type":"error","message":"fixture error"}', 1000).error?.kind, "provider_error")
  assert.equal(parseJsonl('{"type":"x"}', 2).error?.kind, "limit_exceeded")
})
test("validates structured AgentResult and schema failures", () => {
  const good = { schemaVersion: "1", resultId: "r1", ticketId: "t1", requirementRevision: 0, contextSnapshotId: "c1", executionOutcome: "succeeded", evaluation: { decision: "approved", rationale: "ok", summary: "ok" } }
  assert.equal(parseStructuredOutput(JSON.stringify(good)).data?.ticketId, "t1")
  assert.equal(parseStructuredOutput('{"executionOutcome":"done"}').error?.kind, "invalid_output")
})
test("enforces elapsed-time and output limits", () => {
  assert.equal(checkLimits(100, 200, 50, 0, 100)?.kind, "limit_exceeded")
  assert.equal(checkLimits(100, 110, 100, 101, 100)?.kind, "limit_exceeded")
  assert.equal(checkLimits(100, 110, 100, 100, 100), undefined)
})

for (const [name, check] of checks) {
  check()
  console.log(`PASS ${name}`)
}
console.log(`${checks.length} harness checks passed`)
