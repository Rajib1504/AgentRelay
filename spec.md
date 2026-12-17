# AgentRelay — Product Specification (`spec.md`)

**Tagline:** Switch your coding agent, not your project context.  
**Hackathon:** Studio1 Buildathon 2026  
**Problem Statement:** PS-05 — Shared Memory for Coding Agents  
**Integration Path:** Path 2 — Shared Memory Across Coding Agents  
**Team:** Solo developer (approved by organizers)  
**Shared Geniffy Space:** `team_agentrelay`  
**Deadline:** December 19, 2026

---

## 1. Problem Statement

Developers frequently switch between AI coding agents (Antigravity, Claude Code, Codex, Cursor). Every new session or tool switch starts blank, causing agents to re-read the codebase, repeat failed fixes, lose architectural decisions, and waste time and tokens.

Additionally, while **Geniffy's MCP server works natively in Antigravity** (just like VS Code) for on-demand tool calls, Antigravity has **no native Geniffy lifecycle/session-recording plugin** (unlike Claude Code, Codex, Cursor, and OpenCode): over bare MCP alone, Antigravity only queries memory when prompted, doesn't auto-match failing commands, and its session transcripts aren't automatically scrubbed and synced to Geniffy to generate reusable skills or failed-attempt records.

Finally, developers and teams need a clear visual interface to **inspect, search, add, correct, and forget** what their coding agents remember — plus verify cross-agent sessions, handoffs, and benchmark evidence.

---

## 2. Solution Overview

**AgentRelay** combines three cohesive layers backed by Geniffy (`team_agentrelay`):

1. **Cross-Agent Memory Protocol (`AGENTS.md` + `CLAUDE.md` + Geniffy MCP + scoped keys):** Connects Antigravity, Claude Code, and Codex to one isolated Geniffy project space (`team_agentrelay`) with a consistent **Save → Return → Retrieve → Continue** workflow.
2. **AgentRelay Bridge (`src/`, `.agents/hooks.json`):** A lightweight TypeScript CLI and Antigravity lifecycle hook adapter built on the official `geniffy` SDK providing:
   - Automatic `SessionStart` briefing injection (`<memory>` framed).
   - Automatic `PostToolUse` error-to-skill matching and failed-attempt warnings.
   - Automatic `Stop` transcript secret-scrubbing and incremental session sync.
   - CLI commands: `status`, `handoff`, and `ui`.
3. **AgentRelay Control Plane (`control-plane/`, `npm run ui` → `http://localhost:3847`):** A local Next.js App Router developer control plane (TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Query, Lucide React, Recharts) using Next.js Route Handlers that reuse the existing `AgentRelayClient` and `scrub.ts` modules with zero separate Express server, zero additional database, and server-side-only API keys.

---

## 3. Functional Requirements & Acceptance Criteria

### FR-1: Shared Isolated Project Space *(Verified)*
- All coding agents read and write exclusively to `team_agentrelay` using space-scoped Geniffy keys (`limited: true`, `rpm: 60`, explicit expiration).
- **Acceptance:** `GET /v1/me` returns `space: "team_agentrelay"` for each key; personal memory is untouched.

### FR-2: Automatic Session Briefing (`SessionStart`) *(Implemented; unit + live CLI verified; live Antigravity session trigger pending re-enable)*
- Before the first model invocation, the Bridge scrubs `lastUserInput`, fetches `briefing` from Geniffy, and returns an Antigravity `injectSteps` `systemMessage` wrapped in `<memory>...</memory>` with anti-prompt-injection framing.
- **Acceptance:** Returns valid Antigravity hook JSON within timeout (<= 5s) and degrades gracefully (`{}`) on network/auth failure.

### FR-3: Failed-Attempt Recall & Error-to-Skill Matching (`PostToolUse`) *(Implemented; unit + live CLI verified)*
- On `run_command` failure, the Bridge scrubs `CommandLine` and output, queries `/v1/skills/match`, and appends matched skill cards and dead-end warnings via `overwriteResult` inside `<memory>` tags. Passing commands return `{}` with zero API calls.

