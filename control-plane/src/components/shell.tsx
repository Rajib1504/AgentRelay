"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  BookOpen,
  Database,
  FlaskConical,
  GitBranch,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: Activity },
  { href: "/memories", label: "Memory Explorer", icon: Database },
  { href: "/sessions", label: "Sessions & Handoffs", icon: GitBranch },
  { href: "/recall", label: "Recall Lab", icon: FlaskConical },
  { href: "/benchmark", label: "Benchmark", icon: BarChart3 },
  { href: "/setup", label: "Setup Guide", icon: BookOpen },
];

interface StatusSummary {
  ok: boolean;
  connected?: boolean;
  space?: string | null;
  project?: string;
  error?: string;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: status } = useQuery<StatusSummary>({
    queryKey: ["status-summary"],
    queryFn: async () => {
      const res = await fetch("/api/status");
      return res.json();
    },
  });

  const navContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <p className="font-display text-base font-semibold tracking-tight text-[#0F172A]">
              AgentRelay
            </p>
            <p className="font-mono text-[11px] text-[#64748B]">Control Plane · v0.1</p>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded p-1 text-[#475569] hover:bg-[#F1F5F9] lg:hidden"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <nav className="space-y-1 p-3" aria-label="Main navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
                  active
                    ? "bg-[#ECFDF3] text-[#0F5132]"
                    : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#E2E8F0] p-4">
        <div className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] px-3 py-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
              Geniffy Space
            </span>
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                status?.ok && status?.connected ? "bg-[#0F5132]" : "bg-[#DC2626]"
              )}
              title={status?.ok ? "Connected" : "Disconnected"}
            />
          </div>
          <p className="mt-1 truncate font-mono text-xs font-medium text-[#0F172A]">
            {status?.space ?? (status?.ok === false ? "Disconnected" : "Checking...")}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[#64748B]">Server-side Geniffy API</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-[#E2E8F0] bg-white lg:block">
        {navContent}
      </aside>

      {/* Mobile Topbar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            className="rounded-md border border-[#E2E8F0] p-1.5 text-[#0F172A]"
          >
            <Menu className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <span className="font-display text-sm font-semibold">AgentRelay Control Plane</span>
        </div>
        <span className="font-mono text-xs text-[#0F5132]">
          {status?.space ?? "local"}
        </span>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-64 bg-white shadow-lg">{navContent}</div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1 bg-[#0F172A]/25"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <main className="lg:pl-60">
        <div className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
