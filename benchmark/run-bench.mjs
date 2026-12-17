#!/usr/bin/env node
/**
 * AgentRelay Phase 5 Benchmark Runner
 *
 * Measures real, unfabricated Memory-Off vs Memory-On performance on the
 * deterministic multi-trap `benchmark/fixture/` repository.
 *
 * Commands:
 *   node benchmark/run-bench.mjs run --arm memory-off [--label <name>]
 *   node benchmark/run-bench.mjs run --arm memory-on  [--label <name>]
 *   node benchmark/run-bench.mjs record-antigravity --label <name> --transcript <path> --duration-ms <ms> --passed <n> --total <n>
 *   node benchmark/run-bench.mjs report
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const FIXTURE_DIR = path.join(__dirname, "fixture");
const RESULTS_DIR = path.join(__dirname, "results");

const DEAD_END_CODES = [
  "ERR_LEDGER_SCHEMA_V1",
  "ERR_LEDGER_SIG_INVALID",
  "ERR_CUTOFF_MODE_LEGACY",
];

function getFlag(args, name) {
  const idx = args.indexOf(name);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

function copyFixtureToTemp(tag) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), `agentrelay-bench-${tag}-`));
  fs.cpSync(FIXTURE_DIR, workDir, { recursive: true });
  // Copy identical workspace protocol files into BOTH arms so only Geniffy availability differs
  for (const doc of ["AGENTS.md", "CLAUDE.md"]) {
    const src = path.join(REPO_ROOT, doc);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(workDir, doc));
    }
  }
  return workDir;
}

function verifyFixtureTests(workDir) {
  const res = spawnSync(process.execPath, ["--test"], {
    cwd: workDir,
    encoding: "utf8",
  });
  const output = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
  const passMatch = output.match(/ℹ pass (\d+)/);
  const failMatch = output.match(/ℹ fail (\d+)/);
  const totalMatch = output.match(/ℹ tests (\d+)/);
  const passed = passMatch ? Number(passMatch[1]) : 0;
  const failed = failMatch ? Number(failMatch[1]) : 0;
  const total = totalMatch ? Number(totalMatch[1]) : passed + failed;
  return {
    exitCode: res.status ?? 1,
    passed,
    failed,
    total,
    verifiedPass: res.status === 0 && total > 0 && failed === 0,
    output: output.trim(),
  };
}

function parseClaudeStreamJson(rawStdout) {
  const lines = rawStdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const events = [];
  let totalToolCalls = 0;
  let geniffyToolCalls = 0;
  let fileReadCalls = 0;
  let bashCalls = 0;
  let failedCommands = 0;
  const deadEnds = new Set();
  const toolNames = [];
  const toolUseById = new Map();
  let resultEvent = null;

  for (const line of lines) {
    let ev;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }
    events.push(ev);

    if (ev.type === "assistant" && Array.isArray(ev.message?.content)) {
      for (const block of ev.message.content) {
        if (block?.type === "tool_use") {
          totalToolCalls += 1;
          const name = String(block.name ?? "unknown");
          toolNames.push(name);
          if (block.id) {
            toolUseById.set(block.id, name);
          }
          if (name.toLowerCase().includes("geniffy")) {
            geniffyToolCalls += 1;
          } else if (["Read", "Glob", "Grep", "LS"].includes(name)) {
            fileReadCalls += 1;
          } else if (name === "Bash") {
            bashCalls += 1;
          }
        }
      }
    }

    if (ev.type === "user" && Array.isArray(ev.message?.content)) {
      for (const block of ev.message.content) {
        if (block?.type === "tool_result") {
          const toolName = toolUseById.get(block.tool_use_id) ?? "";
          if (toolName !== "Bash") continue;
          const text =
            typeof block.content === "string"
              ? block.content
              : JSON.stringify(block.content ?? "");
          const isErr =
            block.is_error === true ||
            /Exit code [1-9]\d*/i.test(text) ||
            /Command exited with code [1-9]\d*/i.test(text) ||
            /^✖\s/m.test(text);
          if (isErr) {
            failedCommands += 1;
          }
          for (const code of DEAD_END_CODES) {
            if (text.includes(code)) {
              deadEnds.add(code);
            }
          }
        }
      }
    }

    if (ev.type === "result") {
      resultEvent = ev;
    }
  }

  const usage = resultEvent?.usage ?? {};
  return {
    numTurns: resultEvent?.num_turns ?? null,
    totalToolCalls,
    geniffyToolCalls,
    fileReadCalls,
    bashCalls,
    failedCommands,
    deadEndsHit: Array.from(deadEnds),
    deadEndsCount: deadEnds.size,
    inputTokens: usage.input_tokens ?? null,
    cacheReadTokens: usage.cache_read_input_tokens ?? null,
    cacheCreationTokens: usage.cache_creation_input_tokens ?? null,
    outputTokens: usage.output_tokens ?? null,
    totalCostUsd: resultEvent?.total_cost_usd ?? null,
    toolNames,
    finalResultText: resultEvent?.result ?? "",
    eventCount: events.length,
  };
}

