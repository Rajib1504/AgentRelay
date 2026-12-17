import { NextResponse } from "next/server";
import { assertLocalMutation, getRelayClient, jsonError } from "@/lib/server";

export const dynamic = "force-dynamic";

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const numId = parseId(id);
    if (!numId) {
      return NextResponse.json({ ok: false, error: "Invalid memory id." }, { status: 400 });
    }
    const client = getRelayClient(10000);
    const detail = await client.getMemory(numId);
    return NextResponse.json({ ok: true, ...detail });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = assertLocalMutation(req);
  if (blocked) return blocked;

  try {
    const { id } = await context.params;
    const numId = parseId(id);
    if (!numId) {
      return NextResponse.json({ ok: false, error: "Invalid memory id." }, { status: 400 });
    }
    const body = (await req.json()) as { text?: string };
    const text = body.text?.trim() || "";
    if (!text) {
      return NextResponse.json(
        { ok: false, error: "Correction text is required." },
        { status: 400 }
      );
    }

    const client = getRelayClient(15000);
    const result = await client.correctMemory(numId, text);
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = assertLocalMutation(req);
  if (blocked) return blocked;

  try {
    const { id } = await context.params;
    const numId = parseId(id);
    if (!numId) {
      return NextResponse.json({ ok: false, error: "Invalid memory id." }, { status: 400 });
    }

    const client = getRelayClient(12000);
    await client.deleteMemory(numId);
    return NextResponse.json({ ok: true, deletedId: numId });
  } catch (err) {
    return jsonError(err);
  }
}
