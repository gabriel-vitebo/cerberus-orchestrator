import { spawn } from "node:child_process"
import { cp, mkdtemp, readFile, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { checkLimits, parseJsonl, parseStructuredOutput } from "./harness.js"

const root = resolve(import.meta.dirname, "..")
const sourceFixture = join(root, "fixture")
const temp = await mkdtemp(join(tmpdir(), "cerberus-codex-fixture-"))
const fixture = join(temp, "fixture")
await cp(sourceFixture, fixture, { recursive: true })
const outputPath = join(temp, "result.json")
const maxBytes = 64 * 1024
const timeoutMs = 30_000
const started = Date.now()
const child = spawn("codex", ["exec", "--cd", fixture, "--sandbox", "read-only", "--json", "--output-schema", join(root, "agent-result.schema.json"), "--output-last-message", outputPath, "Return a valid AgentResult JSON for the provided fixture. Do not write files."], { stdio: ["ignore", "pipe", "inherit"] })
const chunks: Buffer[] = []
let bytes = 0
let exceeded = false
child.stdout.on("data", (chunk: Buffer) => {
  bytes += chunk.length
  if (bytes > maxBytes || Date.now() - started > timeoutMs) {
    exceeded = true
    child.kill("SIGTERM")
  } else chunks.push(chunk)
})
const timer = setTimeout(() => { exceeded = true; child.kill("SIGTERM") }, timeoutMs)
const code: number | null = await new Promise((resolveCode, reject) => {
  child.once("error", reject)
  child.once("close", resolveCode)
})
clearTimeout(timer)
try {
  const limit = checkLimits(started, Date.now(), timeoutMs, bytes, maxBytes)
  if (exceeded || limit) throw new Error(limit?.message ?? "execution limit exceeded")
  const parsedEvents = parseJsonl(Buffer.concat(chunks).toString("utf8"), maxBytes)
  if (parsedEvents.error) throw new Error(`${parsedEvents.error.kind}: ${parsedEvents.error.message}`)
  if (code !== 0) throw new Error(`Codex exited with code ${code}`)
  const fixtureEntries = await readdir(fixture)
  const sourceEntries = await readdir(sourceFixture)
  if (fixtureEntries.length !== sourceEntries.length || fixtureEntries.some((entry) => !sourceEntries.includes(entry))) {
    throw new Error("read-only fixture contents changed")
  }
  for (const entry of sourceEntries) {
    const [before, after] = await Promise.all([readFile(join(sourceFixture, entry)), readFile(join(fixture, entry))])
    if (!before.equals(after)) throw new Error(`read-only fixture file changed: ${entry}`)
  }
  const structured = parseStructuredOutput(await readFile(outputPath, "utf8"))
  if (structured.error) throw new Error(`${structured.error.kind}: ${structured.error.message}`)
  console.log(JSON.stringify({ eventCount: parsedEvents.events?.length ?? 0, result: structured.data }))
} finally {
  await rm(temp, { recursive: true, force: true })
}
