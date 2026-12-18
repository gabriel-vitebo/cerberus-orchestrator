# Model Configuration and Usage Monitoring

**Status:** Approved Phase 0 experience requirements; mock-only UI prototype. No production provider integration is approved here.

## Requirements

- Global defaults and per-agent configuration snapshots cover provider, model and reasoning effort. Agents without a snapshot follow global defaults; editing one agent pins its complete provider/model/effort tuple for future runs. Available models and effort levels come from each provider/model's runtime capability catalog; do not assume one universal list.
- Changes create defaults for future executions only. A running execution keeps its pinned provider/model/effort; ticket results, sessions and historical usage records remain immutable.
- The TUI provides a keyboard-accessible configuration picker and clearly identifies whether a change affects global defaults or one agent.
- The usage view reports input/output tokens, cached tokens and reasoning tokens where a provider exposes them; total tokens; aggregation by agent, ticket and session; context-window capacity/occupancy; provider account limits, available percentages, reset time and last refresh when authoritative data exists.
- Token consumption, model context-window occupancy and provider account limits are distinct measures. Never infer account limits from token counts without a documented relation.
- Show progress bars for account-limit availability. For any absent metric, display that it is unavailable. Mark all Phase 0 demonstration data as simulated.
- A provider may expose only some usage scopes or measures. Preserve provider-native provenance and scope; do not claim that account totals are ticket/agent totals.

## OpenAI Codex evidence

The Codex App Server protocol documents `model/list`, including the models available to the current provider/account and each model's `supportedReasoningEfforts`; use returned data rather than a hard-coded catalog. `turn/start` accepts model and effort per execution. Thread token-usage update notifications include token usage and model context-window information. `account/rateLimits/read` and updates expose provider account-limit snapshots including used percentage/window/reset time where available; the UI may derive available percentage as `100 - usedPercent` from that same snapshot. `account/usage/read` provides account usage data where supported by the authenticated provider.

These are provider-specific capabilities. Availability can depend on account/auth mode and configured provider. Account-level limits are not derived from thread token totals. Thread usage can be associated with a Cerberus ticket/agent only if Cerberus maintains the corresponding immutable thread-to-run mapping; aggregate account usage alone does not establish that attribution.

The reviewed Codex protocol does not expose a resolved auto-compaction threshold through the app-server usage snapshot, so context-window percentage is not the threshold at which Codex compacts. Treat that threshold as unavailable unless a documented API later provides it; this also appears in the [public Codex issue tracking auto-compaction limit reporting](https://github.com/openai/codex/issues/48616).

Sources: [Codex App Server documentation](https://developers.openai.com/codex/app-server/), [Codex App Server protocol and implementation](https://github.com/openai/codex/tree/main/codex-rs/app-server-protocol), [Codex JSONL event processor](https://github.com/openai/codex/blob/main/codex-rs/exec/src/event_processor_with_jsonl_output.rs).

## Phase 0 status

- **Documented:** Codex App Server model catalog/reasoning capabilities, per-turn model selection, thread token-usage notifications, account rate limits and account usage reads. These findings have not been exercised against an authenticated app-server instance in this workspace.
- **Implemented in prototype:** local mock-only global/agent provider/model/effort settings, catalog-dependent options, future-run-only updates, pinned historical demo records, collapsible usage summary, detailed usage view, context occupancy and separate quota bars.
- **Tested:** in-memory configuration scope and catalog behavior, preservation of pinned demo records, layout/state logic and type correctness. No real provider model, quota, token event, or refresh data was queried.
- **Unavailable:** authoritative per-agent/per-ticket/per-session breakdown from Codex account usage alone; resolved Codex auto-compaction threshold from its current documented usage data; any live metrics when no provider account data is available.
- **Simulated:** every provider name/status, model catalog, effort capability, agent/ticket/session, token count, context count, account-limit percentage, reset time and refresh time visible in the prototype.
- **Pending architecture decision:** whether to add a Codex-specific App Server adapter alongside provider-neutral adapters, and how to model optional provider capabilities/provenance. This specification does not change the provider adapter contract.
