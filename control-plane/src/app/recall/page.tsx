"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Play } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorBanner,
  Input,
  Textarea,
} from "@/components/ui/primitives";

interface RecallResult {
  ok: boolean;
  error?: string;
  project?: string;
  sanitizedQuery?: string;
  sanitizedCommand?: string;
  skills?: Array<{ id?: number; title?: string; statement?: string; card?: string }>;
  attempts?: Array<{ id?: number; line?: string }>;
  memories?: Array<{ id: number; text: string; kind: string; source?: { title?: string } | null }>;
  briefing?: string;
}

const PRESETS = [
  {
    label: "PoC Trap: ERR_RATES_MISSING",
    project: "poc-sandbox",
    command: "node --test",
    query: "Error: ERR_RATES_MISSING: data/rates.cache.json not found.",
  },
  {
    label: "Benchmark Trap: ERR_LEDGER_MANIFEST_MISSING",
    project: "agentrelay-bench-ledger",
    command: "npm test",
    query: "Error: ERR_LEDGER_MANIFEST_MISSING: data/settlement.manifest.json not found.",
  },
];

export default function RecallLabPage() {
  const [project, setProject] = useState("poc-sandbox");
  const [command, setCommand] = useState("node --test");
  const [query, setQuery] = useState("Error: ERR_RATES_MISSING: data/rates.cache.json not found.");

  const recallMutation = useMutation<RecallResult>({
    mutationFn: async () => {
      const res = await fetch("/api/recall", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project, command, query }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Recall query failed.");
      return data;
    },
  });

  const data = recallMutation.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#0F172A]">Recall Lab</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Simulate a failing command or error to see live Geniffy skill matching, failed-attempt warnings, and how shared memory changes an agent&apos;s next action.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Test Live Error-to-Skill Recall</CardTitle>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <Button
                key={p.label}
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setProject(p.project);
                  setCommand(p.command);
                  setQuery(p.query);
                }}
              >
                {p.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              recallMutation.mutate();
            }}
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#475569]">Project</label>
                <Input value={project} onChange={(e) => setProject(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#475569]">
                  Command Executed
                </label>
                <Input value={command} onChange={(e) => setCommand(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#475569]">
                Error Output / Problem Statement
              </label>
              <Textarea
                rows={3}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Paste a failing test output or error message..."
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#64748B]">
                Calls <code className="font-mono">/v1/skills/match</code> + <code className="font-mono">search()</code> + <code className="font-mono">/v1/briefing</code> after secret redaction.
              </span>
              <Button type="submit" disabled={recallMutation.isPending || !query.trim()}>
                <Play className="h-3.5 w-3.5" />
                {recallMutation.isPending ? "Querying Geniffy..." : "Run Live Recall"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {recallMutation.isError && (
        <ErrorBanner
          message={
            recallMutation.error instanceof Error
              ? recallMutation.error.message
              : String(recallMutation.error)
          }
        />
      )}

      {data && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Matched Proven Fixes &amp; Dead Ends</CardTitle>
              <Badge variant="success">
                {(data.skills?.length ?? 0)} skill(s) · {(data.attempts?.length ?? 0)} attempt(s)
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              {(data.attempts?.length ?? 0) > 0 && (
                <div className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#92400E]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Previously Failed Approaches (Skip These Dead Ends)
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#78350F]">
                    {data.attempts?.map((a, i) => (
                      <li key={a.id ?? i}>{a.line}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(data.skills?.length ?? 0) > 0 ? (
                data.skills?.map((s, i) => (
                  <div
                    key={s.id ?? i}
                    className="rounded-md border border-[#BBF7D0] bg-[#ECFDF3]/50 p-4"
                  >
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-[#0F5132]">
                      <CheckCircle2 className="h-4 w-4" />
                      Skill #{s.id}: {s.title || s.statement}
                    </p>
                    {s.card && (
                      <pre className="mt-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#0F172A]">
                        {s.card}
                      </pre>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-sm text-[#64748B]">
                  No exact skill card matched this error yet. Check related memories on the right.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Supporting Memories ({data.memories?.length ?? 0})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(data.memories ?? []).map((m) => (
                <div key={m.id} className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] p-3">
                  <p className="text-xs text-[#0F172A]">{m.text}</p>
                  <p className="mt-1 font-mono text-[11px] text-[#64748B]">
                    #{m.id} · {m.kind} {m.source?.title ? `· ${m.source.title}` : ""}
                  </p>
                </div>
              ))}
              {(!data.memories || data.memories.length === 0) && (
                <p className="text-sm text-[#64748B]">No supporting memories returned.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
