"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, CheckCircle2, ExternalLink, RefreshCw, ShieldAlert } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, ErrorBanner } from "@/components/ui/primitives";

interface StatusResponse {
  ok: boolean;
  error?: string;
  connected?: boolean;
  project?: string;
  space?: string | null;
  memory?: string;
  keyName?: string | null;
  hasApiKey?: boolean;
  bridgeDisabled?: boolean;
  hooks?: { exists: boolean; enabled: boolean };
  memoryTotal?: number;
  memoryCounts?: Record<string, number>;
  recentSessions?: Array<{
    id: string;
    project?: string | null;
    tool_name?: string | null;
    about?: string | null;
    result?: string | null;
  }>;
  reviewDashboardUrl?: string;
}

interface HandoffsResponse {
  ok: boolean;
  briefing?: string;
  project?: string;
  error?: string;
}

interface BenchmarkResponse {
  ok: boolean;
  runs?: Array<{
    label: string;
    arm: string;
    durationSec: number;
    verification?: { verifiedPass: boolean; passed: number; total: number };
    metrics?: { bashCalls?: number; failedCommands?: number; inputTokens?: number | null };
  }>;
}

export default function OverviewPage() {
  const statusQuery = useQuery<StatusResponse>({
    queryKey: ["status"],
    queryFn: async () => (await fetch("/api/status")).json(),
  });

  const handoffQuery = useQuery<HandoffsResponse>({
    queryKey: ["handoffs-overview"],
    queryFn: async () => (await fetch("/api/handoffs")).json(),
  });

  const benchQuery = useQuery<BenchmarkResponse>({
    queryKey: ["benchmark-overview"],
    queryFn: async () => (await fetch("/api/benchmark")).json(),
  });

  const status = statusQuery.data;
  const offRun = benchQuery.data?.runs?.find((r) => r.arm === "memory-off");
  const onRun = benchQuery.data?.runs?.find((r) => r.arm === "memory-on");
  const isRefreshing =
    statusQuery.isFetching || handoffQuery.isFetching || benchQuery.isFetching;

  const handleRefresh = () => {
    void Promise.all([
      statusQuery.refetch(),
      handoffQuery.refetch(),
      benchQuery.refetch(),
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#0F172A]">
            Overview
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Switch your coding agent, not your project context. Live view of your shared Geniffy space.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleRefresh} disabled={isRefreshing}>
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              strokeWidth={1.75}
            />
            {isRefreshing ? "Refreshing..." : "Refresh"}
          </Button>
          <a
            href={status?.reviewDashboardUrl || "https://geniffy.com/app/skills/review"}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#0F5132] bg-[#0F5132] px-3 text-xs font-medium text-white hover:bg-[#0B3D26]"
          >
            Geniffy Review Gate
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
          </a>
        </div>
      </div>

      {status && !status.ok && <ErrorBanner message={status.error || "Unable to reach Geniffy."} />}

      {/* Row 1: 4-column status metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
              Geniffy Space
            </p>
            <p className="mt-2 font-mono text-lg font-semibold text-[#0F172A]">
              {statusQuery.isLoading ? "..." : status?.space || "Unavailable"}
            </p>
            <div className="mt-2">
              {status?.ok ? (
                <Badge variant="success">Connected</Badge>
              ) : (
                <Badge variant="danger">Disconnected</Badge>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
              Stored Memories
            </p>
            <p className="mt-2 font-mono text-lg font-semibold text-[#0F172A]">
              {statusQuery.isLoading ? "..." : status?.memoryTotal ?? 0}
            </p>
            <p className="mt-2 text-xs text-[#475569]">
              Scoped strictly to project space
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
              Synced Sessions
            </p>
            <p className="mt-2 font-mono text-lg font-semibold text-[#0F172A]">
              {statusQuery.isLoading ? "..." : status?.recentSessions?.length ?? 0}
            </p>
            <p className="mt-2 text-xs text-[#475569]">
              Across Antigravity &amp; Claude Code
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
              Antigravity Hooks
            </p>
            <p className="mt-2 font-mono text-lg font-semibold text-[#0F172A]">
              {status?.hooks?.enabled ? "Enabled" : "Disabled"}
            </p>
            <div className="mt-2">
              {status?.hooks?.enabled && !status?.bridgeDisabled ? (
                <Badge variant="success">SessionStart · PostToolUse · Stop</Badge>
              ) : (
                <Badge variant="warning">Check .agents/hooks.json</Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: 2-column split (Agent status + Verified benchmark) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Connected Coding Agents</CardTitle>
            <Link
              href="/setup"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5132] hover:underline"
            >
              Setup Guide
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-[#E2E8F0] p-0">
            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <p className="text-sm font-medium text-[#0F172A]">Antigravity + AgentRelay Bridge</p>
                <p className="text-xs text-[#475569]">
                  MCP (13 tools) + .agents/hooks.json lifecycle sync &amp; secret scrubber
                </p>
              </div>
              <Badge variant={status?.hooks?.enabled ? "success" : "warning"}>
                {status?.hooks?.enabled ? "Active" : "Hooks Off"}
              </Badge>
            </div>
            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <p className="text-sm font-medium text-[#0F172A]">Claude Code</p>
                <p className="text-xs text-[#475569]">
                  Native geniffy@geniffy plugin + CLAUDE.md shared protocol
                </p>
              </div>
              <Badge variant="success">Connected</Badge>
            </div>
            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <p className="text-sm font-medium text-[#0F172A]">Codex CLI</p>
                <p className="text-xs text-[#475569]">
                  Pre-configured fallback via AGENTS.md + geniffy-codex
                </p>
              </div>
              <Badge variant="outline">Fallback</Badge>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Verified Benchmark Snapshot</CardTitle>
            <Link
              href="/benchmark"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5132] hover:underline"
            >
              Full Report
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {offRun && onRun ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] p-3">
                    <p className="text-[11px] font-medium uppercase text-[#64748B]">Wall Time</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#0F172A]">
                      {offRun.durationSec}s → <span className="text-[#0F5132]">{onRun.durationSec}s</span>
                    </p>
                  </div>
                  <div className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] p-3">
                    <p className="text-[11px] font-medium uppercase text-[#64748B]">Failed Cmds</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#0F172A]">
                      {offRun.metrics?.failedCommands ?? "n/a"} →{" "}
                      <span className="text-[#0F5132]">{onRun.metrics?.failedCommands ?? "n/a"}</span>
                    </p>
                  </div>
                  <div className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] p-3">
                    <p className="text-[11px] font-medium uppercase text-[#64748B]">Bash Cmds</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#0F172A]">
                      {offRun.metrics?.bashCalls ?? "n/a"} →{" "}
                      <span className="text-[#0F5132]">{onRun.metrics?.bashCalls ?? "n/a"}</span>
                    </p>
                  </div>
                  <div className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] p-3">
                    <p className="text-[11px] font-medium uppercase text-[#64748B]">Verified Tests</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#0F5132]">
                      {onRun.verification?.passed}/{onRun.verification?.total} PASS
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[#64748B]">
                  Loaded directly from <code className="font-mono">benchmark/results/*.json</code> (no hardcoded metrics).
                </p>
              </>
            ) : (
              <p className="text-sm text-[#475569]">
                No benchmark JSON results found yet. Run <code className="font-mono">benchmark/run-bench.mjs</code>.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Latest Briefing & Recent Sessions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Latest Project Briefing ({handoffQuery.data?.project || "agentrelay"})</CardTitle>
            <Link
              href="/sessions"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5132] hover:underline"
            >
              Write Handoff
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {handoffQuery.isLoading ? (
              <p className="text-sm text-[#64748B]">Loading live briefing from Geniffy...</p>
            ) : handoffQuery.data?.briefing ? (
              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md border border-[#E2E8F0] bg-[#FAFAFA] p-3.5 font-mono text-xs leading-relaxed text-[#0F172A]">
                {handoffQuery.data.briefing}
              </pre>
            ) : (
              <p className="text-sm text-[#475569]">No briefing content yet for this project.</p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Recent Synced Sessions</CardTitle>
            <Link
              href="/sessions"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5132] hover:underline"
            >
              View All
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-[#E2E8F0] p-0">
            {(status?.recentSessions ?? []).slice(0, 5).map((s) => (
              <div key={s.id} className="px-5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-[#0F172A]">
                    {s.about || s.project || s.id.slice(0, 12)}
                  </span>
                  {s.result === "passed" ? (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" />
                      passed
                    </Badge>
                  ) : (
                    <Badge variant="neutral">{s.result || "synced"}</Badge>
                  )}
                </div>
                <p className="mt-1 font-mono text-[11px] text-[#64748B]">
                  {s.tool_name || "Agent"} · {s.project || "default"} · {s.id.slice(0, 8)}
                </p>
              </div>
            ))}
            {(!status?.recentSessions || status.recentSessions.length === 0) && (
              <div className="flex items-center gap-2 px-5 py-6 text-sm text-[#64748B]">
                <ShieldAlert className="h-4 w-4" />
                No sessions synced yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
