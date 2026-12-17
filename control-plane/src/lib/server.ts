import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { GeniffyError } from "geniffy";
import {
  AgentRelayClient,
  deriveProjectName,
  formatGeniffyError,
} from "@agentrelay/geniffy-client";

export const REPO_ROOT = path.resolve(process.cwd(), "..");

let envLoaded = false;

/**
 * Loads root d:\hackathon\.env if GENIFFY_API_KEY is not already in process.env.
 * Never logs or exposes any key value.
 */
function ensureRootEnvLoaded(): void {
  if (envLoaded || process.env.GENIFFY_API_KEY) {
    envLoaded = true;
    return;
  }
  envLoaded = true;
  const envPath = path.join(REPO_ROOT, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

export function getRelayClient(timeoutMs = 12000): AgentRelayClient {
  ensureRootEnvLoaded();
  return new AgentRelayClient({ timeoutMs });
}

export function getDefaultProject(): string {
  ensureRootEnvLoaded();
  return process.env.AGENTRELAY_PROJECT || "agentrelay";
}

const ALLOWED_HOSTS = new Set(["localhost:3847", "127.0.0.1:3847"]);
const ALLOWED_ORIGINS = new Set(["http://localhost:3847", "http://127.0.0.1:3847"]);

/**
 * Localhost-only CSRF & host guard for mutation Route Handlers (POST/PATCH/DELETE).
 */
export function assertLocalMutation(req: Request): NextResponse | null {
  const host = (req.headers.get("host") || "").toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden: mutations are restricted to localhost:3847." },
      { status: 403 }
    );
  }
  const origin = req.headers.get("origin");
  if (origin && !ALLOWED_ORIGINS.has(origin.toLowerCase())) {
    return NextResponse.json(
      { ok: false, error: "Forbidden: cross-origin mutation blocked." },
      { status: 403 }
    );
  }
  return null;
}

export function jsonError(err: unknown, fallbackStatus = 500): NextResponse {
  if (err instanceof GeniffyError) {
    const status = err.status && err.status >= 400 ? err.status : 502;
    return NextResponse.json(
      {
        ok: false,
        error: formatGeniffyError(err),
        code: err.code ?? "GENIFFY_ERROR",
        status,
        requestId: err.requestId ?? null,
      },
      { status }
    );
  }
  const msg = err instanceof Error ? err.message : String(err);
  const status = msg.includes("GENIFFY_API_KEY") ? 401 : fallbackStatus;
  return NextResponse.json(
    {
      ok: false,
      error: msg,
      code: status === 401 ? "MISSING_API_KEY" : "INTERNAL_ERROR",
      status,
      requestId: null,
    },
    { status }
  );
}
