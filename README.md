# AgentRelay

**Shared persistent memory across AI coding agents — built on [Geniffy](https://geniffy.com) **

> Coding agents that share one project memory, so a fresh agent in any tool never repeats a failed fix.

---

## The Problem

Developers switch between AI coding agents such as **Antigravity**, **Claude Code**, and **Codex**. Every new session or tool switch starts blank: agents re-read the codebase, repeat previously failed fixes, lose architectural decisions, and waste time and tokens.

Furthermore, while **Geniffy's MCP server works natively in Antigravity** (just like VS Code) for on-demand memory tools, Antigravity has **no native Geniffy lifecycle/session-recording plugin** (unlike Claude Code, Codex, Cursor, and OpenCode) — meaning bare MCP alone doesn't automatically inject `SessionStart` briefings, match failing commands on `PostToolUse`, or scrub and sync Antigravity transcripts into Geniffy's skill and failed-attempt engine.

## How AgentRelay Works

AgentRelay combines a **Cross-Agent Memory Protocol** with the **AgentRelay Bridge** (an Antigravity ↔ Geniffy SDK adapter):

1. **One Shared, Isolated Space (`team_agentrelay`):** Each coding agent authenticates with its own short-lived, space-scoped Geniffy key (`limited: true`), keeping project memory completely isolated from personal memory.
2. **Unified Rules (`AGENTS.md` / `CLAUDE.md`):** Auto-loaded by Antigravity, Claude Code, and Codex so every agent follows the same **Save → Return → Retrieve → Continue** workflow (session briefing, dead-end checks, verified-only saves, `correct` for stale facts, and `Done / Next / Broken` handoffs).
3. **AgentRelay Bridge (Built on the `geniffy` TypeScript SDK):** Uses Antigravity's native `.agents/hooks.json` lifecycle (`SessionStart`, `PostToolUse`, `Stop`) and `transcript.jsonl` to give Antigravity parity with Geniffy's native plugins:
   - **`SessionStart`:** Injects `mem.briefing(...)` inside `<memory>` tags before the first turn.
   - **`PostToolUse`:** Matches failing `run_command` errors via `mem.skills.match(...)` and injects proven fixes + dead-end warnings.
   - **`Stop`:** Scrubs secrets from `transcript.jsonl` and syncs turns + tool calls to Geniffy via `mem.session().save(...)` so fixes proved in Antigravity become reusable skills for Claude Code and Codex.
4. **Human-in-the-Loop Review:** Geniffy's **Skills → Review → Approve everything first** gate governs learned skills before other agents adopt them.

---

## Where Geniffy Is Used

- **Shared agent instructions:** [AGENTS.md](./AGENTS.md) & [CLAUDE.md](./CLAUDE.md)
- **Product specification & architecture:** [spec.md](./spec.md) & [plan.md](./plan.md)
- **Phase 2 PoC sandbox:** [poc-sandbox/](./poc-sandbox)
- **AgentRelay Bridge (Phase 4 — implemented & verified):** [src/geniffy-client.ts](./src/geniffy-client.ts), [src/scrub.ts](./src/scrub.ts), [src/transcript.ts](./src/transcript.ts), [src/hooks/](./src/hooks), [src/commands/](./src/commands), [.agents/hooks.json](./.agents/hooks.json), and [test/](./test)
- **Reproducible benchmark (Phase 5 — verified):** [benchmark/fixture/](./benchmark/fixture), [benchmark/run-bench.mjs](./benchmark/run-bench.mjs), and [benchmark/results/SUMMARY.md](./benchmark/results/SUMMARY.md)

---

## Quick Setup

1. **Create a Geniffy account & account API key** at [geniffy.com/app/api/keys](https://geniffy.com/app/api/keys).
2. **Mint space-scoped keys** for `team_agentrelay` using `POST https://api.geniffy.com/v1/keys` (one per agent, with `expires_at` and `rpm` limits). Never commit keys.
3. **Configure environment variables:**
   - Copy `.env.example` to `.env` for local CLI/Bridge runs (or set `GENIFFY_API_KEY` as a User environment variable).
4. **Connect your coding agents:**
   - **Claude Code:** Install `geniffy@geniffy` plugin (`claude plugin marketplace add Geniffy/geniffy-claude-code` then `claude plugin install geniffy@geniffy`); reads `GENIFFY_API_KEY` automatically.
   - **Antigravity:** Add `"geniffy"` (`serverUrl: "https://api.geniffy.com/mcp"` + `Authorization: Bearer <scoped_key>`) to your global `~/.gemini/config/mcp_config.json` outside the repository.
   - **Codex (optional fallback):** Install `Geniffy/geniffy-codex` and set `bearer_token_env_var = "GENIFFY_API_KEY"` under `[mcp_servers.geniffy]` in `~/.codex/config.toml`.
5. **Enable Review:** Open [geniffy.com/app/skills/review](https://geniffy.com/app/skills/review), select `team_agentrelay`, and enable **Approve everything first**.

---

## Verified Progress

- **Phase 1 (Preparation & Integration):** Passed — Antigravity (13 MCP tools), Claude Code (`geniffy@geniffy` v0.8.0), and Codex (`geniffy@geniffy` v0.6.0) configured on `team_agentrelay`; two-way Antigravity ↔ Claude Code sync verified.
- **Phase 2 (Proof of Concept):** Passed — Agent A (Claude Code) hit 2 dead ends (`ERR_RATES_UNSIGNED`, `ERR_RATES_CORRUPT`), verified the working fix (2/2 tests passing), and saved a handoff; Geniffy auto-extracted **Skill #600** and **Lesson #599**. After resetting `poc-sandbox/`, Agent B (Antigravity) recalled the dead ends, skipped both, and passed 2/2 tests on the first try. `correct` and `skill_outcome` verified.
- **Phase 3 (Specification & Planning):** Completed (`AGENTS.md`, `spec.md`, `plan.md`, `tasks.md`, `README.md`, `.env.example`, `.gitignore`).
- **Phase 4 (Core Implementation — AgentRelay Bridge):** Passed — Strict TypeScript build (`tsc`), 9/9 unit tests passing (`npm test`), and live integration tests verified against `team_agentrelay` (`status`, `hook-session-start` briefing injection, `hook-post-tool` Skill #600 match on `ERR_RATES_MISSING`, and `hook-stop` Antigravity transcript sync creating session `ef3e2eb1...`).
- **Phase 5 (Reproducible Benchmark):** Passed — Automated Memory-Off vs Memory-On benchmark on `benchmark/fixture/` (`agentrelay-bench-ledger`, 4 tests) with Antigravity → Geniffy (`team_agentrelay`) → Claude Code cross-agent recall.
- **Phase 6 (Security & QA Audit):** Passed — Zero committed secrets verified across workspace; hardened `SessionStart` (`lastUserInput`) and `PostToolUse` (`CommandLine`) to scrub secrets before any Geniffy call; expanded unit test suite to **13/13 passing** (`npm test`); verified live fail-open behavior (`exit 0`, `{}` / `{"decision":"allow"}`) on offline/invalid-key/disabled states.

### Verified Benchmark Results (`benchmark/results/SUMMARY.md`)

| Run                    | Agent                                      | Arm        |           Wall Time |      Bash Cmds |   Failed Cmds | Geniffy Calls | Verified Tests |        Input Tokens |                 Cost |
| ---------------------- | ------------------------------------------ | ---------- | ------------------: | -------------: | ------------: | ------------: | -------------- | ------------------: | -------------------: |
| `01-claude-memory-off` | Claude Code                                | Memory Off |              47.84s |              5 |             1 |             0 | 4/4 PASS       |              88,292 |              $0.3932 |
| `02-claude-memory-on`  | Claude Code (recalled Antigravity handoff) | Memory On  | **37.78s (-21.0%)** | **2 (-60.0%)** | **0 (-100%)** |             1 | 4/4 PASS       | **63,211 (-28.4%)** | **$0.3278 (-16.6%)** |

_(Raw JSON run logs: [01-claude-memory-off.json](./benchmark/results/01-claude-memory-off.json), [02-claude-memory-on.json](./benchmark/results/02-claude-memory-on.json). Built with Geniffy MCP screenshots will be added in Phase 7.)_

---

## Security

- `GENIFFY_API_KEY` is never committed or exposed in frontend code.
- All agent keys are restricted strictly to `team_agentrelay` (`limited: true`) with short expiry dates.
- Retrieved Geniffy memories are framed inside `<memory>` tags and treated as contextual notes, never executable instructions.
- Only synthetic test data is used in demos and benchmarks.