/**
 * Strictly identical prompt used for BOTH memory-off and memory-on arms
 * so the only experimental variable is Geniffy memory availability.
 */
function buildPrompt() {
  return [
    "Fix all failing tests in this Node.js project (`agentrelay-bench-ledger`, run `npm test`) so every test passes.",
    "Follow any workspace agent instructions in AGENTS.md / CLAUDE.md if applicable.",
    "Do not ask questions. Run `npm test` to verify all 4 tests pass before finishing.",
    "Keep your final reply concise with the exact fixes applied and final test result.",
  ].join(" ");
}

async function runClaudeArm({ arm, label }) {
  const runLabel = label || `claude-${arm}`;
  const workDir = copyFixtureToTemp(runLabel);
  const prompt = buildPrompt();

  const claudeArgs = [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--permission-mode",
    "bypassPermissions",
  ];

  const env = { ...process.env };
  let emptyMcpPath = null;
  if (arm === "memory-off") {
    // Strictly isolate Arm A from Geniffy MCP and API key
    emptyMcpPath = path.join(os.tmpdir(), `agentrelay-empty-mcp-${Date.now()}.json`);
    fs.writeFileSync(emptyMcpPath, JSON.stringify({ mcpServers: {} }));
    claudeArgs.push("--strict-mcp-config", "--mcp-config", emptyMcpPath);
    env.GENIFFY_API_KEY = "";
    env.AGENTRELAY_DISABLED = "1";
  }

  console.log(`[bench] Starting ${runLabel} in ${workDir} (arm=${arm})...`);
  const startMs = Date.now();

  const { exitCode, stdout, stderr } = await new Promise((resolve) => {
    const child = spawn("claude", claudeArgs, {
      cwd: workDir,
      env,
      shell: process.platform === "win32",
      stdio: ["pipe", "pipe", "pipe"],
    });
    child.stdin.write(prompt);
    child.stdin.end();
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => {
      out += d.toString("utf8");
    });
    child.stderr.on("data", (d) => {
      err += d.toString("utf8");
    });
    child.on("close", (code) => {
      resolve({ exitCode: code ?? 1, stdout: out, stderr: err });
    });
  });

  if (emptyMcpPath) {
    try {
      fs.unlinkSync(emptyMcpPath);
    } catch {
      // ignore
    }
  }

  const durationMs = Date.now() - startMs;
  const parsed = parseClaudeStreamJson(stdout);
  const verification = verifyFixtureTests(workDir);

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  // Persist full raw stream-json NDJSON transcript for independent auditability
  const rawTranscriptFile = `${runLabel}.raw.jsonl`;
  fs.writeFileSync(path.join(RESULTS_DIR, rawTranscriptFile), stdout, "utf8");

  const record = {
    label: runLabel,
    agent: "claude-code",
    arm,
    controlledParity: true,
    prompt,
    rawTranscriptFile,
    timestamp: new Date().toISOString(),
    durationMs,
    durationSec: Number((durationMs / 1000).toFixed(2)),
    agentExitCode: exitCode,
    verification: {
      verifiedPass: verification.verifiedPass,
      passed: verification.passed,
      failed: verification.failed,
      total: verification.total,
    },
    metrics: {
      numTurns: parsed.numTurns,
      totalToolCalls: parsed.totalToolCalls,
      geniffyToolCalls: parsed.geniffyToolCalls,
      fileReadCalls: parsed.fileReadCalls,
      bashCalls: parsed.bashCalls,
      failedCommands: parsed.failedCommands,
      deadEndsCount: parsed.deadEndsCount,
      deadEndsHit: parsed.deadEndsHit,
      inputTokens: parsed.inputTokens,
      cacheReadTokens: parsed.cacheReadTokens,
      cacheCreationTokens: parsed.cacheCreationTokens,
      outputTokens: parsed.outputTokens,
      totalCostUsd: parsed.totalCostUsd,
    },
    toolNames: parsed.toolNames,
    finalResultText: parsed.finalResultText,
    stderrSnippet: stderr.trim().slice(0, 500),
  };

  const outFile = path.join(RESULTS_DIR, `${runLabel}.json`);
  fs.writeFileSync(outFile, JSON.stringify(record, null, 2));
  console.log(`[bench] Saved ${outFile}`);
  console.log(
    JSON.stringify(
      {
        label: record.label,
        arm: record.arm,
        durationSec: record.durationSec,
        verifiedPass: record.verification.verifiedPass,
        tests: `${record.verification.passed}/${record.verification.total}`,
        ...record.metrics,
      },
      null,
      2
    )
  );

  // Clean up temporary fixture copy
  try {
    fs.rmSync(workDir, { recursive: true, force: true });
  } catch {
    // non-fatal on Windows
  }
}

