"use client";

import { Logo } from "@/components/shell/sidebar";
import { ArrowLeft, Globe, HeartPulse, KeyRound, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isSignUp = pathname === "/sign-up";

  return (
    <div className="grid min-h-dvh w-full bg-white lg:grid-cols-[1.02fr_0.98fr]">
      {/* Left clean white form column */}
      <div className="flex flex-col justify-between px-6 py-7 sm:px-12 lg:px-16">
        {/* Top bar: circular back arrow + switch link */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Back to home"
              className="grid size-10 place-items-center rounded-full border border-line bg-white text-ink-soft transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-600"
            >
              <ArrowLeft className="size-4" aria-hidden />
            </Link>
            <Logo href="/" className="text-base" />
          </div>

          <p className="text-xs text-muted sm:text-sm">
            {isSignUp ? (
              <>
                Already a member?{" "}
                <Link href="/sign-in" className="font-semibold text-sky-600 hover:underline">
                  Sign in
                </Link>
              </>
            ) : (
              <>
                New to Albo?{" "}
                <Link href="/sign-up" className="font-semibold text-sky-600 hover:underline">
                  Sign up
                </Link>
              </>
            )}
          </p>
        </header>

        {/* Centered minimalist underline form */}
        <main id="main" className="mx-auto my-8 w-full max-w-md">
          {children}
        </main>

        {/* Bottom language pill + emergency disclaimer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink-soft">
            <Globe className="size-3.5 text-sky-500" aria-hidden /> ENG
          </span>
          <p className="text-[11px] text-muted">
            Albo is not an emergency service or diagnostic tool.
          </p>
        </footer>
      </div>

      {/* Right angled sky-blue geometric visual stage */}
      <aside className="relative hidden overflow-hidden lg:flex lg:items-center lg:justify-center">
        {/* Diagonal clipped sky-blue canvas matching reference */}
        <div
          aria-hidden
          style={{ clipPath: "polygon(9% 0, 100% 0, 100% 100%, 0% 100%)" }}
          className="absolute inset-0 bg-gradient-to-br from-[#0284c7] via-[#0ea5e9] to-[#38bdf8]"
        >
          {/* Overlapping geometric tilted planes */}
          <div className="animate-blob-drift absolute -top-24 -left-16 h-64 w-[125%] -rotate-12 rounded-[3rem] bg-[#0369a1]/45" />
          <div className="animate-blob-drift-reverse absolute -right-24 -bottom-24 h-96 w-[115%] -rotate-[26deg] rounded-[3.5rem] bg-[#7dd3fc]/35" />
          <div className="absolute top-1/3 -right-12 size-80 rounded-full bg-white/10 blur-3xl" />
        </div>

        {/* Floating white rounded-3xl showcase cards */}
        <div className="relative z-10 flex w-full max-w-md flex-col items-center gap-6 px-8 pl-14">
          {/* Top row: Sparkline metric card + orbiting white icon bubbles */}
          <div className="relative flex w-full items-center justify-center gap-5">
            <div className="animate-float-slow w-56 rounded-3xl bg-white p-5 shadow-[0_24px_60px_-18px_rgba(3,105,161,0.45)]">
              <p className="text-xs font-semibold text-sky-600">Weekly activity</p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-ink">165 min</p>

              {/* Curved sparkline wave with floating dark badge */}
              <div className="relative mt-5">
                <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink px-2.5 py-1 text-[10px] font-semibold text-white shadow-sm">
                  Low
                </span>
                <svg viewBox="0 0 180 54" fill="none" className="h-14 w-full">
                  <path
                    d="M6 42 C24 12, 36 12, 50 38 C64 52, 78 18, 96 30 C114 42, 132 14, 152 24 C162 29, 170 22, 174 16"
                    stroke="#0ea5e9"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M6 42 C24 12, 36 12, 50 38"
                    stroke="#38bdf8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <p className="mt-1 text-[10px] text-muted">Preventive indicator · rules-v1.0.0</p>
            </div>

            {/* Two floating white circular icon badges */}
            <div className="flex flex-col gap-5">
              <span className="animate-float-delayed grid size-14 place-items-center rounded-full bg-white text-sky-500 shadow-[0_18px_36px_-12px_rgba(3,105,161,0.45)]">
                <HeartPulse className="size-6" aria-hidden />
              </span>
              <span className="animate-float-slow ml-5 grid size-14 place-items-center rounded-full bg-white text-sky-600 shadow-[0_18px_36px_-12px_rgba(3,105,161,0.45)]">
                <ShieldCheck className="size-6" aria-hidden />
              </span>
            </div>
          </div>

          {/* Bottom wide privacy card ("Your data, your rules") */}
          <div className="w-full rounded-3xl bg-white p-6 shadow-[0_24px_60px_-18px_rgba(3,105,161,0.45)]">
            <div className="grid grid-cols-[90px_1fr] items-center gap-5">
              {/* Decorative minimal skeleton bars matching reference */}
              <div className="space-y-2.5" aria-hidden>
                <span className="block h-2 w-14 rounded-full bg-sky-500" />
                <span className="block h-2 w-20 rounded-full bg-sky-100" />
                <span className="block h-2 w-16 rounded-full bg-sky-100" />
                <span className="block h-2 w-12 rounded-full bg-sky-100" />
              </div>

              <div>
                <span className="inline-grid size-9 place-items-center rounded-xl bg-sky-50 text-sky-600">
                  <KeyRound className="size-4" aria-hidden />
                </span>
                <h2 className="mt-2.5 text-base font-bold text-ink">Your data, your rules</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Your health information belongs to you—grant or withdraw consent for every purpose any time.
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
