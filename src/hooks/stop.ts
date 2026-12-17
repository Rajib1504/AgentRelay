import {
  AgentRelayClient,
  deriveProjectName,
  formatGeniffyError,
  isBridgeDisabled,
} from "../geniffy-client.js";
import {
  parseAntigravityTranscript,
  readSyncCursor,
  writeSyncCursor,
} from "../transcript.js";

export interface StopHookInput {
  conversationId?: string;
  transcriptPath?: string;
  fullyIdle?: boolean;
  cwd?: string;
  workspacePaths?: string[];
}

export interface StopHookOutput {
  decision: "allow";
}

export async function handleStop(
  input: StopHookInput,
  clientFactory: () => AgentRelayClient = () => new AgentRelayClient(),
  cursorDir?: string
): Promise<StopHookOutput> {
  if (isBridgeDisabled()) return { decision: "allow" };
  if (input.fullyIdle === false) return { decision: "allow" };
  if (!input.conversationId || !input.transcriptPath) return { decision: "allow" };

  try {
    const cursor = readSyncCursor(input.conversationId, cursorDir);
    const parsed = parseAntigravityTranscript(input.transcriptPath, cursor);
    if (parsed.messages.length === 0) {
      return { decision: "allow" };
    }

    const client = clientFactory();
    const project = deriveProjectName(input.cwd, input.workspacePaths);

    // Geniffy accepts up to 500 messages per session save call; chunk conservatively at 200.
    const chunkSize = 200;
    for (let i = 0; i < parsed.messages.length; i += chunkSize) {
      const chunk = parsed.messages.slice(i, i + chunkSize);
      await client.saveSession({
        sessionId: input.conversationId,
        project,
        messages: chunk,
      });
    }

    writeSyncCursor(input.conversationId, parsed.lastStepIndex, cursorDir);
  } catch (err) {
    process.stderr.write(`[agentrelay:stop] ${formatGeniffyError(err)}\n`);
  }

  return { decision: "allow" };
}
