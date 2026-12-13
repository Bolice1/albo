"use client";

import { AiCopilot } from "@/components/shell/ai-copilot";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { Skeleton, StateBlock } from "@/components/domain";
import { ButtonLink } from "@/components/ui/primitives";
import { ScrollProgressBar } from "@/components/ui/reveal";
import { ApiRequestError } from "@/lib/api/client";
import { useMe } from "@/lib/api/hooks";
import { clearAccessToken, isLiveApiMode, useAuthSession } from "@/lib/auth/auth";
import { cn } from "@/lib/format";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const liveMode = isLiveApiMode();
  const session = useAuthSession();
  const { data: me, error: meError, isLoading } = useMe();

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!liveMode) return;
    if (!session.authenticated) {
      router.replace("/sign-in");
      return;
    }
    if (meError instanceof ApiRequestError && meError.status === 401) {
      clearAccessToken();
      qc.clear();
      router.replace("/sign-in");
    }
  }, [liveMode, session.authenticated, meError, qc, router]);

  useEffect(() => {
    if (isLoading || !me) return;
    const isCitizen = me.roles.includes("citizen");
    if (me.roles.includes("platform_admin") && !isCitizen) {
      router.replace("/admin");
      return;
    }
    if (me.roles.includes("facility_user") && !isCitizen) {
      router.replace("/facility");
      return;
    }
    if (liveMode && isCitizen && me.onboarding_completed_at === null) {
      router.replace("/onboarding");
    }
  }, [isLoading, me, liveMode, router]);

  if (liveMode && (!session.authenticated || isLoading)) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 px-5 py-10 sm:px-8">
        <Skeleton className="h-14" />
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (liveMode && meError && !(meError instanceof ApiRequestError && meError.status === 401)) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-4">
        <StateBlock
          kind="unavailable"
          title="Could not verify your session"
          description="Please sign in again to continue to your Albo workspace."
          action={<ButtonLink href="/sign-in" variant="accent" size="sm">Sign in</ButtonLink>}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh bg-white">
      <ScrollProgressBar />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-line bg-[#eef6ff] lg:block">
        <Sidebar />
      </aside>

      {/* Mobile drawer */}
      <div
        className={cn("fixed inset-0 z-40 bg-ink/20 backdrop-blur-sm transition-opacity lg:hidden", menuOpen ? "opacity-100" : "pointer-events-none opacity-0")}
        onClick={() => setMenuOpen(false)}
        aria-hidden
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 border-r border-line bg-[#eef6ff] transition-transform lg:hidden",
          menuOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-hidden={!menuOpen}
      >
        <Sidebar onNavigate={() => setMenuOpen(false)} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <div className="border-b border-line px-5 sm:px-8">
          <Topbar onOpenMenu={() => setMenuOpen(true)} />
        </div>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-5 py-7 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
      <AiCopilot />
    </div>
  );
}
