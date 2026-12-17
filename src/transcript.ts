import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { sanitizeForMemory } from "./scrub.js";

/**
 * OpenAI-compatible message format accepted by Geniffy POST /v1/memories (session mode).
 */
export interface GeniffySessionMessage {
  role: "user" | "assistant" | "tool";
  content: string | null;
  name?: string;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: {
      name: string;
      arguments: string;
    };
  }>;
}

export interface TranscriptTokenStats {
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  plannerTurns: number;
  toolCalls: number;
  failedCommands: number;
}

export interface ParsedTranscript {
  messages: GeniffySessionMessage[];
  lastStepIndex: number;
  stats: TranscriptTokenStats;
}

interface RawTranscriptToolCall {
  id?: string;
  name?: string;
  args?: unknown;
  arguments?: unknown;
}

interface RawTranscriptEntry {
  step_index?: number;
  type?: string;
  content?: unknown;
  text?: unknown;
  exit_code?: number;
  tool_name?: string;
  tool_call_id?: string;
  tool_calls?: RawTranscriptToolCall[];
  input_tokens?: number;
  cache_read_tokens?: number;
  output_tokens?: number;
}

function stringifyContent(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/**
 * Parse Antigravity's transcript.jsonl starting strictly after `afterStepIndex`.
 * Converts USER_INPUT, PLANNER_RESPONSE (with tool_calls), and GENERIC tool results
 * into scrubbed Geniffy session messages.
 */
export function parseAntigravityTranscript(
  transcriptPath: string,
  afterStepIndex = -1
): ParsedTranscript {
  const stats: TranscriptTokenStats = {
    inputTokens: 0,
    cacheReadTokens: 0,
    outputTokens: 0,
    plannerTurns: 0,
    toolCalls: 0,
    failedCommands: 0,
  };

  if (!transcriptPath || !fs.existsSync(transcriptPath)) {
    return { messages: [], lastStepIndex: afterStepIndex, stats };
  }

  const raw = fs.readFileSync(transcriptPath, "utf8");
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const messages: GeniffySessionMessage[] = [];
  let lastStepIndex = afterStepIndex;
  const pendingToolCallIds: Array<{ id: string; name: string }> = [];

  for (let i = 0; i < lines.length; i++) {
    let entry: RawTranscriptEntry;
    try {
      entry = JSON.parse(lines[i]) as RawTranscriptEntry;
    } catch {
      continue;
    }

    const stepIdx = typeof entry.step_index === "number" ? entry.step_index : i;

    // Accumulate full-session token/tool stats regardless of cursor
    if (entry.type === "PLANNER_RESPONSE") {
      stats.plannerTurns += 1;
      stats.inputTokens += Number(entry.input_tokens ?? 0);
      stats.cacheReadTokens += Number(entry.cache_read_tokens ?? 0);
      stats.outputTokens += Number(entry.output_tokens ?? 0);
      if (Array.isArray(entry.tool_calls)) {
        stats.toolCalls += entry.tool_calls.length;
      }
    } else if (entry.type === "GENERIC" && typeof entry.exit_code === "number" && entry.exit_code !== 0) {
      stats.failedCommands += 1;
    }

    if (stepIdx <= afterStepIndex) {
      continue;
    }
    lastStepIndex = Math.max(lastStepIndex, stepIdx);

    if (entry.type === "USER_INPUT") {
      const text = sanitizeForMemory(stringifyContent(entry.content ?? entry.text), 4000).trim();
      if (text) {
        messages.push({ role: "user", content: text });
      }
      continue;
    }

    if (entry.type === "PLANNER_RESPONSE") {
      const rawText = stringifyContent(entry.content ?? entry.text).trim();
      const text = rawText ? sanitizeForMemory(rawText, 3000) : null;
      const calls = Array.isArray(entry.tool_calls) ? entry.tool_calls : [];

      if (calls.length > 0) {
        const mappedCalls = calls.map((tc, idx) => {
          const id = tc.id || `call_${stepIdx}_${idx}`;
          const name = tc.name || "tool";
          const argStr = sanitizeForMemory(stringifyContent(tc.args ?? tc.arguments ?? {}), 1500);
          pendingToolCallIds.push({ id, name });
          return {
            id,
            type: "function" as const,
            function: { name, arguments: argStr },
          };
        });
        messages.push({
          role: "assistant",
          content: text,
          tool_calls: mappedCalls,
        });
      } else if (text) {
        messages.push({ role: "assistant", content: text });
      }
      continue;
    }

    if (entry.type === "GENERIC") {
      const rawOut = stringifyContent(entry.content);
      const exitPrefix = typeof entry.exit_code === "number" ? `[exit_code=${entry.exit_code}]\n` : "";
      const content = sanitizeForMemory(`${exitPrefix}${rawOut}`, 2000).trim();
      const matched = pendingToolCallIds.shift();
      const toolCallId = entry.tool_call_id || matched?.id;
      const toolName = entry.tool_name || matched?.name || "tool";
      if (content && toolCallId) {
        messages.push({
          role: "tool",
          tool_call_id: toolCallId,
          name: toolName,
          content,
        });
      }
    }
  }

  return { messages, lastStepIndex, stats };
}

function cursorFilePath(conversationId: string, stateDir?: string): string {
  const safeId = conversationId.replace(/[^a-zA-Z0-9._-]/g, "_");
  const dir = stateDir ?? path.join(os.tmpdir(), "agentrelay-cursors");
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, `${safeId}.json`);
}

export function readSyncCursor(conversationId: string, stateDir?: string): number {
  const file = cursorFilePath(conversationId, stateDir);
  if (!fs.existsSync(file)) return -1;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { lastStepIndex?: number };
    return typeof parsed.lastStepIndex === "number" ? parsed.lastStepIndex : -1;
  } catch {
    return -1;
  }
}

export function writeSyncCursor(conversationId: string, lastStepIndex: number, stateDir?: string): void {
  const file = cursorFilePath(conversationId, stateDir);
  fs.writeFileSync(
    file,
    JSON.stringify({ conversationId, lastStepIndex, updatedAt: new Date().toISOString() }, null, 2),
    "utf8"
  );
}
