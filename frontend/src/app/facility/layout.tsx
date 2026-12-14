"use client";

import { Skeleton, StateBlock } from "@/components/domain";
import { AiCopilot } from "@/components/shell/ai-copilot";
import { PortalTopbarActions } from "@/components/shell/portal-topbar-actions";
import { QuickJumpSearch } from "@/components/shell/quick-jump";
import { Logo } from "@/components/shell/sidebar";
import { Button } from "@/components/ui/primitives";
import { ScrollProgressBar } from "@/components/ui/reveal";
import { ApiRequestError } from "@/lib/api/client";
import { useFacilityCheckInCode, useMe } from "@/lib/api/hooks";
import { auth, clearAccessToken, isLiveApiMode, useAuthSession } from "@/lib/auth/auth";
import { cn } from "@/lib/format";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Building2,
  ClipboardPlus,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageCircle,
  Settings,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

const FACILITY_NAV = [
  { tab: "overview", label: "Clinic Hub", icon: LayoutDashboard },
  { tab: "staff", label: "Doctors & staff", icon: Users },
  { tab: "activity", label: "Staff activity", icon: Activity },
  { tab: "upload", label: "Spreadsheet / CSV upload", icon: FileSpreadsheet },
  { tab: "report", label: "Area signal intake", icon: ClipboardPlus },
  { tab: "advisories", label: "Regional advisories", icon: MapIcon },
  { tab: "assistant", label: "Albo assistant", icon: MessageCircle },
  { tab: "settings", label: "Settings", icon: Settings },
] as const;

const FACILITY_QUICK_LINKS = [
  { href: "/facility", label: "Clinic Hub", keywords: "home overview dashboard summary metrics" },
  { href: "/facility?tab=staff", label: "Doctors & staff", keywords: "providers nurses register credentials" },
  { href: "/facility?tab=activity", label: "Staff activity", keywords: "monitor actions audit metadata" },
  { href: "/facility?tab=upload", label: "Spreadsheet / CSV upload", keywords: "excel batch import anonymized" },
  { href: "/facility?tab=report", label: "Area signal intake", keywords: "submit disease cases district" },
  { href: "/facility?tab=advisories", label: "Regional advisories", keywords: "alerts environment fusion map" },
  { href: "/facility?tab=assistant", label: "Albo clinic assistant", keywords: "ai chat csv help staff guidance" },
  { href: "/facility?tab=settings", label: "Settings & preferences", keywords: "profile password language notifications privacy" },
];

export default function FacilityLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-8"><Skeleton className="h-96" /></div>}>
      <FacilityShell>{children}</FacilityShell>
    </Suspense>
  );
}

function FacilityShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const qc = useQueryClient();
  const params = useSearchParams();
  const liveMode = isLiveApiMode();
  const session = useAuthSession();
  const { data: me, error: meError, isLoading } = useMe();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeTab = params.get("tab") ?? "overview";
  const isFacility = Boolean(me?.roles.some((r) => r === "facility_user" || r === "platform_admin"));
  const { data: checkInProfile } = useFacilityCheckInCode({ enabled: isFacility });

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
    if (!isLoading && me && !isFacility) {
      router.replace("/dashboard");
    }
  }, [liveMode, session.authenticated, meError, isLoading, me, isFacility, qc, router]);

  async function onSignOut() {
    await auth.signOut();
    qc.clear();
    router.push("/sign-in");
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl p-8">
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!isFacility) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-4">
        <StateBlock
          kind="unavailable"
          title="Health center official access required"
          description="Only authorized officials of an Admin-registered healthcare organization can access this portal. Redirecting to your dashboard…"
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
    <nav aria-label="Health center navigation" className="flex h-full flex-col px-4 py-6">
      <div className="mb-6 flex items-center justify-between px-3">
        <Logo href="/facility" />
        <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-700">
          Clinic
        </span>
      </div>

      <p className="mb-2 px-4 text-[10px] font-semibold uppercase tracking-wider text-muted">
        Organization activities
      </p>
      <ul className="space-y-1">
        {FACILITY_NAV.map(({ tab, label, icon: Icon }) => {
          const active = activeTab === tab;
          return (
            <li key={tab}>
              <Link
                href={tab === "overview" ? "/facility" : `/facility?tab=${tab}`}
                onClick={onSelect}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-200",
                  active
                    ? "nav-dock-active font-semibold text-sky-700"
                    : "text-muted hover:text-ink",
                )}
              >
                <Icon className={cn("size-[18px]", active ? "text-sky-600" : "text-muted")} aria-hidden />
                <span className="flex-1 truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto space-y-3 pt-6">
        <div className="border-l-2 border-sky-500 bg-sky-50/70 px-3.5 py-2.5 text-[11px] text-ink-soft">
          <p className="flex items-center gap-1.5 font-semibold text-ink">
            <Building2 className="size-3.5 text-sky-600" aria-hidden />{" "}
            {checkInProfile?.organization_name ??
              (liveMode ? "Verified Health Centre" : "Demo Hills Health Centre")}
          </p>
          <p className="mt-0.5 text-muted">
            Admin-verified ·{" "}
            {checkInProfile?.administrative_area ??
              (liveMode ? "Gasabo District" : "Demo District North")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onSignOut()}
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
              id="facility-search"
              items={FACILITY_QUICK_LINKS}
              placeholder="Jump to staff, activity, CSV upload, advisories…"
            />
          </div>

          <PortalTopbarActions
            settingsHref="/facility?tab=settings"
            roleLabel="Health Center Official"
            onSignOut={onSignOut}
          />
        </header>

        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
      {activeTab !== "assistant" && <AiCopilot forceRole="facility" />}
    </div>
  );
}
