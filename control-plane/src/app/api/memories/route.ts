import { NextResponse } from "next/server";
import type { Kind } from "geniffy";
import { assertLocalMutation, getRelayClient, jsonError } from "@/lib/server";

export const dynamic = "force-dynamic";

const VALID_KINDS = new Set<Kind>(["all", "people", "plan", "pref", "detail"]);

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() || "";
    const rawKind = (url.searchParams.get("kind") || "all") as Kind;
    const kind: Kind = VALID_KINDS.has(rawKind) ? rawKind : "all";
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 30), 1), 100);
    const cursorParam = url.searchParams.get("cursor");
    const cursor = cursorParam ? Number(cursorParam) : undefined;

    const client = getRelayClient(12000);

    if (q) {
      const memories = await client.searchMemories(q, { limit, kind });
      return NextResponse.json({
        ok: true,
        mode: "search",
        query: q,
        memories,
        total: memories.length,
        next: null,
        counts: {},
      });
    }

    const page = await client.listMemories({ kind, limit, cursor });
    return NextResponse.json({
      ok: true,
      mode: "list",
      query: "",
      memories: page.memories ?? [],
      total: page.total ?? 0,
      next: page.next ?? null,
      counts: page.counts ?? {},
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
      text?: string;
      title?: string;
      wait?: boolean;
    };
    const text = body.text?.trim() || "";
    const title = body.title?.trim() || undefined;
    if (!text) {
      return NextResponse.json(
        { ok: false, error: "Memory text is required." },
        { status: 400 }
      );
    }

    const client = getRelayClient(20000);
    const source = await client.addMemory({ text, title });

    let finalSource = source;
    if (body.wait && source.id && source.status === "reading") {
      try {
        finalSource = await client.waitSource(source.id, { timeoutMs: 15000, intervalMs: 1000 });
      } catch {
        // Keep initial reading status if wait times out; client can poll /api/sources/[id]
      }
    }

    return NextResponse.json({ ok: true, source: finalSource }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
