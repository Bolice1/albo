import { HeroMotionStage } from "@/components/landing/hero-stage";
import { InteractiveWorkflowSection, OrbitlyDashboardPreview } from "@/components/landing/landing-showcase";
import { Logo } from "@/components/shell/sidebar";
import { Reveal, ScrollProgressBar } from "@/components/ui/reveal";
import { ChevronRight, HeartPulse, Lock, MapPin, ShieldCheck } from "lucide-react";
import Link from "next/link";

const GUARANTEES = [
  {
    icon: ShieldCheck,
    title: "Never a diagnosis",
    body: "Indicators are calm preventive estimates with clear contributing factors and limitations.",
  },
  {
    icon: Lock,
    title: "Consent in your hands",
    body: "Nothing is preselected. Grant or withdraw each data purpose whenever you choose.",
  },
  {
    icon: HeartPulse,
    title: "Honest when data is missing",
    body: "Stale or missing inputs return a neutral Limited state—never a false low-risk score.",
  },
  {
    icon: MapPin,
    title: "Verified care discovery",
    body: "Search nearby health facilities with source attribution and last-verified dates.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <ScrollProgressBar />
      {/* Full-bleed borderless Orbitly-inspired hero in white & sky-blue */}
      <HeroMotionStage>
        <div className="mx-auto max-w-6xl">
          {/* Clean Orbitly-style top navbar */}
          <header className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-8">
              <Logo href="/" />
              <nav aria-label="Landing navigation" className="hidden items-center gap-6 text-sm font-medium text-ink-soft md:flex">
                <a href="#how" className="transition-colors hover:text-sky-600">
                  How it works
                </a>
                <a href="#safety" className="transition-colors hover:text-sky-600">
                  Privacy &amp; Safety
                </a>
                <Link href="/care" className="transition-colors hover:text-sky-600">
                  Find care
                </Link>
              </nav>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                href="/sign-in"
                className="rounded-full px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-sky-50 hover:text-ink"
              >
                Sign in
              </Link>
              <Link
                href="/dashboard"
                className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-[var(--shadow-card)] transition-colors hover:bg-sky-50"
              >
                Open demo
              </Link>
            </div>
          </header>

          {/* Left-aligned Orbitly hero headline */}
          <div className="relative z-10 mt-14 max-w-2xl sm:mt-18">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-sky-700 shadow-xs">
              <ShieldCheck className="size-3.5 text-sky-500" aria-hidden />
              For calm preventive health
            </p>

            <h1 className="mt-5 text-4xl font-semibold leading-[1.06] tracking-tight text-ink sm:text-6xl">
              One platform to handle your health habits
            </h1>

            <p className="mt-5 max-w-xl text-base text-ink-soft sm:text-lg">
              Track your consented lifestyle inputs, understand explainable preventive indicators, and connect with verified local care—all in one clean platform.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/sign-up"
                className="inline-flex h-12 items-center justify-center rounded-xl bg-sky-500 px-6 text-sm font-semibold text-white shadow-[0_12px_30px_-6px_rgba(14,165,233,0.65)] transition-all hover:-translate-y-0.5 hover:bg-sky-600"
              >
                Get started
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft transition-colors hover:text-sky-600"
              >
                Open live demo <ChevronRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>

          {/* Glowing Orbitly-style interactive dashboard preview frame */}
          <OrbitlyDashboardPreview />
        </div>
      </HeroMotionStage>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 sm:px-10">
        <Reveal variant="scale">
          <InteractiveWorkflowSection />
        </Reveal>

        {/* Continuous flowing kinetic marquee ribbon (borderless) */}
        <Reveal variant="left" delayMs={60}>
          <section aria-label="Core principles" className="mt-24 overflow-hidden py-5">
            <div className="animate-marquee flex w-max gap-10 hover:[animation-play-state:paused]">
              {[...GUARANTEES, ...GUARANTEES].map(({ icon: Icon, title }, idx) => (
                <div key={`${title}-${idx}`} className="flex shrink-0 items-center gap-3 text-sm font-semibold text-ink">
                  <span className="grid size-8 place-items-center rounded-full bg-sky-500/15 text-sky-600">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span>{title}</span>
                  <span className="ml-6 text-sky-300" aria-hidden>✦</span>
                </div>
              ))}
            </div>
          </section>
        </Reveal>

        {/* Unboxed editorial hairline grid (staggered per item on scroll) */}
        <section id="safety" className="mt-20">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {GUARANTEES.map(({ icon: Icon, title, body }, idx) => (
              <Reveal
                key={title}
                variant={idx % 2 === 0 ? "up" : "scale"}
                delayMs={idx * 85}
                className="group border-t-2 border-sky-200/90 pt-6 transition-colors duration-300 hover:border-sky-500"
              >
                <span className="inline-flex size-10 items-center justify-center rounded-full bg-sky-500/12 text-sky-600 transition-transform duration-300 group-hover:-translate-y-1 group-hover:bg-sky-500 group-hover:text-white">
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-base font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{body}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Open floating CTA (no outer box) */}
        <Reveal variant="scale" delayMs={80}>
          <section className="relative mt-24 py-12 text-center">
          <div
            aria-hidden
            className="animate-blob-drift pointer-events-none absolute top-1/2 left-1/2 -z-10 h-44 w-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-300/30 blur-3xl"
          />
          <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Ready to explore Albo?
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-ink-soft">
            Jump straight into the interactive synthetic demo or walk through sign-up and consent onboarding.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              href="/sign-up"
              className="inline-flex h-12 items-center rounded-full bg-sky-500 px-7 text-sm font-semibold text-white shadow-[0_14px_30px_-6px_rgba(14,165,233,0.6)] transition-transform hover:-translate-y-0.5 hover:bg-sky-600"
            >
              Get started free
            </Link>
            <Link
              href="/sign-in"
              className="inline-flex h-12 items-center rounded-full bg-white/90 px-7 text-sm font-semibold text-ink shadow-[var(--shadow-card)] backdrop-blur transition-colors hover:bg-sky-50"
            >
              Sign in
            </Link>
          </div>
        </section>
        </Reveal>
      </main>

      <footer className="mx-auto mt-14 w-full max-w-6xl px-5 py-6 text-center text-xs text-muted sm:px-10">
        Albo is not a diagnostic tool or emergency service. Indicators are preventive estimates and do not replace a qualified health worker.
        This demo uses synthetic data only.
      </footer>
    </div>
  );
}
