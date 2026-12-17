# AgentRelay — Architecture & Implementation Plan (`plan.md`)

## 1. Architecture Overview

AgentRelay bridges **Antigravity**, **Claude Code**, and **Codex** through one space-scoped Geniffy memory (`team_agentrelay`) and exposes a local **Next.js Control Plane** (`http://localhost:3847`) so developers can inspect and control shared memory directly:

```text
+-----------------------------------+          +------------------------------------+
|            Antigravity            |          |            Claude Code             |
|  - AGENTS.md (auto-loaded)        |          |  - CLAUDE.md -> @AGENTS.md         |
|  - Geniffy MCP (13 tools)         |          |  - geniffy@geniffy plugin v0.8.0   |
|  - .agents/hooks.json             |          |    (hooks + MCP tools)             |
|      |                            |          +------------------+-----------------+
|      v                            |                             |
|  AgentRelay Bridge (src/)         |                             |
|   - SessionStart -> briefing()    |                             |
|   - PostToolUse  -> skills.match()|                             |
|   - Stop         -> session.save()|                             |
+-----------------+-----------------+                             |
                  |                                               |
                  |   +---------------------------------------+   |
                  |   |  AgentRelay Control Plane (Next.js)   |   |
                  |   |  http://localhost:3847 (npm run ui)   |   |
                  |   |  - App Router + Tailwind v4 + shadcn  |   |
                  |   |  - TanStack Query + Recharts + Lucide |   |
                  |   |  - Route Handlers -> AgentRelayClient |   |
                  |   +-------------------+-------------------+   |
                  |                       | (server-side key)     |
                  v                       v                       v
            +-----------------------------------------------------------+
            |                Geniffy Cloud (team_agentrelay)            |
            |  - Briefings & Memories    - Auto-Extracted Skills        |
            |  - Correct / Forget API    - Sessions & Native Review Gate|
            +-----------------------------------------------------------+
```

## 2. Repository Layout

```text
d:\hackathon\
├── AGENTS.md                   # Shared agent rules (Antigravity & Codex)
├── CLAUDE.md                   # @AGENTS.md pointer (Claude Code)
├── .env.example                # Safe env template (no real keys)
├── .gitignore                  # Excludes .env, node_modules, dist, .next, caches
├── spec.md                     # Product specification & acceptance criteria
├── plan.md                     # Architecture & implementation plan
├── tasks.md                    # 7-step execution checklist & live audit status
├── README.md                   # Setup, Geniffy integration links, verified results
├── package.json                # Root Bridge CLI + `npm run ui` launcher
├── tsconfig.json               # Strict TypeScript config for Bridge
├── .agents/hooks.json          # Antigravity workspace hooks -> dist/src/cli.js
├── src/                        # Existing AgentRelay Bridge (preserved & reused)
│   ├── cli.ts                  # CLI entrypoint (status, handoff, hooks)
│   ├── geniffy-client.ts       # Shared Geniffy SDK wrapper (extended for Control Plane)
│   ├── scrub.ts                # Secret/token redaction & error condensation
│   ├── transcript.ts           # Antigravity transcript.jsonl parser + cursor
│   ├── hooks/                  # session-start.ts, post-tool.ts, stop.ts
│   └── commands/               # status.ts, handoff.ts
├── test/                       # Bridge unit tests (13/13 passing)
├── poc-sandbox/                # Phase 2 PoC fixture (2/2 passing)
├── benchmark/                  # Multi-trap fixture, automated runner, raw results
│   ├── fixture/                # agentrelay-bench-ledger (4 tests, 3 traps)
│   ├── run-bench.mjs           # Controlled Memory-OFF vs Memory-ON runner
│   └── results/                # Raw JSON/JSONL evidence + SUMMARY.md
└── control-plane/              # [Step 2–4] Next.js App Router local Control Plane
    ├── package.json            # Next.js, Tailwind v4, shadcn/ui, TanStack Query, Recharts, Lucide
    ├── src/app/
    │   ├── api/                # Route Handlers reusing ../../src/geniffy-client.ts
    │   │   ├── status/route.ts
    │   │   ├── memories/route.ts         # GET list/search, POST add
    │   │   ├── memories/[id]/route.ts    # GET detail, PATCH correct, DELETE forget
    │   │   ├── sources/[id]/route.ts     # GET learning status
    │   │   ├── sessions/route.ts         # GET cross-agent sessions
    │   │   ├── handoffs/route.ts         # GET / POST Done/Next/Broken handoffs
    │   │   ├── skills/route.ts           # GET learned skills, rules, attempts
    │   │   ├── recall/route.ts           # POST live error/problem recall
    │   │   └── benchmark/route.ts        # GET verified benchmark results from disk
    │   ├── page.tsx            # Overview
    │   ├── memories/page.tsx   # Memory Explorer (list, search, add, correct, forget)
    │   ├── sessions/page.tsx   # Cross-agent Sessions & Handoffs
    │   ├── recall/page.tsx     # Recall Lab
    │   ├── benchmark/page.tsx  # Verified Benchmark Dashboard (Recharts)
    │   └── setup/page.tsx      # Setup Guide & Troubleshooting
    └── src/components/         # Shared layout shell, cards, charts, confirmation dialogs
```

