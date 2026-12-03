"use client";

import { cn } from "@/lib/format";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AuthModeTabs() {
  const pathname = usePathname();
  if (pathname !== "/sign-in" && pathname !== "/sign-up") return null;

  return (
    <div
      role="navigation"
      aria-label="Account access"
      className="mb-7 inline-grid w-full grid-cols-2 rounded-full border border-line bg-surface-muted p-1 text-sm"
    >
      <Link
        href="/sign-in"
        className={cn(
          "rounded-full py-2 text-center font-medium transition-all",
          pathname === "/sign-in"
            ? "bg-surface text-ink shadow-[var(--shadow-card)]"
            : "text-ink-soft hover:text-ink",
        )}
      >
        Sign in
      </Link>
      <Link
        href="/sign-up"
        className={cn(
          "rounded-full py-2 text-center font-medium transition-all",
          pathname === "/sign-up"
            ? "bg-surface text-ink shadow-[var(--shadow-card)]"
            : "text-ink-soft hover:text-ink",
        )}
      >
        Create account
      </Link>
    </div>
  );
}
