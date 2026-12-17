"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Eye, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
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

interface MemoryItem {
  id: number;
  text: string;
  kind: string;
  about?: string | null;
  status: string;
  learned_at?: string | null;
  source?: { id: string | null; kind: string; title: string } | null;
}

interface MemoriesResponse {
  ok: boolean;
  error?: string;
  mode?: "list" | "search";
  memories?: MemoryItem[];
  total?: number;
}

interface MemoryDetailResponse {
  ok: boolean;
  error?: string;
  memory?: MemoryItem & { quote?: string | null };
  history?: MemoryItem[];
}

const KINDS = ["all", "plan", "detail", "pref", "people"] as const;

export default function MemoriesPage() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number]>("all");

  // Add memory form
  const [newTitle, setNewTitle] = useState("");
  const [newText, setNewText] = useState("");
  const [addNotice, setAddNotice] = useState<string | null>(null);

  // Inspect / Correct / Forget state
  const [inspectId, setInspectId] = useState<number | null>(null);
  const [correctTarget, setCorrectTarget] = useState<MemoryItem | null>(null);
  const [correctText, setCorrectText] = useState("");
  const [forgetTarget, setForgetTarget] = useState<MemoryItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const memoriesQuery = useQuery<MemoriesResponse>({
    queryKey: ["memories", activeQuery, kind],
    queryFn: async () => {
      const params = new URLSearchParams({ kind, limit: "50" });
      if (activeQuery) params.set("q", activeQuery);
      const res = await fetch(`/api/memories?${params.toString()}`);
      return res.json();
    },
  });

  const detailQuery = useQuery<MemoryDetailResponse>({
    queryKey: ["memory-detail", inspectId],
    enabled: inspectId !== null,
    queryFn: async () => (await fetch(`/api/memories/${inspectId}`)).json(),
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      setAddNotice(null);
      const res = await fetch("/api/memories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle, text: newText, wait: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to add memory.");
      return data;
    },
    onSuccess: (data) => {
      setNewTitle("");
      setNewText("");
      const st = data.source?.status ?? "reading";
      setAddNotice(
        `Saved source ${data.source?.id ?? ""} (status: ${st}${data.source?.facts != null ? `, ${data.source.facts} fact(s) learned` : ""}).`
      );
      queryClient.invalidateQueries({ queryKey: ["memories"] });
      queryClient.invalidateQueries({ queryKey: ["status"] });
    },
    onError: (err) => setActionError(err instanceof Error ? err.message : String(err)),
  });

  const correctMutation = useMutation({
    mutationFn: async () => {
      if (!correctTarget) return;
      setActionError(null);
      const res = await fetch(`/api/memories/${correctTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: correctText }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to correct memory.");
      return data;
    },
    onSuccess: () => {
      setCorrectTarget(null);
      setCorrectText("");
      queryClient.invalidateQueries({ queryKey: ["memories"] });
      queryClient.invalidateQueries({ queryKey: ["memory-detail"] });
    },
    onError: (err) => setActionError(err instanceof Error ? err.message : String(err)),
  });

  const forgetMutation = useMutation({
    mutationFn: async (id: number) => {
      setActionError(null);
      const res = await fetch(`/api/memories/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to forget memory.");
      return data;
    },
    onSuccess: () => {
      setForgetTarget(null);
      if (inspectId === forgetTarget?.id) setInspectId(null);
      queryClient.invalidateQueries({ queryKey: ["memories"] });
      queryClient.invalidateQueries({ queryKey: ["status"] });
    },
    onError: (err) => setActionError(err instanceof Error ? err.message : String(err)),
  });

  const memories = memoriesQuery.data?.memories ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#0F172A]">Memory Explorer</h1>
          <p className="mt-1 text-sm text-[#475569]">
            Inspect, search, add, correct, and forget real memories stored in Geniffy. All edits sync immediately.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void memoriesQuery.refetch()}
          disabled={memoriesQuery.isFetching}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${memoriesQuery.isFetching ? "animate-spin" : ""}`}
            strokeWidth={1.75}
          />
          {memoriesQuery.isFetching ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      {memoriesQuery.data && !memoriesQuery.data.ok && (
        <ErrorBanner message={memoriesQuery.data.error || "Failed to load memories."} />
      )}
      {actionError && <ErrorBanner message={actionError} />}

      {/* Add New Memory Card */}
      <Card>
        <CardHeader>
          <CardTitle>Add New Memory (Live Learning)</CardTitle>
          <Badge variant="outline">Secrets scrubbed client/server-side</Badge>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              addMutation.mutate();
            }}
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Input
                placeholder="Title (optional, e.g. Architecture Decision)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
              <div className="md:col-span-2 flex gap-2">
                <Input
                  required
                  placeholder="Write a verified project fact, decision, or fix for all coding agents..."
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                />
                <Button type="submit" disabled={addMutation.isPending || !newText.trim()}>
                  <Plus className="h-4 w-4" />
                  {addMutation.isPending ? "Learning..." : "Save"}
                </Button>
              </div>
            </div>
            {addNotice && (
              <p className="rounded border border-[#BBF7D0] bg-[#ECFDF3] px-3 py-2 font-mono text-xs text-[#0F5132]">
                {addNotice}
              </p>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form
          className="flex w-full max-w-md items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setActiveQuery(searchInput.trim());
          }}
        >
          <Input
            placeholder="Semantic search memories..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <Button type="submit" variant="secondary" size="sm">
            <Search className="h-3.5 w-3.5" />
            Search
          </Button>
          {activeQuery && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput("");
                setActiveQuery("");
              }}
            >
              Clear
            </Button>
          )}
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize cursor-pointer ${
                kind === k
                  ? "border-[#0F5132] bg-[#ECFDF3] text-[#0F5132]"
                  : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      {/* Memories Table / List */}
      <Card>
        <CardHeader>
          <CardTitle>
            {activeQuery ? `Search results for "${activeQuery}"` : "Stored Memories"} ({memories.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-[#E2E8F0] p-0">
          {memoriesQuery.isLoading ? (
            <p className="p-5 text-sm text-[#64748B]">Loading memories from Geniffy...</p>
          ) : memories.length === 0 ? (
            <p className="p-5 text-sm text-[#64748B]">No memories matched this filter.</p>
          ) : (
            memories.map((m) => (
              <div
                key={m.id}
                className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-start"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm text-[#0F172A]">{m.text}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-mono">#{m.id}</span>
                    <Badge variant="neutral">{m.kind}</Badge>
                    {m.status === "clash" && <Badge variant="warning">clash</Badge>}
                    {m.about && <span className="font-mono text-[11px]">{m.about}</span>}
                    {m.source?.title && (
                      <span className="truncate">Source: {m.source.title}</span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setInspectId(m.id)}
                    title="Inspect source & history"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setCorrectTarget(m);
                      setCorrectText(m.text);
                    }}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Correct
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[#991B1B] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                    onClick={() => setForgetTarget(m)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Forget
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Inspect Modal */}
      {inspectId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <Card className="w-full max-w-xl">
            <CardHeader>
              <CardTitle>Memory #{inspectId} — Source &amp; History</CardTitle>
              <button
                type="button"
                onClick={() => setInspectId(null)}
                aria-label="Close"
                className="rounded p-1 text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {detailQuery.isLoading ? (
                <p className="text-[#64748B]">Loading detail...</p>
              ) : detailQuery.data?.memory ? (
                <>
                  <p className="font-medium text-[#0F172A]">{detailQuery.data.memory.text}</p>
                  {detailQuery.data.memory.quote && (
                    <div className="rounded border border-[#E2E8F0] bg-[#FAFAFA] p-3">
                      <p className="text-[11px] font-medium uppercase text-[#64748B]">Source Quote</p>
                      <p className="mt-1 font-mono text-xs text-[#334155]">
                        {detailQuery.data.memory.quote}
                      </p>
                    </div>
                  )}
                  <p className="font-mono text-xs text-[#64748B]">
                    Source: {detailQuery.data.memory.source?.title || "n/a"} ({detailQuery.data.memory.source?.id || "n/a"})
                  </p>
                  {(detailQuery.data.history?.length ?? 0) > 0 && (
                    <div>
                      <p className="text-xs font-medium text-[#475569]">Previous History:</p>
                      <ul className="mt-1 list-disc pl-5 text-xs text-[#64748B]">
                        {detailQuery.data.history?.map((h) => (
                          <li key={h.id}>#{h.id}: {h.text}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <ErrorBanner message={detailQuery.data?.error || "Could not load memory detail."} />
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Correct Modal */}
      {correctTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle>Correct Memory #{correctTarget.id}</CardTitle>
              <button
                type="button"
                onClick={() => setCorrectTarget(null)}
                aria-label="Close"
                className="rounded p-1 text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-[#475569]">
                Geniffy marks the old memory superseded (preserving history) and learns the corrected statement.
              </p>
              <Textarea
                rows={4}
                value={correctText}
                onChange={(e) => setCorrectText(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setCorrectTarget(null)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  disabled={correctMutation.isPending || !correctText.trim()}
                  onClick={() => correctMutation.mutate()}
                >
                  {correctMutation.isPending ? "Saving..." : "Apply Correction"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Forget Confirmation Modal */}
      {forgetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Confirm Forget Memory #{forgetTarget.id}</CardTitle>
              <button
                type="button"
                onClick={() => setForgetTarget(null)}
                aria-label="Close"
                className="rounded p-1 text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-[#475569]">
                This permanently deletes this memory from Geniffy (`team_agentrelay`). Agents will no longer retrieve it.
              </p>
              <p className="rounded border border-[#E2E8F0] bg-[#FAFAFA] p-3 text-xs text-[#0F172A]">
                {forgetTarget.text}
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setForgetTarget(null)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={forgetMutation.isPending}
                  onClick={() => forgetMutation.mutate(forgetTarget.id)}
                >
                  {forgetMutation.isPending ? "Forgetting..." : "Permanently Forget"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
