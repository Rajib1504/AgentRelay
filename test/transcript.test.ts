import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  parseAntigravityTranscript,
  readSyncCursor,
  writeSyncCursor,
} from "../src/transcript.js";

test("parseAntigravityTranscript extracts turns, tool calls, token stats, and scrubs secrets", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agentrelay-test-"));
  const file = path.join(tmpDir, "transcript.jsonl");

  const entries = [
    { step_index: 0, type: "USER_INPUT", content: "Fix failing test; key is gnf_live_abcdef1234567890" },
    {
      step_index: 1,
      type: "PLANNER_RESPONSE",
      content: "Running node --test",
      input_tokens: 1200,
      cache_read_tokens: 400,
      output_tokens: 150,
      tool_calls: [{ id: "tc_1", name: "run_command", args: { CommandLine: "node --test" } }],
    },
    { step_index: 2, type: "GENERIC", exit_code: 1, content: "Error: ERR_RATES_MISSING" },
    { step_index: 3, type: "PLANNER_RESPONSE", content: "Done, tests pass.", input_tokens: 800, output_tokens: 50 },
  ];

  fs.writeFileSync(file, entries.map((e) => JSON.stringify(e)).join("\n"), "utf8");

  const first = parseAntigravityTranscript(file, -1);
  assert.equal(first.messages.length, 4);
  assert.equal(first.lastStepIndex, 3);
  assert.equal(first.stats.inputTokens, 2000);
  assert.equal(first.stats.cacheReadTokens, 400);
  assert.equal(first.stats.outputTokens, 200);
  assert.equal(first.stats.toolCalls, 1);
  assert.equal(first.stats.failedCommands, 1);
  assert.doesNotMatch(first.messages[0].content ?? "", /abcdef1234567890/);
  assert.equal(first.messages[2].role, "tool");
  assert.equal(first.messages[2].tool_call_id, "tc_1");

  // Incremental parse after step 3 should return 0 new messages
  const second = parseAntigravityTranscript(file, first.lastStepIndex);
  assert.equal(second.messages.length, 0);

  // Cursor persistence check
  assert.equal(readSyncCursor("conv-1", tmpDir), -1);
  writeSyncCursor("conv-1", 3, tmpDir);
  assert.equal(readSyncCursor("conv-1", tmpDir), 3);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
