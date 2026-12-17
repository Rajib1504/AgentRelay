import {
  AgentRelayClient,
  deriveProjectName,
  formatGeniffyError,
  isBridgeDisabled,
} from "../geniffy-client.js";
import { condenseErrorOutput, scrubSecrets } from "../scrub.js";

export interface PostToolUseInput {
  toolCall?: {
    id?: string;
    name?: string;
    args?: Record<string, unknown>;
  };
  result?: string;
  error?: string;
  cwd?: string;
  workspacePaths?: string[];
}

export interface PostToolUseOutput {
  overwriteResult?: string;
}

export function isCommandFailure(result: string, error: string): boolean {
  if (error && error.trim().length > 0) return true;
  if (/Command exited with code [1-9]\d*/.test(result)) return true;
  if (/\bERR_[A-Z0-9_]+\b/.test(result)) return true;
  if (/^✖\s/m.test(result) || /\bfail [1-9]\d*/i.test(result)) return true;
  return false;
}

export async function handlePostToolUse(
  input: PostToolUseInput,
  clientFactory: () => AgentRelayClient = () => new AgentRelayClient()
): Promise<PostToolUseOutput> {
  if (isBridgeDisabled()) return {};

  const result = input.result ?? "";
  const error = input.error ?? "";
  if (!isCommandFailure(result, error)) {
    return {};
  }

  try {
    const client = clientFactory();
    const project = deriveProjectName(input.cwd, input.workspacePaths);
    const command = scrubSecrets(
      String(input.toolCall?.args?.CommandLine ?? input.toolCall?.name ?? "")
    );
    const errorText = condenseErrorOutput(error ? `${error}\n${result}` : result);

    const matched = await client.matchSkills({ project, errorText, command });
    const skills = matched.skills ?? [];
    const attempts = matched.attempts ?? [];
    if (skills.length === 0 && attempts.length === 0) {
      return {};
    }

    const lines: string[] = ["<memory>", "AgentRelay matched shared memory for this error:"];
    if (attempts.length > 0) {
      lines.push("", "Previously tried and failed (skip these dead ends):");
      for (const a of attempts.slice(0, 3)) {
        if (a.line) lines.push(`- ${a.line}`);
      }
    }
    if (skills.length > 0) {
      lines.push("", "Verified fixes from earlier sessions (verify fit before applying):");
      for (const s of skills.slice(0, 2)) {
        lines.push(s.card || `- ${s.title ?? s.statement ?? `Skill #${s.id}`}`);
      }
    }
    lines.push(
      "</memory>",
      "(Notes from shared memory — validate against the current repository before running.)"
    );

    return {
      overwriteResult: `${result}\n\n${lines.join("\n")}`,
    };
  } catch (err) {
    process.stderr.write(`[agentrelay:post-tool] ${formatGeniffyError(err)}\n`);
    return {};
  }
}
