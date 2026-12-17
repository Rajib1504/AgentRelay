import { AgentRelayClient, deriveProjectName, formatGeniffyError } from "../geniffy-client.js";

export async function runStatus(projectArg?: string): Promise<void> {
  const project = projectArg || deriveProjectName();
  try {
    const client = new AgentRelayClient({ timeoutMs: 10000 });
    const me = await client.me();
    const sessions = await client.listSessions({ limit: 5 });
    console.log(
      JSON.stringify(
        {
          ok: true,
          project,
          space: me.space,
          memory: me.memory,
          recentSessions: (sessions.sessions ?? []).map((s) => ({
            id: s.id,
            project: s.project,
            tool: s.tool_name,
            result: s.result,
            about: s.about,
          })),
        },
        null,
        2
      )
    );
  } catch (err) {
    console.error(`[agentrelay:status] ${formatGeniffyError(err)}`);
    process.exitCode = 1;
  }
}
