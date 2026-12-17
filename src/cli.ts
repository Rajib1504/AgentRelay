#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleSessionStart } from "./hooks/session-start.js";
import { handlePostToolUse } from "./hooks/post-tool.js";
import { handleStop } from "./hooks/stop.js";
import { runHandoff } from "./commands/handoff.js";
import { runStatus } from "./commands/status.js";
import { runInit } from "./commands/init.js";

async function readStdinJson<T>(): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {} as T;
  return JSON.parse(raw) as T;
}

function getFlag(args: string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

async function main(): Promise<void> {
  const [, , cmd, ...rest] = process.argv;

  switch (cmd) {
    case "hook-session-start": {
      const payload = await readStdinJson<Parameters<typeof handleSessionStart>[0]>();
      const out = await handleSessionStart(payload);
      process.stdout.write(`${JSON.stringify(out)}\n`);
      return;
    }
    case "hook-post-tool": {
      const payload = await readStdinJson<Parameters<typeof handlePostToolUse>[0]>();
      const out = await handlePostToolUse(payload);
      process.stdout.write(`${JSON.stringify(out)}\n`);
      return;
    }
    case "hook-stop": {
      const payload = await readStdinJson<Parameters<typeof handleStop>[0]>();
      const out = await handleStop(payload);
      process.stdout.write(`${JSON.stringify(out)}\n`);
      return;
    }
    case "status": {
      await runStatus(getFlag(rest, "--project"));
      return;
    }
    case "init": {
      const targetDir = getFlag(rest, "--dir") ?? process.cwd();
      const project = getFlag(rest, "--project");
      const force = rest.includes("--force");
      const bridgeCliPath = fileURLToPath(import.meta.url);
      const res = runInit({ targetDir, project, bridgeCliPath, force });
      console.log(JSON.stringify({ ok: true, ...res }, null, 2));
      return;
    }
    case "handoff": {
      const done = getFlag(rest, "--done");
      const next = getFlag(rest, "--next");
      const broken = getFlag(rest, "--broken") ?? "none";
      const project = getFlag(rest, "--project");
      if (!done || !next) {
        console.error('Usage: agentrelay handoff --done "..." --next "..." [--broken "..."] [--project "..."]');
        process.exitCode = 1;
        return;
      }
      await runHandoff({ done, next, broken, project });
      return;
    }
    default: {
      console.log(
        [
          "AgentRelay CLI — Antigravity <-> Geniffy Shared Memory Bridge",
          "",
          "Commands:",
          "  init [--dir <path>] [--project <name>] [--force]    Configure AgentRelay hooks & protocol in any repository",
          "  status [--project <name>]                           Verify Geniffy space auth & list recent sessions",
          '  handoff --done "..." --next "..." [--broken "..."]  Save structured session handoff to Geniffy',
          "  hook-session-start                                  Antigravity SessionStart hook handler (stdin/stdout JSON)",
          "  hook-post-tool                                      Antigravity PostToolUse hook handler (stdin/stdout JSON)",
          "  hook-stop                                           Antigravity Stop hook handler (stdin/stdout JSON)",
        ].join("\n")
      );
    }
  }
}

main().catch((err) => {
  process.stderr.write(`[agentrelay] fatal: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});
