import { NextResponse } from "next/server";
import {
  assertLocalMutation,
  getDefaultProject,
  getRelayClient,
  jsonError,
} from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const project = url.searchParams.get("project")?.trim() || getDefaultProject();
    const client = getRelayClient(12000);

    const [briefing, handoffMemories] = await Promise.all([
      client.briefing({ project, cue: `Latest Done Next Broken handoff for ${project}`, budgetChars: 4500 }),
      client.searchMemories(`Session Handoff ${project}`, { limit: 10 }),
    ]);

    return NextResponse.json({
      ok: true,
      project,
      briefing: briefing.briefing ?? "",
      lessons: briefing.lessons ?? [],
      attempts: briefing.attempts ?? [],
      handoffMemories,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  const blocked = assertLocalMutation(req);
  if (blocked) return blocked;

  try {
    const body = (await req.json()) as {
      project?: string;
      done?: string;
      next?: string;
      broken?: string;
    };
    const project = body.project?.trim() || getDefaultProject();
    const done = body.done?.trim() || "";
    const next = body.next?.trim() || "";
    const broken = body.broken?.trim() || "none";

    if (!done || !next) {
      return NextResponse.json(
        { ok: false, error: "Both 'done' and 'next' fields are required for a handoff." },
        { status: 400 }
      );
    }

    const client = getRelayClient(20000);
    const source = await client.saveHandoff({ project, done, next, broken });
    let finalSource = source;
    if (source.id && source.status === "reading") {
      try {
        finalSource = await client.waitSource(source.id, { timeoutMs: 15000, intervalMs: 1000 });
      } catch {
        // Non-fatal if learning takes longer than 15s
      }
    }
    return NextResponse.json({ ok: true, project, source: finalSource }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
