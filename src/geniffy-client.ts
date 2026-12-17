import { Geniffy, GeniffyError } from "geniffy";
import type { Kind, Memory, MemoryDetail, MemoryPage, Source } from "geniffy";
import type { GeniffySessionMessage } from "./transcript.js";
import { scrubSecrets } from "./scrub.js";

export interface BriefingResponse {
  project?: string | null;
  briefing?: string;
  attempts?: Array<{ id?: number; line?: string }>;
  lessons?: Array<{ title?: string; statement?: string }>;
}

export interface MatchedSkill {
  id: number;
  title?: string;
  statement?: string;
  card?: string;
}

export interface MatchedAttempt {
  id?: number;
  line?: string;
  commands?: string[];
}

export interface SkillMatchResponse {
  skills?: MatchedSkill[];
  attempts?: MatchedAttempt[];
}

export interface SessionSaveResponse {
  id?: string;
  status?: string;
  title?: string;
}

export interface SessionListResponse {
  sessions?: Array<{
    id: string;
    project?: string | null;
    tool_name?: string | null;
    about?: string | null;
    result?: string | null;
    started_at?: string | null;
  }>;
}

export interface AgentRelayClientOptions {
  apiKey?: string;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Thin, fail-safe wrapper over the official `geniffy` TypeScript SDK.
 * Uses a space-scoped GENIFFY_API_KEY (bound to team_agentrelay).
 */
export class AgentRelayClient {
  readonly sdk: Geniffy;

  constructor(opts: AgentRelayClientOptions = {}) {
    const apiKey = opts.apiKey ?? process.env.GENIFFY_API_KEY;
    if (!apiKey) {
      throw new Error("GENIFFY_API_KEY is not set.");
    }
    this.sdk = new Geniffy({
      apiKey,
      timeout: opts.timeoutMs ?? 4500,
      maxRetries: opts.maxRetries ?? 1,
      fetch: opts.fetchImpl,
    });
  }

  async me() {
    return this.sdk.me();
  }

  async briefing(params: {
    project?: string;
    cue?: string;
    session?: string;
    budgetChars?: number;
  }): Promise<BriefingResponse> {
    const body: Record<string, unknown> = { tool: "antigravity" };
    if (params.project) body.project = params.project;
    if (params.cue) body.cue = params.cue;
    if (params.session) body.session = params.session;
    if (params.budgetChars) body.budget_chars = params.budgetChars;
    return this.sdk.request<BriefingResponse>("POST", "/v1/briefing", { json: body });
  }

  async matchSkills(params: {
    project?: string;
    errorText: string;
    command: string;
  }): Promise<SkillMatchResponse> {
    const text = `${params.errorText.trim()}\n$ ${params.command.trim()}`;
    const body: Record<string, unknown> = { text };
    if (params.project) body.project = params.project;
    return this.sdk.request<SkillMatchResponse>("POST", "/v1/skills/match", { json: body });
  }

  async saveSession(params: {
    sessionId: string;
    project: string;
    title?: string;
    messages: GeniffySessionMessage[];
  }): Promise<SessionSaveResponse> {
    return this.sdk.request<SessionSaveResponse>("POST", "/v1/memories", {
      json: {
        session: params.sessionId,
        title: params.title ?? `Antigravity: ${params.project}`,
        labels: {
          project: params.project,
          tool: "antigravity",
        },
        messages: params.messages,
      },
    });
  }

  async saveHandoff(params: {
    project: string;
    done: string;
    next: string;
    broken: string;
  }) {
    const text = [
      `AgentRelay Session Handoff (${params.project})`,
      `Done: ${params.done}`,
      `Next: ${params.next}`,
      `Broken: ${params.broken}`,
    ].join("\n");
    return this.sdk.memories.add({
      title: `Session Handoff: ${params.project}`,
      text,
    });
  }

  async listSessions(params: { project?: string; limit?: number } = {}): Promise<SessionListResponse> {
    return this.sdk.request<SessionListResponse>("GET", "/v1/sessions", {
      query: {
        project: params.project,
        limit: params.limit ?? 10,
      },
    });
  }

  async listMemories(opts: { kind?: Kind; limit?: number; cursor?: number } = {}): Promise<MemoryPage> {
    return this.sdk.memories.list(opts);
  }

  async searchMemories(q: string, opts: { limit?: number; kind?: Kind } = {}): Promise<Memory[]> {
    return this.sdk.search(scrubSecrets(q), opts);
  }

  async getMemory(id: number): Promise<MemoryDetail> {
    return this.sdk.memories.get(id);
  }

  async addMemory(input: { text: string; title?: string }): Promise<Source> {
    return this.sdk.memories.add({
      text: scrubSecrets(input.text),
      title: input.title ? scrubSecrets(input.title) : undefined,
    });
  }

  async correctMemory(id: number, text: string) {
    return this.sdk.memories.correct(id, scrubSecrets(text));
  }

  async deleteMemory(id: number): Promise<void> {
    return this.sdk.memories.delete(id);
  }

  async getSource(id: string): Promise<Source> {
    return this.sdk.sources.get(id);
  }

  async waitSource(id: string, opts?: { timeoutMs?: number; intervalMs?: number }): Promise<Source> {
    return this.sdk.sources.wait(id, opts);
  }

  async listSkills(params: { project?: string; limit?: number } = {}): Promise<{
    skills?: Array<Record<string, unknown>>;
    attempts?: Array<Record<string, unknown>>;
    rules?: Array<Record<string, unknown>>;
  }> {
    return this.sdk.request("GET", "/v1/skills", {
      query: {
        project: params.project,
        limit: params.limit ?? 50,
      },
    });
  }
}

export function formatGeniffyError(err: unknown): string {
  if (err instanceof GeniffyError) {
    const req = err.requestId ? ` (X-Request-ID: ${err.requestId})` : "";
    const code = err.code ? ` [${err.code}]` : "";
    return `GeniffyError${code} status=${err.status ?? "network"}: ${err.message}${req}`;
  }
  return err instanceof Error ? err.message : String(err);
}

export function isBridgeDisabled(): boolean {
  return process.env.AGENTRELAY_DISABLED === "1" || process.env.AGENTRELAY_DISABLED === "true";
}

export function deriveProjectName(cwd?: string, workspacePaths?: string[]): string {
  if (process.env.AGENTRELAY_PROJECT) return process.env.AGENTRELAY_PROJECT;
  const target = cwd || workspacePaths?.[0] || process.cwd();
  const base = target.replace(/[\\/]+$/, "").split(/[\\/]/).pop();
  return base || "agentrelay";
}
