import { AgentRelayClient, deriveProjectName, formatGeniffyError } from "../geniffy-client.js";

export interface HandoffArgs {
  project?: string;
  done: string;
  next: string;
  broken: string;
}

export async function runHandoff(args: HandoffArgs): Promise<void> {
  const client = new AgentRelayClient({ timeoutMs: 15000 });
  const project = args.project || deriveProjectName();
  try {
    const source = await client.saveHandoff({
      project,
      done: args.done,
      next: args.next,
      broken: args.broken,
    });
    console.log(
      JSON.stringify(
        {
          ok: true,
          project,
          sourceId: source.id,
          status: source.status,
          title: source.title,
        },
        null,
        2
      )
    );
  } catch (err) {
    console.error(`[agentrelay:handoff] ${formatGeniffyError(err)}`);
    process.exitCode = 1;
  }
}
