import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { REPO_ROOT } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const candidates = [
    path.join(REPO_ROOT, "benchmark", "results"),
    path.join(process.cwd(), "benchmark", "results"),
  ];
  const resultsDir = candidates.find((p) => fs.existsSync(p));
  if (!resultsDir) {
    return NextResponse.json({
      ok: true,
      runs: [],
      summaryMarkdown: "",
      resultsDir: candidates[0],
    });
  }

  const files = fs
    .readdirSync(resultsDir)
    .filter((f) => f.endsWith(".json") && !f.endsWith(".tmp.json"))
    .sort();

  const runs = files.map((file) => {
    const raw = fs.readFileSync(path.join(resultsDir, file), "utf8");
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return { file, ...parsed };
  });

  const summaryPath = path.join(resultsDir, "SUMMARY.md");
  const summaryMarkdown = fs.existsSync(summaryPath)
    ? fs.readFileSync(summaryPath, "utf8")
    : "";

  return NextResponse.json({
    ok: true,
    runs,
    summaryMarkdown,
    resultsDir,
  });
}