## 3. Verified Geniffy SDK v0.1.1 Mapping (for Step 3 Route Handlers)

Inspected directly from `node_modules/geniffy/dist/index.d.ts`:

| Control Plane Operation | Geniffy SDK / REST Call |
|---|---|
| Connection & space status | `sdk.me()` |
| List memories (paginated, by kind) | `sdk.memories.list({ kind, limit, cursor })` |
| Search memories | `sdk.search(q, { limit, kind })` |
| Inspect memory + history + quote | `sdk.memories.get(id)` |
| Add new memory | `sdk.memories.add({ text, title })` |
| Poll async learning status | `sdk.sources.get(id)` / `sdk.sources.wait(id)` |
| Correct outdated memory | `sdk.memories.correct(id, text)` |
| Forget memory | `sdk.memories.delete(id)` |
| Briefing | `sdk.request("POST", "/v1/briefing", ...)` |
| Match error to skills & failed attempts | `sdk.request("POST", "/v1/skills/match", ...)` |
| List sessions | `sdk.request("GET", "/v1/sessions", ...)` |
| List skills / rules / attempts | `sdk.request("GET", "/v1/skills", ...)` *(to verify live in Step 3; fallback via `/v1/briefing` or `/v1/skills/match` if needed)* |
| Skill Review (Approve / Reject) | **Not in SDK v0.1.1** — link directly to Geniffy native Review dashboard (`https://geniffy.com/app/skills/review`) |

## 4. Target Execution Schedule (Dec 15–19, 2026)

- **Dec 15 (Step 1 — Now):** Full repository, benchmark, and HITL audit + align `spec.md`, `plan.md`, `tasks.md`. Wait for user approval.
- **Dec 16 (Steps 2–3 + Core Step 4):** Scaffold `control-plane/` (Next.js App Router + Tailwind v4 + shadcn/ui + TanStack Query + Recharts + Lucide), wire `npm run ui` on `127.0.0.1:3847`, implement all Route Handlers with localhost mutation guard, finalize FORMA Design DNA, build Overview & Memory Explorer.
- **Dec 17 (Rest of Step 4 + Step 5 + Controlled Benchmark Rerun):** Build Sessions, Recall Lab, Benchmark Dashboard, Setup Guide; evaluate `agentrelay init` usability; re-run controlled benchmark with identical prompts (N >= 3) & raw NDJSON logs.
- **Dec 18 (Steps 6–7):** Full E2E QA (all 16 scenarios), commit & push public GitHub repo, finalize README + MCP/Review screenshots, presentation deck, and 3-minute demo video.
- **Dec 19:** Final verification & Studio1 Buildathon submission.

## 5. Key Risks & Mitigations

| Risk | Mitigation |
|---|---|
| `openrouter/free` rate limits during controlled benchmark reruns | Keep prompts concise; run spaced trials; Codex CLI is available as fallback. |
| Geniffy Review gate not enabled on `team_agentrelay` | User enables **Approve everything first** at `https://geniffy.com/app/skills/review` and verifies 1 pending skill before Step 6. |
| Localhost mutation CSRF from external browser tabs | Verify `Host` is `localhost:3847` / `127.0.0.1:3847` and `Origin` (when present) matches localhost on all `POST`/`PATCH`/`DELETE` Route Handlers. |
| Dual `package.json` TypeScript module resolution | Keep `control-plane/` self-contained with clean import of compiled `../../dist/src/geniffy-client.js` (or shared TS alias) so `npm test` at root stays fast and untouched. |
