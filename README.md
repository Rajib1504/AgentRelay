# AgentRelay

**Shared persistent memory across AI coding agents — built on [Geniffy](https://geniffy.com).**

> Coding agents that share one project memory, so a fresh agent in any tool never repeats a failed fix.

**Live Control Plane:** [https://agent.rajibdev.me/](https://agent.rajibdev.me/)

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
- **AgentRelay Bridge (implemented & verified):** [src/geniffy-client.ts](./src/geniffy-client.ts), [src/scrub.ts](./src/scrub.ts), [src/transcript.ts](./src/transcript.ts), [src/hooks/](./src/hooks), [src/commands/](./src/commands), [.agents/hooks.json](./.agents/hooks.json), and [test/](./test) (`14/14` tests passing, including `agentrelay init`)
- **AgentRelay Control Plane UI ([https://agent.rajibdev.me/](https://agent.rajibdev.me/) · local `npm run ui` → `http://localhost:3847`):** [control-plane/src/app/](./control-plane/src/app) (Next.js App Router, TypeScript, Tailwind CSS v4, TanStack Query, Lucide React, Recharts) — 9 server-side Route Handlers (`api/status`, `api/memories`, `api/memories/[id]`, `api/sources/[id]`, `api/sessions`, `api/handoffs`, `api/skills`, `api/recall`, `api/benchmark`) + 6 pages (Overview, Memory Explorer, Sessions & Handoffs, Recall Lab, Benchmark, Setup Guide)
- **Reproducible benchmark (verified):** [benchmark/fixture/](./benchmark/fixture), [benchmark/run-bench.mjs](./benchmark/run-bench.mjs), and [benchmark/results/SUMMARY.md](./benchmark/results/SUMMARY.md)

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
6. **Run Tests, CLI & Local Control Plane:**
   ```bash
   npm test          # Build Bridge & run 14 unit tests
   npm run status    # Verify live team_agentrelay connection & sessions
   npm run ui        # Launch Control Plane on http://localhost:3847
   ```
7. **Reuse in Another Repository:**
   ```bash
   node dist/src/cli.js init --dir /path/to/your-repo --project my-app
   ```

---

## Verified Progress

- **Phase 1 (Preparation & Integration):** Passed — Antigravity (13 MCP tools), Claude Code (`geniffy@geniffy` v0.8.0), and Codex (`geniffy@geniffy` v0.6.0) configured on `team_agentrelay`; two-way Antigravity ↔ Claude Code sync verified.
- **Phase 2 (Proof of Concept):** Passed — Agent A (Claude Code) hit 2 dead ends (`ERR_RATES_UNSIGNED`, `ERR_RATES_CORRUPT`), verified the working fix (2/2 tests passing), and saved a handoff; Geniffy auto-extracted **Skill #600** and **Lesson #599**. After resetting `poc-sandbox/`, Agent B (Antigravity) recalled the dead ends, skipped both, and passed 2/2 tests on the first try. `correct` and `skill_outcome` verified.
- **Phase 3 (Specification & Planning):** Completed (`AGENTS.md`, `spec.md`, `plan.md`, `tasks.md`, `README.md`, `.env.example`, `.gitignore`).
- **Phase 4 (AgentRelay Bridge):** Passed — Strict TypeScript build (`tsc`), **14/14** unit tests passing (`npm test`, including `agentrelay init`), and live integration verified against `team_agentrelay`.
- **Phase 5 (Reproducible Benchmark):** Passed — Automated Memory-Off vs Memory-On benchmark on `benchmark/fixture/` (`agentrelay-bench-ledger`, 4 tests), including both the cross-agent recall run and **controlled identical-prompt parity trials (n = 2 per arm)** with full `.raw.jsonl` transcripts saved.
- **Phase 6 (Security, Control Plane & E2E QA):** Passed — Built & verified the Next.js Control Plane (`npm run ui:build` 0 errors, `127.0.0.1:3847` localhost CSRF guard `403` verified), hardened prompt & command secret scrubbing, verified live fail-open hooks (`exit 0`), and verified full live E2E lifecycle (**Add → Search → Inspect → Recall + Scrubbing → Correct → Forget**).

### Verified Benchmark Results ([SUMMARY.md](./benchmark/results/SUMMARY.md))

#### Controlled Parity Averages (Identical Prompt, Same Agent & Model, `n = 2` per arm)

| Arm | Trials (n) | Mean Wall Time | Mean Bash Cmds | Mean Failed Cmds | Mean Input Tokens | Mean Cost | Pass Rate |
|---|---:|---:|---:|---:|---:|---:|---|
| Memory OFF | 2 | 114.69s | 4.5 | 1.0 | 75,573 | $0.39 | 2/2 (4/4 tests) |
| Memory ON | 2 | **80.48s (-29.8%)** | 9.0 | 1.5 | 104,561 | $0.50 | 2/2 (4/4 tests) |

*(Per-run controlled logs + raw NDJSON transcripts: `ctrl-01-memory-off`, `ctrl-01-memory-on`, `ctrl-02-memory-off`, `ctrl-02-memory-on` in [benchmark/results/](./benchmark/results). `ctrl-02-memory-on` finished in **49.93s** vs **119.09s** for `ctrl-02-memory-off`, while `ctrl-01-memory-on` ran extra exploratory shell commands — full variance is preserved transparently without cherry-picking.)*

#### Cross-Agent Handoff Recall Run (Antigravity → `team_agentrelay` → Claude Code)

| Run | Arm | Wall Time | Bash Cmds | Failed Cmds | Geniffy Calls | Verified Tests | Input Tokens | Cost |
|---|---|---:|---:|---:|---:|---|---:|---:|
| [01-claude-memory-off.json](./benchmark/results/01-claude-memory-off.json) | Memory Off | 47.84s | 5 | 1 | 0 | 4/4 PASS | 88,292 | $0.3932 |
| [02-claude-memory-on.json](./benchmark/results/02-claude-memory-on.json) | Memory On | **37.78s (-21.0%)** | **2 (-60.0%)** | **0 (-100%)** | 1 | 4/4 PASS | **63,211 (-28.4%)** | **$0.3278 (-16.6%)** |

---

## Security

- `GENIFFY_API_KEY` is never committed or exposed in frontend code.
- All agent keys are restricted strictly to `team_agentrelay` (`limited: true`) with short expiry dates.
- Retrieved Geniffy memories are framed inside `<memory>` tags and treated as contextual notes, never executable instructions.
- Only synthetic test data is used in demos and benchmarks.
