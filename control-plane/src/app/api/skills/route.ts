import { NextResponse } from "next/server";
import { getRelayClient, jsonError } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const project = url.searchParams.get("project")?.trim() || undefined;
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 50), 1), 100);

    const client = getRelayClient(12000);
    const res = await client.listSkills({ project, limit });
    return NextResponse.json({
      ok: true,
      skills: res.skills ?? [],
      attempts: res.attempts ?? [],
      rules: res.rules ?? [],
      reviewDashboardUrl: "https://geniffy.com/app/skills/review",
      reviewApiSupported: false,
    });
  } catch (err) {
    return jsonError(err);
  }
}
