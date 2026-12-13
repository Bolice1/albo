"use client";

import { AiCopilot } from "@/components/shell/ai-copilot";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { ScrollProgressBar } from "@/components/ui/reveal";
import { cn } from "@/lib/format";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setMenuOpen(false), [pathname]);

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
