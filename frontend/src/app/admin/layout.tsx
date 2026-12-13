"use client";

import { Skeleton, StateBlock } from "@/components/domain";
import { AiCopilot } from "@/components/shell/ai-copilot";
import { PortalTopbarActions } from "@/components/shell/portal-topbar-actions";
import { QuickJumpSearch } from "@/components/shell/quick-jump";
import { Logo } from "@/components/shell/sidebar";
import { Button } from "@/components/ui/primitives";
import { ScrollProgressBar } from "@/components/ui/reveal";
import { useToast } from "@/components/ui/toast";
import { ApiRequestError } from "@/lib/api/client";
import { qk, useMe } from "@/lib/api/hooks";
import { auth, clearAccessToken, isLiveApiMode, useAuthSession } from "@/lib/auth/auth";
import { cn } from "@/lib/format";
import { useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  FileCheck2,
  LayoutGrid,
  Link2,
  LogOut,
  Menu,
  MessageCircle,
  ScrollText,
  Settings,
  Shield,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

const ADMIN_NAV = [
  { tab: "overview", label: "Command", icon: LayoutGrid },
  { tab: "accounts", label: "Accounts & roles", icon: Users },
  { tab: "organizations", label: "Organizations", icon: Building2 },
  { tab: "assignments", label: "Assignments", icon: Link2 },
  { tab: "governance", label: "Governance", icon: FileCheck2 },
  { tab: "audit", label: "Audit log", icon: ScrollText },
  { tab: "assistant", label: "Albo assistant", icon: MessageCircle },
  { tab: "settings", label: "Settings", icon: Settings },
] as const;

const ADMIN_QUICK_LINKS = [
  { href: "/admin", label: "Command", keywords: "home overview dashboard command center kpis" },
  { href: "/admin?tab=accounts", label: "Accounts & roles", keywords: "users suspend reactivate roles" },
  { href: "/admin?tab=organizations", label: "Organizations & clinics", keywords: "hospitals health centers register credentials" },
  { href: "/admin?tab=assignments", label: "Provider assignments", keywords: "care links doctors clinics" },
  { href: "/admin?tab=governance", label: "Governance & kill switches", keywords: "feature flags risk rules consent policy" },
  { href: "/admin?tab=audit", label: "Audit log", keywords: "compliance history rwanda law metadata" },
  { href: "/admin?tab=assistant", label: "Albo governance assistant", keywords: "ai chat compliance oversight" },
  { href: "/admin?tab=settings", label: "Settings & preferences", keywords: "profile password language notifications privacy" },
];

export default function AdminPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-5 px-4 py-10 sm:px-6">
          <Skeleton className="h-14" />
          <Skeleton className="h-72" />
        </div>
      }
    >
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

/**
 * Dedicated Platform Admin Dashboard Shell (FR-035).
 * Left sidebar + compact top bar matching Albo's dashboard aesthetic,
 * with zero citizen health navigation and automatic redirect for non-admins.
 */
function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const { notify } = useToast();
  const liveMode = isLiveApiMode();
  const session = useAuthSession();
  const { data: me, error: meError, isLoading } = useMe();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeTab = params.get("tab") ?? "overview";
  const isAdmin = !!me?.roles.includes("platform_admin");

  useEffect(() => {
    if (liveMode && !session.authenticated) {
      router.replace("/sign-in");
      return;
    }
    if (liveMode && meError instanceof ApiRequestError && meError.status === 401) {
      clearAccessToken();
      qc.clear();
      router.replace("/sign-in");
      return;
    }
    if (!isLoading && me && !isAdmin) {
      router.replace("/dashboard");
    }
  }, [liveMode, session.authenticated, meError, isLoading, me, isAdmin, qc, router]);

  async function onSignOut() {
    await auth.signOut();
    qc.clear();
    notify({ tone: "info", title: "Signed out", description: "You have left the Admin Portal." });
    router.replace("/sign-in");
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-10 sm:px-6">
        <Skeleton className="h-14" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-4">
        <StateBlock
          kind="unavailable"
          title="Admin access required"
          description="Citizens cannot access the Platform Admin Portal. Redirecting to your dashboard…"
          action={
            <Button variant="secondary" size="sm" onClick={() => router.replace("/dashboard")}>
              Go to dashboard
            </Button>
          }
          className="w-full border-t border-line py-12"
        />
      </div>
    );
  }

  const renderSidebar = (onSelect?: () => void) => (
    <nav aria-label="Admin navigation" className="flex h-full flex-col px-4 py-6">
      <div className="mb-6 flex items-center justify-between px-3">
        <Logo href="/admin" />
        <span className="rounded-full bg-accent-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-600">
          Admin
        </span>
      </div>

      <ul className="space-y-1">
        {ADMIN_NAV.map(({ tab, label, icon: Icon }) => {
          const active = activeTab === tab;
          return (
            <li key={tab}>
              <Link
                href={tab === "overview" ? "/admin" : `/admin?tab=${tab}`}
                onClick={onSelect}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-200",
                  active
                    ? "nav-dock-active font-semibold text-sky-700"
                    : "text-muted hover:text-ink",
                )}
              >
                <Icon className={cn("size-[18px]", active ? "text-accent-600" : "text-muted")} aria-hidden />
                <span className="flex-1 truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto space-y-3 pt-6">
        <div className="rounded-2xl bg-accent-50/75 px-3.5 py-3 text-[11px] text-ink-soft">
          <p className="flex items-center gap-1.5 font-semibold text-ink">
            <Shield className="size-3.5 text-accent-600" aria-hidden /> Privacy isolated
          </p>
          <p className="mt-0.5 text-muted">Zero access to personal health records.</p>
        </div>

        <button
          type="button"
          onClick={() => {
            void qc.invalidateQueries({ queryKey: qk.me });
            void onSignOut();
          }}
          className="flex w-full items-center gap-3 rounded-full px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-muted hover:text-ink"
        >
          <LogOut className="size-[18px]" aria-hidden />
          Log out
        </button>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-dvh bg-white">
      <ScrollProgressBar />
      {/* Desktop fixed left sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-line bg-[#eef6ff] lg:block">
        <div className="sticky top-0 h-dvh">{renderSidebar()}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-ink/30 backdrop-blur-xs" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 h-full w-64 border-r border-line bg-[#eef6ff]">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 right-3 grid size-8 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-ink"
            >
              <X className="size-4" aria-hidden />
            </button>
            {renderSidebar(() => setDrawerOpen(false))}
          </aside>
        </div>
      )}

      {/* Main dashboard column */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setDrawerOpen(true)}
              className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-white text-ink-soft lg:hidden"
            >
              <Menu className="size-4" aria-hidden />
            </button>
            <QuickJumpSearch
              id="admin-search"
              items={ADMIN_QUICK_LINKS}
              placeholder="Jump to organizations, accounts, governance, audit…"
            />
          </div>

          <PortalTopbarActions
            settingsHref="/admin?tab=settings"
            roleLabel="Platform Creator & Admin"
            onSignOut={() => {
              void qc.invalidateQueries({ queryKey: qk.me });
              void onSignOut();
            }}
          />
        </header>

        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
      {activeTab !== "assistant" && <AiCopilot forceRole="admin" />}
    </div>
  );
}