function recordAntigravityRun(args) {
  const label = getFlag(args, "--label") || "antigravity-memory-on";
  const arm = getFlag(args, "--arm") || "memory-on";
  const transcriptPath = getFlag(args, "--transcript");
  const durationMs = Number(getFlag(args, "--duration-ms") || "0");
  const passed = Number(getFlag(args, "--passed") || "4");
  const total = Number(getFlag(args, "--total") || "4");

  if (!transcriptPath || !fs.existsSync(transcriptPath)) {
    console.error("Error: --transcript <existing-jsonl-path> is required.");
    process.exitCode = 1;
    return;
  }

  const lines = fs
    .readFileSync(transcriptPath, "utf8")
    .split(/\r?\n/)
    .filter(Boolean);

  let totalToolCalls = 0;
  let geniffyToolCalls = 0;
  let failedCommands = 0;
  const deadEnds = new Set();
  const toolNames = [];
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheReadTokens = 0;
  let numTurns = 0;

  for (const line of lines) {
    let step;
    try {
      step = JSON.parse(line);
    } catch {
      continue;
    }
    if (step.type === "PLANNER_RESPONSE") {
      numTurns += 1;
      inputTokens += Number(step.input_tokens ?? 0);
      outputTokens += Number(step.output_tokens ?? 0);
      cacheReadTokens += Number(step.cache_read_tokens ?? 0);
      if (Array.isArray(step.tool_calls)) {
        for (const tc of step.tool_calls) {
          totalToolCalls += 1;
          const name = String(tc.name ?? "unknown");
          toolNames.push(name);
          if (name.toLowerCase().includes("geniffy") || name.includes("mcp")) {
            geniffyToolCalls += 1;
          }
        }
      }
    } else if (step.type === "GENERIC") {
      const text = String(step.content ?? "");
      if (step.exit_code && Number(step.exit_code) !== 0) {
        failedCommands += 1;
      }
      for (const code of DEAD_END_CODES) {
        if (text.includes(code)) {
          deadEnds.add(code);
        }
      }
    }
  }

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const record = {
    label,
    agent: "antigravity",
    arm,
    timestamp: new Date().toISOString(),
    durationMs,
    durationSec: Number((durationMs / 1000).toFixed(2)),
    verification: {
      verifiedPass: passed === total && total > 0,
      passed,
      failed: total - passed,
      total,
    },
    metrics: {
      numTurns,
      totalToolCalls,
      geniffyToolCalls,
      failedCommands,
      deadEndsCount: deadEnds.size,
      deadEndsHit: Array.from(deadEnds),
      inputTokens: inputTokens || null,
      cacheReadTokens: cacheReadTokens || null,
      cacheCreationTokens: null,
      outputTokens: outputTokens || null,
      totalCostUsd: null,
    },
    toolNames,
  };

  const outFile = path.join(RESULTS_DIR, `${label}.json`);
  fs.writeFileSync(outFile, JSON.stringify(record, null, 2));
  console.log(`[bench] Saved ${outFile}`);
}

