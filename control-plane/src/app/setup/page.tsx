"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-md border border-[#E2E8F0] bg-[#FAFAFA] p-3.5 pr-12 font-mono text-xs text-[#0F172A]">
        {code}
      </pre>
      <button
        type="button"
        onClick={copy}
        aria-label="Copy command"
        className="absolute right-2.5 top-2.5 rounded border border-[#CBD5E1] bg-white p-1.5 text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-[#0F5132]" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

export default function SetupGuidePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#0F172A]">Setup Guide</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Connect Antigravity, Claude Code, and Codex to one isolated Geniffy space and launch the local Control Plane.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>1. Environment Configuration</CardTitle>
            <Badge variant="outline">Server-side only</Badge>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[#475569]">
            <p>
              Copy <code className="font-mono">.env.example</code> to <code className="font-mono">.env</code> and set your space-scoped Geniffy key (restricted to <code className="font-mono">team_agentrelay</code>). Never commit <code className="font-mono">.env</code>.
            </p>
            <CodeBlock
              code={`GENIFFY_API_KEY=gnf_live_replace_with_space_scoped_key\nAGENTRELAY_PROJECT=agentrelay\nAGENTRELAY_DISABLED=0`}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Build, Test &amp; Launch Control Plane</CardTitle>
            <Badge variant="success">localhost:3847</Badge>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[#475569]">
            <p>Run the Bridge unit tests, check live Geniffy auth, and start the Control Plane:</p>
            <CodeBlock code={`npm test\nnpm run status\nnpm run ui`} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>3. Connect Coding Agents</CardTitle>
            <Badge variant="neutral">Antigravity · Claude Code · Codex</Badge>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[#475569]">
            <p className="font-medium text-[#0F172A]">Antigravity (MCP + Lifecycle Hooks)</p>
            <p className="text-xs">
              Configure Geniffy MCP in <code className="font-mono">~/.gemini/config/mcp_config.json</code> and keep <code className="font-mono">.agents/hooks.json</code> enabled for automatic <code className="font-mono">SessionStart</code>, <code className="font-mono">PostToolUse</code>, and <code className="font-mono">Stop</code> sync.
            </p>
            <p className="font-medium text-[#0F172A]">Claude Code</p>
            <CodeBlock
              code={`claude plugin marketplace add Geniffy/geniffy-claude-code\nclaude plugin install geniffy@geniffy`}
            />
            <p className="font-medium text-[#0F172A]">Codex CLI (Fallback)</p>
            <CodeBlock code={`codex mcp login geniffy`} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>4. Human-in-the-Loop Review &amp; Troubleshooting</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[#475569]">
            <p>
              Enable <strong>Approve everything first</strong> in the native Geniffy Review dashboard so newly learned skills wait for human approval before agents adopt them:
            </p>
            <a
              href="https://geniffy.com/app/skills/review"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[#0F5132] hover:underline"
            >
              Open Geniffy Skills Review Dashboard
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <div className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] p-3 text-xs space-y-1.5">
              <p><strong>401 Unauthorized:</strong> Verify <code className="font-mono">GENIFFY_API_KEY</code> is valid and not expired.</p>
              <p><strong>Hooks slow or offline:</strong> Hooks fail open (<code className="font-mono">exit 0</code>); set <code className="font-mono">AGENTRELAY_DISABLED=1</code> to disable temporarily.</p>
              <p><strong>Mutation 403 error:</strong> Control Plane mutations only accept requests from <code className="font-mono">localhost:3847</code> / <code className="font-mono">127.0.0.1:3847</code>.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
