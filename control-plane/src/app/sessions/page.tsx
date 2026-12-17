"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, RefreshCw, Send } from "lucide-react";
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

interface SessionItem {
  id: string;
  project?: string | null;
  tool_name?: string | null;
  about?: string | null;
  result?: string | null;
  started_at?: string | null;
}

interface SkillItem {
  id?: number;
  title?: string;
  statement?: string;
  project?: string | null;
  review?: string;
  card?: string;
}

interface RuleItem {
  id?: number;
  kind?: string;
  title?: string;
  statement?: string;
  do?: string | null;
  dont?: string | null;
}

export default function SessionsPage() {
  const queryClient = useQueryClient();
  const [project, setProject] = useState("agentrelay");
  const [done, setDone] = useState("");
  const [next, setNext] = useState("");
  const [broken, setBroken] = useState("none");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const sessionsQuery = useQuery<{ ok: boolean; error?: string; sessions?: SessionItem[] }>({
    queryKey: ["sessions"],
    queryFn: async () => (await fetch("/api/sessions?limit=25")).json(),
  });

  const skillsQuery = useQuery<{
    ok: boolean;
    error?: string;
    skills?: SkillItem[];
    rules?: RuleItem[];
    attempts?: Array<{ id?: number; line?: string }>;
    reviewDashboardUrl?: string;
  }>({
    queryKey: ["skills"],
    queryFn: async () => (await fetch("/api/skills?limit=50")).json(),
  });

  const handoffMutation = useMutation({
    mutationFn: async () => {
      setFormError(null);
      setSavedNotice(null);
      const res = await fetch("/api/handoffs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project, done, next, broken }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to save handoff.");
      return data;
    },
    onSuccess: (data) => {
      setDone("");
      setNext("");
      setBroken("none");
      setSavedNotice(`Handoff saved to Geniffy (source: ${data.source?.id ?? "ok"}).`);
      queryClient.invalidateQueries({ queryKey: ["handoffs-overview"] });
      queryClient.invalidateQueries({ queryKey: ["memories"] });
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : String(err)),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#0F172A]">
            Sessions &amp; Handoffs
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Cross-agent session timeline, extracted skills &amp; rules, and structured Done / Next / Broken handoffs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={sessionsQuery.isFetching || skillsQuery.isFetching}
            onClick={() => {
              void sessionsQuery.refetch();
              void skillsQuery.refetch();
            }}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${sessionsQuery.isFetching || skillsQuery.isFetching ? "animate-spin" : ""}`}
            />
            {sessionsQuery.isFetching || skillsQuery.isFetching ? "Refreshing..." : "Refresh"}
          </Button>
          <a
            href={skillsQuery.data?.reviewDashboardUrl || "https://geniffy.com/app/skills/review"}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Manage Skill Review in Geniffy
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {sessionsQuery.data && !sessionsQuery.data.ok && (
        <ErrorBanner message={sessionsQuery.data.error || "Failed to load sessions."} />
      )}
      {formError && <ErrorBanner message={formError} />}

      {/* Create Structured Handoff */}
      <Card>
        <CardHeader>
          <CardTitle>Record Structured Session Handoff (Done / Next / Broken)</CardTitle>
          <Badge variant="outline">Shared with next agent</Badge>
        </CardHeader>
        <CardContent>
          <form
            className="grid grid-cols-1 gap-3 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              handoffMutation.mutate();
            }}
          >
            <Input
              placeholder="Project name (e.g. agentrelay)"
              value={project}
              onChange={(e) => setProject(e.target.value)}
            />
            <Input
              placeholder="Broken / blockers (or 'none')"
              value={broken}
              onChange={(e) => setBroken(e.target.value)}
            />
            <Textarea
              rows={2}
              required
              placeholder="Done: What was completed and verified (include test results)..."
              value={done}
              onChange={(e) => setDone(e.target.value)}
            />
            <Textarea
              rows={2}
              required
              placeholder="Next: Immediate next step for the incoming coding agent..."
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
            <div className="md:col-span-2 flex items-center justify-between gap-3">
              {savedNotice ? (
                <span className="font-mono text-xs text-[#0F5132]">{savedNotice}</span>
              ) : (
                <span className="text-xs text-[#64748B]">
                  Saved directly to Geniffy so the next tool recalls it on SessionStart.
                </span>
              )}
              <Button type="submit" disabled={handoffMutation.isPending || !done.trim() || !next.trim()}>
                <Send className="h-3.5 w-3.5" />
                {handoffMutation.isPending ? "Saving..." : "Save Handoff"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Sessions Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Cross-Agent Session Timeline ({sessionsQuery.data?.sessions?.length ?? 0})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-[#E2E8F0] p-0">
          {sessionsQuery.isLoading ? (
            <p className="p-5 text-sm text-[#64748B]">Loading sessions...</p>
          ) : (sessionsQuery.data?.sessions ?? []).length === 0 ? (
            <p className="p-5 text-sm text-[#64748B]">No sessions recorded yet.</p>
          ) : (
            (sessionsQuery.data?.sessions ?? []).map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[#0F172A]">
                    {s.about || "Coding session"}
                  </p>
                  <p className="font-mono text-xs text-[#64748B]">
                    Tool: {s.tool_name || "Agent"} · Project: {s.project || "n/a"} · ID: {s.id.slice(0, 12)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {s.started_at && (
                    <span className="font-mono text-[11px] text-[#64748B]">
                      {new Date(s.started_at).toLocaleString()}
                    </span>
                  )}
                  <Badge variant={s.result === "passed" ? "success" : "neutral"}>
                    {s.result || "synced"}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Learned Skills & Rules */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Learned Skills ({skillsQuery.data?.skills?.length ?? 0})</CardTitle>
            <Badge variant="outline">Human Review in Geniffy UI</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {(skillsQuery.data?.skills ?? []).map((sk, idx) => (
              <div key={sk.id ?? idx} className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#0F172A]">
                    #{sk.id} {sk.title || sk.statement}
                  </p>
                  <Badge variant={sk.review === "live" ? "success" : "warning"}>
                    {sk.review || "review"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-[#475569]">{sk.statement}</p>
              </div>
            ))}
            {(!skillsQuery.data?.skills || skillsQuery.data.skills.length === 0) && (
              <p className="text-sm text-[#64748B]">No extracted skills yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Project Rules &amp; Lessons ({skillsQuery.data?.rules?.length ?? 0})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(skillsQuery.data?.rules ?? []).map((r, idx) => (
              <div key={r.id ?? idx} className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#0F172A]">{r.title}</p>
                  <Badge variant="neutral">{r.kind || "rule"}</Badge>
                </div>
                <p className="mt-1 text-xs text-[#475569]">{r.statement}</p>
                {r.dont && (
                  <p className="mt-1.5 font-mono text-[11px] text-[#991B1B]">
                    Avoid: {r.dont}
                  </p>
                )}
              </div>
            ))}
            {(!skillsQuery.data?.rules || skillsQuery.data.rules.length === 0) && (
              <p className="text-sm text-[#64748B]">No project rules recorded yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
