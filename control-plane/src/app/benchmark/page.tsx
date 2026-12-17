"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RefreshCw } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

interface BenchRun {
  file: string;
  label: string;
  agent: string;
  arm: string;
  timestamp: string;
  durationSec: number;
  verification?: {
    verifiedPass: boolean;
    passed: number;
    failed: number;
    total: number;
  };
  metrics?: {
    numTurns?: number | null;
    totalToolCalls?: number | null;
    geniffyToolCalls?: number | null;
    fileReadCalls?: number | null;
    bashCalls?: number | null;
    failedCommands?: number | null;
    deadEndsCount?: number | null;
    inputTokens?: number | null;
    outputTokens?: number | null;
    totalCostUsd?: number | null;
  };
  toolNames?: string[];
  finalResultText?: string;
}

export default function BenchmarkPage() {
  const [selectedFile, setSelectedFile] = useState<string | null>(null);

  const benchQuery = useQuery<{
    ok: boolean;
    runs: BenchRun[];
    summaryMarkdown: string;
  }>({
    queryKey: ["benchmark-full"],
    queryFn: async () => (await fetch("/api/benchmark")).json(),
  });

  const runs = benchQuery.data?.runs ?? [];
  const selectedRun = runs.find((r) => r.file === selectedFile) ?? runs[0] ?? null;

  const chartData = runs.map((r) => ({
    name: r.label,
    arm: r.arm,
    durationSec: r.durationSec,
    bashCalls: r.metrics?.bashCalls ?? 0,
    failedCommands: r.metrics?.failedCommands ?? 0,
    inputTokensK: r.metrics?.inputTokens ? Number((r.metrics.inputTokens / 1000).toFixed(1)) : 0,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#0F172A]">Benchmark Evidence</h1>
          <p className="mt-1 text-sm text-[#475569]">
            Real Memory-OFF vs Memory-ON metrics loaded directly from <code className="font-mono">benchmark/results/*.json</code>.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={benchQuery.isFetching}
          onClick={() => void benchQuery.refetch()}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${benchQuery.isFetching ? "animate-spin" : ""}`}
          />
          {benchQuery.isFetching ? "Reloading..." : "Reload Disk Logs"}
        </Button>
      </div>

      {/* Charts */}
      {runs.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Wall-Clock Execution Time (seconds)</CardTitle>
              <Badge variant="outline">Lower is better</Badge>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#475569" }} />
                  <Tooltip />
                  <Bar dataKey="durationSec" name="Duration (s)" fill="#0F5132" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Bash Commands &amp; Failed Commands</CardTitle>
              <Badge variant="outline">Lower is better</Badge>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
                  <Tooltip />
                  <Bar dataKey="bashCalls" name="Bash Commands" fill="#0F172A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="failedCommands" name="Failed Commands" fill="#B91C1C" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Detailed Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recorded Runs ({runs.length})</CardTitle>
          <Badge variant="outline">Source: benchmark/results/</Badge>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#FAFAFA] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Run</th>
                <th className="px-4 py-2.5 font-medium">Arm</th>
                <th className="px-4 py-2.5 font-medium">Wall Time</th>
                <th className="px-4 py-2.5 font-medium">Tool Calls</th>
                <th className="px-4 py-2.5 font-medium">Bash Cmds</th>
                <th className="px-4 py-2.5 font-medium">Failed</th>
                <th className="px-4 py-2.5 font-medium">Input Tokens</th>
                <th className="px-4 py-2.5 font-medium">Cost</th>
                <th className="px-4 py-2.5 font-medium">Tests</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {runs.map((r) => (
                <tr
                  key={r.file}
                  onClick={() => setSelectedFile(r.file)}
                  className="cursor-pointer hover:bg-[#F8FAFC]"
                >
                  <td className="px-4 py-3 font-mono font-medium text-[#0F172A]">{r.label}</td>
                  <td className="px-4 py-3">
                    <Badge variant={r.arm === "memory-on" ? "success" : "neutral"}>{r.arm}</Badge>
                  </td>
                  <td className="px-4 py-3 font-mono">{r.durationSec}s</td>
                  <td className="px-4 py-3 font-mono">{r.metrics?.totalToolCalls ?? "n/a"}</td>
                  <td className="px-4 py-3 font-mono">{r.metrics?.bashCalls ?? "n/a"}</td>
                  <td className="px-4 py-3 font-mono">{r.metrics?.failedCommands ?? "n/a"}</td>
                  <td className="px-4 py-3 font-mono">
                    {r.metrics?.inputTokens != null ? r.metrics.inputTokens.toLocaleString() : "n/a"}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {r.metrics?.totalCostUsd != null ? `$${r.metrics.totalCostUsd.toFixed(4)}` : "n/a"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={r.verification?.verifiedPass ? "success" : "danger"}>
                      {r.verification?.passed ?? 0}/{r.verification?.total ?? 0}{" "}
                      {r.verification?.verifiedPass ? "PASS" : "FAIL"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Raw JSON Evidence Inspector */}
      {selectedRun && (
        <Card>
          <CardHeader>
            <CardTitle>Raw Evidence: {selectedRun.file}</CardTitle>
            <span className="font-mono text-xs text-[#64748B]">{selectedRun.timestamp}</span>
          </CardHeader>
          <CardContent>
            <pre className="max-h-80 overflow-auto rounded-md border border-[#E2E8F0] bg-[#FAFAFA] p-4 font-mono text-xs text-[#0F172A]">
              {JSON.stringify(selectedRun, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
