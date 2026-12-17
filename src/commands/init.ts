import fs from "node:fs";
import path from "node:path";

export interface InitOptions {
  targetDir: string;
  project?: string;
  bridgeCliPath: string;
  force?: boolean;
}

export interface InitResult {
  targetDir: string;
  project: string;
  created: string[];
  skipped: string[];
}

function writeIfAllowed(filePath: string, content: string, force: boolean, created: string[], skipped: string[]) {
  if (fs.existsSync(filePath) && !force) {
    skipped.push(filePath);
    return;
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  created.push(filePath);
}

/**
 * Initializes AgentRelay configuration in any target repository without copying the full AgentRelay repo.
 */
export function runInit(opts: InitOptions): InitResult {
  const targetDir = path.resolve(opts.targetDir);
  const project = opts.project || path.basename(targetDir) || "project";
  const force = Boolean(opts.force);
  const created: string[] = [];
  const skipped: string[] = [];

  const cliCmd = `node "${opts.bridgeCliPath}"`;
  const hooksJson = JSON.stringify(
    {
      "agentrelay-memory-bridge": {
        enabled: true,
        SessionStart: [{ type: "command", command: `${cliCmd} hook-session-start`, timeout: 8 }],
        PostToolUse: [
          {
            matcher: "run_command",
            hooks: [{ type: "command", command: `${cliCmd} hook-post-tool`, timeout: 8 }],
          },
        ],
        Stop: [{ type: "command", command: `${cliCmd} hook-stop`, timeout: 12 }],
      },
    },
    null,
    2
  );

  const agentsMd = [
    `# ${project} — Shared Coding Agent Memory Protocol (AgentRelay)`,
    "",
    "1. **Recall before acting:** Call Geniffy `briefing` with your task as `cue` and `project: \"" + project + "\"`.",
    "2. **Check dead ends before fixing:** Call Geniffy `skills` or `search` with exact error text before retrying fixes.",
    "3. **Save verified outcomes only:** Record verified fixes (with passing test commands) via `remember`; never save guesses or secrets.",
    "4. **Correct outdated facts:** Use `correct` on superseded memory IDs.",
    "5. **Session handoff:** End every session with a `Done / Next / Broken` handoff.",
    "",
  ].join("\n");

  const claudeMd = "@AGENTS.md\n";
  const envExample = [
    "# AgentRelay Environment Configuration",
    "GENIFFY_API_KEY=gnf_live_replace_with_space_scoped_key",
    `AGENTRELAY_PROJECT=${project}`,
    "AGENTRELAY_DISABLED=0",
    "",
  ].join("\n");

  writeIfAllowed(path.join(targetDir, ".agents", "hooks.json"), `${hooksJson}\n`, force, created, skipped);
  writeIfAllowed(path.join(targetDir, "AGENTS.md"), agentsMd, force, created, skipped);
  writeIfAllowed(path.join(targetDir, "CLAUDE.md"), claudeMd, force, created, skipped);
  writeIfAllowed(path.join(targetDir, ".env.example"), envExample, force, created, skipped);

  return { targetDir, project, created, skipped };
}
