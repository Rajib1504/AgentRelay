import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDefaultProject, getRelayClient, jsonError, REPO_ROOT } from "@/lib/server";

export const dynamic = "force-dynamic";

function readHooksStatus(): { exists: boolean; enabled: boolean } {
  try {
    const p = path.join(REPO_ROOT, ".agents", "hooks.json");
    if (!fs.existsSync(p)) return { exists: false, enabled: false };
    const parsed = JSON.parse(fs.readFileSync(p, "utf8")) as {
      "agentrelay-memory-bridge"?: { enabled?: boolean };
    };
    return {
      exists: true,
      enabled: parsed["agentrelay-memory-bridge"]?.enabled === true,
    };
  } catch {
    return { exists: false, enabled: false };
  }
}

export async function GET() {
  const project = getDefaultProject();
  const hooks = readHooksStatus();
  const hasApiKey = Boolean(process.env.GENIFFY_API_KEY);
  const bridgeDisabled =
    process.env.AGENTRELAY_DISABLED === "1" || process.env.AGENTRELAY_DISABLED === "true";

  try {
    const client = getRelayClient(10000);
    const [me, sessionsRes, memoriesPage] = await Promise.all([
      client.me(),
      client.listSessions({ limit: 8 }),
      client.listMemories({ limit: 1 }),
    ]);

    return NextResponse.json({
      ok: true,
      connected: true,
      project,
      space: me.space,
      memory: me.memory,
      keyName: me.name,
      hasApiKey,
      bridgeDisabled,
      hooks,
      memoryTotal: memoriesPage.total ?? 0,
      memoryCounts: memoriesPage.counts ?? {},
      recentSessions: sessionsRes.sessions ?? [],
      reviewDashboardUrl: "https://geniffy.com/app/skills/review",
    });
  } catch (err) {
    return jsonError(err);
  }
}
