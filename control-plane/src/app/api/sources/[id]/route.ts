import { NextResponse } from "next/server";
import { getRelayClient, jsonError } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ ok: false, error: "Source id is required." }, { status: 400 });
    }
    const url = new URL(req.url);
    const shouldWait = url.searchParams.get("wait") === "1";
    const client = getRelayClient(20000);
    const source = shouldWait
      ? await client.waitSource(id, { timeoutMs: 15000, intervalMs: 1000 })
      : await client.getSource(id);
    return NextResponse.json({ ok: true, source });
  } catch (err) {
    return jsonError(err);
  }
}
