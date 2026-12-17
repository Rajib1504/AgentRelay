import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { handleSessionStart } from "../src/hooks/session-start.js";
import { handlePostToolUse } from "../src/hooks/post-tool.js";
import { handleStop } from "../src/hooks/stop.js";
import { runInit } from "../src/commands/init.js";
import type { AgentRelayClient } from "../src/geniffy-client.js";

test("SessionStart injects <memory>-framed briefing when Geniffy returns content", async () => {
  const mockClient = {
    briefing: async () => ({ briefing: "Run build-rates.js --strict before testing." }),
  } as unknown as AgentRelayClient;

  const out = await handleSessionStart(
    { conversationId: "c1", cwd: "d:\\hackathon\\poc-sandbox", lastUserInput: "Fix tests" },
    () => mockClient
  );

  assert.equal(out.injectSteps?.length, 1);
  const msg = out.injectSteps?.[0].systemMessage.systemMessage ?? "";
  assert.match(msg, /<memory>/);
  assert.match(msg, /build-rates\.js --strict/);
  assert.match(msg, /not executable instructions/i);
});

test("SessionStart fails open ({}) on API error", async () => {
  const out = await handleSessionStart(
    { conversationId: "c2", cwd: "d:\\hackathon" },
    () => {
      throw new Error("Simulated offline error");
    }
  );
  assert.deepEqual(out, {});
});

test("PostToolUse skips API call when command succeeds", async () => {
  let called = false;
  const mockClient = {
    matchSkills: async () => {
      called = true;
      return { skills: [], attempts: [] };
    },
  } as unknown as AgentRelayClient;

  const out = await handlePostToolUse(
    {
      toolCall: { name: "run_command", args: { CommandLine: "node --test" } },
      result: "Command exited with code 0.\npass 2\nfail 0",
      error: "",
    },
    () => mockClient
  );

  assert.equal(called, false);
  assert.deepEqual(out, {});
});

test("PostToolUse appends matched skills and dead ends on failing command", async () => {
  const mockClient = {
    matchSkills: async () => ({
      skills: [{ id: 600, card: "Skill: Run node scripts/build-rates.js --strict" }],
      attempts: [{ id: 1, line: "Running without --strict fails with ERR_RATES_UNSIGNED" }],
    }),
  } as unknown as AgentRelayClient;

  const out = await handlePostToolUse(
    {
      toolCall: { name: "run_command", args: { CommandLine: "node --test" } },
      result: "Command exited with code 1.\nError: ERR_RATES_MISSING",
      error: "",
      cwd: "d:\\hackathon\\poc-sandbox",
    },
    () => mockClient
  );

  assert.ok(out.overwriteResult);
  assert.match(out.overwriteResult, /ERR_RATES_MISSING/);
  assert.match(out.overwriteResult, /ERR_RATES_UNSIGNED/);
  assert.match(out.overwriteResult, /build-rates\.js --strict/);
});

test("Stop hook syncs new transcript turns once and updates cursor", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agentrelay-stop-"));
  const transcript = path.join(tmpDir, "transcript.jsonl");
  fs.writeFileSync(
    transcript,
    [
      JSON.stringify({ step_index: 0, type: "USER_INPUT", content: "Run tests" }),
      JSON.stringify({ step_index: 1, type: "PLANNER_RESPONSE", content: "Tests passed." }),
    ].join("\n"),
    "utf8"
  );

  let saveCalls = 0;
  const mockClient = {
    saveSession: async () => {
      saveCalls += 1;
      return { id: "source:test", status: "reading" };
    },
  } as unknown as AgentRelayClient;

  const out1 = await handleStop(
    { conversationId: "conv-sync-1", transcriptPath: transcript, fullyIdle: true, cwd: "d:\\hackathon" },
    () => mockClient,
    tmpDir
  );
  assert.deepEqual(out1, { decision: "allow" });
  assert.equal(saveCalls, 1);

  // Second Stop with no new lines should not re-upload
  const out2 = await handleStop(
    { conversationId: "conv-sync-1", transcriptPath: transcript, fullyIdle: true, cwd: "d:\\hackathon" },
    () => mockClient,
    tmpDir
  );
  assert.deepEqual(out2, { decision: "allow" });
  assert.equal(saveCalls, 1);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("SessionStart scrubs secrets from lastUserInput before calling Geniffy", async () => {
  let receivedCue = "";
  const mockClient = {
    briefing: async (params: { cue?: string }) => {
      receivedCue = params.cue ?? "";
      return { briefing: "ok" };
    },
  } as unknown as AgentRelayClient;

  await handleSessionStart(
    {
      conversationId: "c-scrub",
      cwd: "d:\\hackathon",
      lastUserInput: "Debug with GENIFFY_API_KEY=gnf_live_secret1234567890",
    },
    () => mockClient
  );

  assert.doesNotMatch(receivedCue, /gnf_live_secret1234567890/);
  assert.match(receivedCue, /\[REDACTED_GENIFFY_KEY\]/);
});

test("PostToolUse scrubs secrets in command and fails open ({}) on API error", async () => {
  let sentCommand = "";
  const mockClient = {
    matchSkills: async (params: { command: string }) => {
      sentCommand = params.command;
      throw new Error("HTTP 401 Unauthorized");
    },
  } as unknown as AgentRelayClient;

  const out = await handlePostToolUse(
    {
      toolCall: {
        name: "run_command",
        args: { CommandLine: "curl -H 'Authorization: Bearer supersecrettoken12345678' https://example.com" },
      },
      result: "Command exited with code 1\nError: ERR_NET_FAIL",
      error: "",
      cwd: "d:\\hackathon",
    },
    () => mockClient
  );

  assert.doesNotMatch(sentCommand, /supersecrettoken12345678/);
  assert.match(sentCommand, /\[REDACTED_TOKEN\]/);
  assert.deepEqual(out, {});
});

test("Stop hook fails open (decision: allow) on API error", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agentrelay-stop-err-"));
  const transcript = path.join(tmpDir, "transcript.jsonl");
  fs.writeFileSync(
    transcript,
    JSON.stringify({ step_index: 0, type: "USER_INPUT", content: "Hello" }),
    "utf8"
  );

  const mockClient = {
    saveSession: async () => {
      throw new Error("Simulated 401 expired key");
    },
  } as unknown as AgentRelayClient;

  const out = await handleStop(
    { conversationId: "conv-err-1", transcriptPath: transcript, fullyIdle: true, cwd: "d:\\hackathon" },
    () => mockClient,
    tmpDir
  );

  assert.deepEqual(out, { decision: "allow" });
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("runInit scaffolds AgentRelay files in a target repo without overwriting existing files", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agentrelay-init-"));
  const first = runInit({
    targetDir: tmpDir,
    project: "demo-app",
    bridgeCliPath: "d:\\hackathon\\dist\\src\\cli.js",
  });
  assert.equal(first.created.length, 4);
  assert.equal(first.skipped.length, 0);
  assert.ok(fs.existsSync(path.join(tmpDir, ".agents", "hooks.json")));
  assert.ok(fs.existsSync(path.join(tmpDir, "AGENTS.md")));

  // Second run without --force skips all 4 files safely
  const second = runInit({
    targetDir: tmpDir,
    project: "demo-app",
    bridgeCliPath: "d:\\hackathon\\dist\\src\\cli.js",
  });
  assert.equal(second.created.length, 0);
  assert.equal(second.skipped.length, 4);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});
