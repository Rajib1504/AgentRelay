import { NextResponse } from "next/server";
import {
  assertLocalMutation,
  getDefaultProject,
  getRelayClient,
  jsonError,
} from "@/lib/server";
import { condenseErrorOutput, scrubSecrets } from "@agentrelay/scrub";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = assertLocalMutation(req);
  if (blocked) return blocked;

  try {
    const body = (await req.json()) as {
      query?: string;
      command?: string;
      project?: string;
    };
    const rawQuery = body.query?.trim() || "";
    const rawCommand = body.command?.trim() || "node --test";
    const project = body.project?.trim() || getDefaultProject();

    if (!rawQuery) {
      return NextResponse.json(
        { ok: false, error: "Enter an error message or development problem to test recall." },
        { status: 400 }
      );
    }

    const errorText = condenseErrorOutput(rawQuery, 1500);
    const command = scrubSecrets(rawCommand);
    const client = getRelayClient(15000);

    const [matched, memories, briefing] = await Promise.all([
      client.matchSkills({ project, errorText, command }),
      client.searchMemories(errorText, { limit: 6 }),
      client.briefing({ project, cue: errorText, budgetChars: 2500 }),
    ]);

    return NextResponse.json({
      ok: true,
      project,
      sanitizedQuery: errorText,
      sanitizedCommand: command,
      skills: matched.skills ?? [],
      attempts: matched.attempts ?? [],
      memories,
      briefing: briefing.briefing ?? "",
    });
  } catch (err) {
    return jsonError(err);
  }
}