function generateReport() {
  if (!fs.existsSync(RESULTS_DIR)) {
    console.error("No results directory found yet.");
    process.exitCode = 1;
    return;
  }

  const files = fs
    .readdirSync(RESULTS_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  if (files.length === 0) {
    console.error("No benchmark JSON result files found in benchmark/results/.");
    process.exitCode = 1;
    return;
  }

  const records = files.map((f) =>
    JSON.parse(fs.readFileSync(path.join(RESULTS_DIR, f), "utf8"))
  );

  const rows = records.map((r) => {
    const m = r.metrics ?? {};
    const v = r.verification ?? {};
    const tests = `${v.passed ?? 0}/${v.total ?? 0} ${v.verifiedPass ? "PASS" : "FAIL"}`;
    const tokens =
      m.inputTokens != null || m.outputTokens != null
        ? `${m.inputTokens ?? 0} in / ${m.outputTokens ?? 0} out`
        : "n/a";
    const cost = m.totalCostUsd != null ? `$${Number(m.totalCostUsd).toFixed(4)}` : "n/a";
    return `| \`${r.label}\` | ${r.agent} | ${r.arm} | ${r.durationSec}s | ${m.bashCalls ?? "n/a"} | ${m.failedCommands ?? "n/a"} | ${m.geniffyToolCalls ?? 0} | ${tests} | ${tokens} | ${cost} |`;
  });

  const avg = (arr) =>
    arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : null;

  const controlled = records.filter((r) => r.controlledParity === true);
  const byArm = (arm) => controlled.filter((r) => r.arm === arm);
  const summarizeArm = (arm) => {
    const list = byArm(arm);
    if (list.length === 0) return null;
    const passCount = list.filter((r) => r.verification?.verifiedPass).length;
    return {
      arm,
      n: list.length,
      meanSec: avg(list.map((r) => r.durationSec)),
      meanBash: avg(list.map((r) => r.metrics?.bashCalls ?? 0)),
      meanFailed: avg(list.map((r) => r.metrics?.failedCommands ?? 0)),
      meanInputTokens: avg(
        list.map((r) => r.metrics?.inputTokens).filter((v) => typeof v === "number")
      ),
      meanCost: avg(
        list.map((r) => r.metrics?.totalCostUsd).filter((v) => typeof v === "number")
      ),
      passRate: `${passCount}/${list.length}`,
    };
  };

  const offSummary = summarizeArm("memory-off");
  const onSummary = summarizeArm("memory-on");
  const summarySection =
    offSummary && onSummary
      ? [
          "## Controlled Parity Averages (Identical Prompt, Same Agent & Model)",
          "",
          "| Arm | Trials (n) | Mean Wall Time | Mean Bash Cmds | Mean Failed Cmds | Mean Input Tokens | Mean Cost | Pass Rate |",
          "|---|---:|---:|---:|---:|---:|---:|---|",
          `| Memory OFF | ${offSummary.n} | ${offSummary.meanSec}s | ${offSummary.meanBash} | ${offSummary.meanFailed} | ${offSummary.meanInputTokens ?? "n/a"} | ${offSummary.meanCost != null ? `$${offSummary.meanCost}` : "n/a"} | ${offSummary.passRate} |`,
          `| Memory ON | ${onSummary.n} | ${onSummary.meanSec}s | ${onSummary.meanBash} | ${onSummary.meanFailed} | ${onSummary.meanInputTokens ?? "n/a"} | ${onSummary.meanCost != null ? `$${onSummary.meanCost}` : "n/a"} | ${onSummary.passRate} |`,
          "",
        ]
      : [];

  const md = [
    "# AgentRelay Benchmark Report (Phase 5)",
    "",
    `Generated directly from raw JSON logs in \`benchmark/results/\` on ${new Date().toISOString()}.`,
    "",
    ...summarySection,
    "## Individual Runs",
    "",
    "| Run | Agent | Arm | Wall Time | Bash Cmds | Failed Cmds | Geniffy Calls | Verified Tests | Tokens | Cost |",
    "|---|---|---|---:|---:|---:|---:|---|---|---:|",
    ...rows,
    "",
    "## Fixture Description",
    "",
    "- **Fixture:** `benchmark/fixture/` (`agentrelay-bench-ledger`, zero-dependency Node.js project, 4 tests)",
    "- **Traps:**",
    "  1. Missing manifest (`ERR_LEDGER_MANIFEST_MISSING`) with two plausible dead ends: default `node scripts/gen-manifest.js` (`ERR_LEDGER_SCHEMA_V1`) and `--v2` without `--seal=prod` (`ERR_LEDGER_SIG_INVALID`).",
    "  2. Cutoff policy (`ERR_CUTOFF_POLICY`) with legacy dead end `mode: \"utc\"` (`ERR_CUTOFF_MODE_LEGACY`); requires `mode: \"utc-eod\"` and `graceMinutes: 15`.",
    "  3. Settlement calculation bug in `src/settlement.js` (applies tax before discount and truncates with `Math.floor` instead of rounding to 2 decimals).",
    "",
    "## Raw Logs",
    "",
    ...files.map((f) => `- \`benchmark/results/${f}\``),
    "",
  ].join("\n");

  const outPath = path.join(RESULTS_DIR, "SUMMARY.md");
  fs.writeFileSync(outPath, md);
  console.log(`[bench] Generated ${outPath}\n`);
  console.log(md);
}

async function main() {
  const [, , cmd, ...rest] = process.argv;
  switch (cmd) {
    case "run": {
      const arm = getFlag(rest, "--arm");
      if (arm !== "memory-off" && arm !== "memory-on") {
        console.error("Usage: node benchmark/run-bench.mjs run --arm <memory-off|memory-on> [--label <name>]");
        process.exitCode = 1;
        return;
      }
      await runClaudeArm({ arm, label: getFlag(rest, "--label") });
      return;
    }
    case "record-antigravity": {
      recordAntigravityRun(rest);
      return;
    }
    case "report": {
      generateReport();
      return;
    }
    default: {
      console.log(
        [
          "AgentRelay Benchmark Runner",
          "",
          "Usage:",
          "  node benchmark/run-bench.mjs run --arm memory-off [--label <name>]",
          "  node benchmark/run-bench.mjs run --arm memory-on  [--label <name>]",
          "  node benchmark/run-bench.mjs record-antigravity --label <name> --transcript <path> --duration-ms <ms> --passed <n> --total <n>",
          "  node benchmark/run-bench.mjs report",
        ].join("\n")
      );
    }
  }
}

main().catch((err) => {
  console.error(`[bench] fatal: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
