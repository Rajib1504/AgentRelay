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

### Step 2 — Next.js Control Plane Setup (Completed)
- [x] Scaffold `control-plane/` with Next.js App Router, TypeScript, Tailwind CSS v4, shadcn/ui primitives, TanStack Query, Lucide React, Recharts.
- [x] Add `"ui"`, `"ui:build"`, and `"ui:start"` scripts in root `package.json` binding strictly to `127.0.0.1:3847` (`http://localhost:3847`).
- [x] Run FORMA design workflow (`project_analyze`, `generate_design_dna`) before implementing UI pages.

### Step 3 — Backend API Development (Completed)
- [x] Extend `src/geniffy-client.ts` with verified SDK v0.1.1 methods (`listMemories`, `searchMemories`, `getMemory`, `addMemory`, `correctMemory`, `deleteMemory`, `getSource`, `waitSource`, `listSkills`).
- [x] Implement localhost/origin mutation guard (`control-plane/src/lib/server.ts`, verified `403` on cross-origin POST).
- [x] Implement & live-verify all 9 Route Handlers under `control-plane/src/app/api/` (`status`, `memories`, `memories/[id]`, `sources/[id]`, `sessions`, `handoffs`, `skills`, `recall`, `benchmark`).

### Step 4 — Frontend Design & Integration (Completed)
- [x] **Overview** page (status, space, agent integration, recent activity, latest briefing, verified benchmark snapshot).
- [x] **Memory Explorer** page (list, semantic search, inspect source/history, add with live learning status, correct, forget with confirmation modal).
- [x] **Sessions & Handoffs** page (cross-agent timeline, learned skills & rules, Done/Next/Broken handoff writer, Geniffy Review link).
- [x] **Recall Lab** page (live error/problem recall with one-click presets → matched skills, failed attempts, supporting memories).
- [x] **Benchmark** page (Recharts visualizations + full table + raw JSON evidence viewer).
- [x] **Setup Guide** page (copyable setup commands, `.env`, agent connection, HITL Review & troubleshooting).
- [x] Production build (`npm run ui:build`) passed with 0 errors and root Bridge tests (`npm test`) passed 13/13.

### Step 5 — Product Usability & Controlled Benchmark Rerun (Completed)
- [x] Upgrade `benchmark/run-bench.mjs` to use identical prompts & workspace files, save raw `.raw.jsonl` transcripts, and run controlled trials (n = 2 per arm; Mean Wall Time 114.69s → 80.48s, -29.8%).
- [x] Implement & unit-test `agentrelay init` (`src/commands/init.ts`, 14/14 tests passing) for safe cross-project onboarding without copying the repo.

### Step 6 — End-to-End Testing (Completed)
- [x] Verified live Control Plane E2E lifecycle against `team_agentrelay`: Add (with async learning) → Search → Inspect → Recall Lab + Secret Redaction → Correct → Forget (verified deletion) + CSRF 403 guard.
- [x] Confirmed existing Bridge CLI (`npm test` 14/14, `npm run status`) and hooks remain intact after Control Plane addition.
- [ ] **Manual User Action:** Verify native Geniffy Review gate (**Approve everything first**) at `https://geniffy.com/app/skills/review` and capture MCP/Review screenshots.

### Step 7 — Final Hackathon Submission (Target: Dec 18, Deadline: Dec 19)
- [ ] Clean initial Git commit & push public GitHub repository.
- [ ] Finalize `README.md` (official Buildathon template, file links, MCP + Review screenshots, verified benchmark tables).
- [ ] Prepare presentation deck (official Buildathon template).
- [ ] Record 3-minute live demo video (**Save → Return → Retrieve → Continue** + Control Plane live add/correct/forget/restart).
- [ ] Submit developer feedback form & final Buildathon entry.
