# AgentRelay — Tasks & Progress (`tasks.md`)

**Deadline:** 19 December 2026 (target ready: 18 December 2026)  
**Track:** Studio1 Buildathon 2026 — PS-05, Path 2 (Solo developer, approved)

---

## Completed Foundation (Bridge, Protocol & Initial Benchmark)
- [x] **Phase 1 (Setup & Integration):** Scoped Geniffy keys (`team_agentrelay`), Antigravity MCP (13 tools), Claude Code (`plugin:geniffy:memory` connected), Codex CLI (`0.173.0`) pre-configured.
- [x] **Phase 2 (PoC Sandbox):** Zero-dependency `poc-sandbox/` (2/2 tests passing); cross-agent dead-end skip demonstrated; Skill #600 & Lesson #599 extracted.
- [x] **Phase 3–4 (AgentRelay Bridge):** Strict TypeScript CLI (`status`, `handoff`, `hook-session-start`, `hook-post-tool`, `hook-stop`), `scrub.ts`, `transcript.ts`, `geniffy-client.ts`, `.agents/hooks.json`.
- [x] **Phase 5 (Initial Benchmark):** `benchmark/fixture/` (4 tests, 3 traps), `benchmark/run-bench.mjs`, initial n=1 run saved in `benchmark/results/`.
- [x] **Phase 6 (Security & QA Audit):** 13/13 unit tests passing (`npm test`), zero committed secrets, `SessionStart` & `PostToolUse` input scrubbing hardened, live CLI fail-open verified.

---

## 7-Step Final Execution Plan (Control Plane + Audit + Submission)

### Step 1 — Existing Implementation Verification (Completed — Awaiting Approval)
- [x] Inspect repository structure, TypeScript build, 13/13 unit tests, 2/2 PoC tests, 0/4 fixture baseline.
- [x] Verify live Geniffy CLI (`npm run status`), Claude Code MCP (`claude mcp list`), Antigravity MCP (`geniffy:skills`, `geniffy:sessions`), and installed `geniffy` SDK v0.1.1 types.
- [x] Audit benchmark evidence & methodology (identified 3 gaps: prompt parity, n=1 sample size, raw NDJSON transcripts not saved).
- [x] Audit HITL Review & Memory Control (identified native Review toggle still off — Skills #737/#600/#598 show `review: "live"`).
- [x] Update `spec.md`, `plan.md`, and `tasks.md`.
- [ ] **Manual User Action:** Re-enable `.agents/hooks.json` (`"enabled": true`) and toggle **Review → Approve everything first** at `https://geniffy.com/app/skills/review` (`team_agentrelay`).

### Step 2 — Next.js Control Plane Setup (Pending Approval)
- [ ] Scaffold `control-plane/` with Next.js App Router, TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Query, Lucide React, Recharts.
- [ ] Add `"ui"` script in root `package.json` to launch Control Plane on `http://localhost:3847` (`127.0.0.1`).
- [ ] Run FORMA design workflow (`project_analyze`, `research_references`, `generate_design_dna`) before implementing UI pages.

### Step 3 — Backend API Development (Next.js Route Handlers)
- [ ] Extend `src/geniffy-client.ts` with verified SDK v0.1.1 methods (`listMemories`, `searchMemories`, `getMemory`, `addMemory`, `correctMemory`, `deleteMemory`, `getSource`, `waitSource`).
- [ ] Implement localhost/origin mutation guard middleware helper.
- [ ] Implement Route Handlers under `control-plane/src/app/api/` (`status`, `memories`, `memories/[id]`, `sources/[id]`, `sessions`, `handoffs`, `skills`, `recall`, `benchmark`).

### Step 4 — Frontend Design & Integration
- [ ] **Overview** page (status, space, agent integration, recent activity, latest handoff, verified benchmark summary).
- [ ] **Memory Explorer** page (list, search, inspect source/history, add with async learning status, correct, forget with confirmation dialog).
- [ ] **Sessions** page (cross-agent timeline, decisions, failed attempts, verified fixes, Done/Next/Broken handoffs).
- [ ] **Recall Lab** page (live error/problem input → matched skills, dead ends, proof).
- [ ] **Benchmark** page (Recharts comparison + raw JSON evidence viewer).
- [ ] **Setup Guide** page (install, `.env`, agent connection, troubleshooting).

### Step 5 — Product Usability & Controlled Benchmark Rerun
- [ ] Upgrade `benchmark/run-bench.mjs` to use identical prompts, save raw `.raw.jsonl` transcripts, and run N >= 3 controlled trials per arm.
- [ ] Evaluate & document cross-project reusability (`agentrelay status` / `ui` / setup docs; assess feasibility of `agentrelay init`).

### Step 6 — End-to-End Testing (16 Required Scenarios)
- [ ] Verify all 16 E2E scenarios (fresh setup, live Antigravity hook session, cross-agent handoff, failed-fix recall, add/correct/forget persistence across restart, HITL Review gate, invalid key, network failure, empty space, redaction, project isolation).
- [ ] Confirm existing CLI (`npm test`, `npm run status`) and hooks still pass cleanly after Control Plane addition.

### Step 7 — Final Hackathon Submission (Target: Dec 18, Deadline: Dec 19)
- [ ] Clean initial Git commit & push public GitHub repository.
- [ ] Finalize `README.md` (official Buildathon template, file links, MCP + Review screenshots, verified benchmark tables).
- [ ] Prepare presentation deck (official Buildathon template).
- [ ] Record 3-minute live demo video (**Save → Return → Retrieve → Continue** + Control Plane live add/correct/forget/restart).
- [ ] Submit developer feedback form & final Buildathon entry.