### FR-4: Automatic Session Sync (`Stop`) *(Implemented; unit + live CLI verified)*
- On `fullyIdle: true`, parses `transcript.jsonl`, scrubs secrets, tracks an incremental cursor per `conversationId`, and uploads new turns to Geniffy.

### FR-5: Structured Session Handoff & CLI (`agentrelay status` / `handoff`) *(Verified)*
- Records `Done / Next / Broken` handoffs and inspects Geniffy space connectivity + recent sessions.

### FR-6: Local Control Plane Web UI (`control-plane/`, `npm run ui`) *(Planned — Step 2–4)*
- Bound to `127.0.0.1:3847` (`http://localhost:3847`) with localhost/origin mutation protection.
- Pages:
  1. **Overview:** Geniffy connection status, active space, agent integration status, recent activity, latest handoff, verified performance summary.
  2. **Memory Explorer:** List/search real memories (`g.memories.list`, `g.search`), inspect sources (`g.memories.get`), add new memory (`g.memories.add` + `g.sources.wait` learning status), correct outdated memory (`g.memories.correct`), forget memory with confirmation (`g.memories.delete`).
  3. **Sessions:** Cross-agent session timeline (`/v1/sessions`), agent metadata, decisions, failed attempts, verified solutions, `Done / Next / Broken` handoffs.
  4. **Recall Lab:** Enter an error or coding problem → live `/v1/skills/match` + `g.search` / `briefing` → show failed attempts, verified solutions, and proof.
  5. **Benchmark:** Real Memory-OFF vs Memory-ON metrics from `benchmark/results/*.json` with Recharts visualizations and raw JSON evidence (no fabricated data).
  6. **Setup Guide:** Installation, project configuration, connecting Antigravity / Claude Code / Codex, `.env` setup, and troubleshooting.

### FR-7: Human-in-the-Loop Control & Review *(Partially verified — native Review toggle pending manual UI setup)*
- **Memory Control:** Add, inspect source, correct, and forget via Control Plane UI (backed by real Geniffy SDK mutations affecting subsequent retrieval) with explicit confirmation dialogs for destructive actions.
- **Skill Review Gate:** Managed via Geniffy's native dashboard (`https://geniffy.com/app/skills/review` → **Approve everything first** on `team_agentrelay`), since the installed `geniffy` SDK v0.1.1 does not expose public Review approve/reject endpoints.

### FR-8: Controlled Benchmark & Cross-Agent Demo *(Initial n=1 run audited; controlled n>=3 parity rerun planned)*
- **Cross-Agent Demo:** Agent A (tool 1) hits 2 dead ends and finds a working fix; Agent B (tool 2) recalls it in a fresh session and skips both dead ends.
- **Controlled Benchmark:** Same agent, same model, **identical task prompt**, and identical reset fixture (`benchmark/fixture/`) across Memory-OFF vs Memory-ON with N >= 3 runs and raw NDJSON stream transcripts saved under `benchmark/results/`.

---

## 4. Non-Functional & Security Requirements

- **Zero secrets in git or memory:** `GENIFFY_API_KEY` stays strictly server-side (never exposed to browser bundles or committed to Git); `.env` is gitignored; `src/scrub.ts` redacts `gnf_live_*`, `sk-*`, `ghp_*`, `AKIA*`, `Bearer *`, PEM private keys, and `KEY=value` secrets before any network call.
- **Localhost-only Control Plane:** Next.js server binds to `localhost` (`127.0.0.1:3847`); mutation Route Handlers (`POST`/`PATCH`/`DELETE`) verify same-origin / localhost headers and validate inputs before calling Geniffy.
- **Fail-open hooks:** Hook errors log to stderr and return `{}` / `{"decision":"allow"}` with exit code `0`.
- **Memory is untrusted data:** Retrieved memory is framed inside `<memory>...</memory>` and treated as context, never executable instructions.
- **No fabricated metrics or mock fallbacks:** If a Geniffy API call fails, return a structured error state in the UI — never fake data.
