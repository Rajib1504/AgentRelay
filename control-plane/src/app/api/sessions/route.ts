import { NextResponse } from "next/server";
import { getRelayClient, jsonError } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const project = url.searchParams.get("project")?.trim() || undefined;
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 25), 1), 50);

    const client = getRelayClient(12000);
    const res = await client.listSessions({ project, limit });
    return NextResponse.json({
      ok: true,
      sessions: res.sessions ?? [],
    });
  } catch (err) {
    return jsonError(err);
  }
}
