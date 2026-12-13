import { HeroMotionStage } from "@/components/landing/hero-stage";
import { InteractiveWorkflowSection, OrbitlyDashboardPreview } from "@/components/landing/landing-showcase";
import { Logo } from "@/components/shell/sidebar";
import { Albo3DCube } from "@/components/ui/albo-3d-cube";
import { CountUp } from "@/components/ui/count-up";
import { Reveal, ScrollLine, ScrollProgressBar } from "@/components/ui/reveal";
import { ChevronRight, HeartPulse, Lock, MapPin, QrCode, ScanLine, ShieldCheck } from "lucide-react";
import Link from "next/link";

const GUARANTEES = [
  {
    icon: ShieldCheck,
    title: "Never a diagnosis",
    body: "Indicators and role-aware AI are calm preventive guides with clear contributing factors and limitations.",
  },
  {
    icon: Lock,
    title: "Rwanda Law N° 058/2021",
    body: "Nothing is preselected. Grant or revoke sharing scopes anytime — admins never see personal health records.",
  },
  {
    icon: HeartPulse,
    title: "Clinic QR check-in",
    body: "Monitor daily wellbeing on your own, then scan a verified clinic QR to choose your doctor or nurse.",
  },
  {
    icon: MapPin,
    title: "Regional health fusion",
    body: "Anonymized clinic counts fuse with environmental conditions to warn citizens entering watch areas.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-white">
      <ScrollProgressBar />

      {/* Full-bleed atmospheric sky-blue Albo hero */}
      <HeroMotionStage>
        <div className="mx-auto max-w-6xl">
          {/* Clean Albo top navbar */}
          <header className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-8">
              <Logo href="/" />
              <nav aria-label="Landing navigation" className="hidden items-center gap-6 text-sm font-medium text-ink-soft md:flex">
                <a href="#workspaces" className="transition-colors hover:text-sky-600">
                  Workspaces
                </a>
                <a href="#visuals" className="transition-colors hover:text-sky-600">
                  Live visuals
                </a>
                <a href="#how" className="transition-colors hover:text-sky-600">
                  How it works
                </a>
                <a href="#safety" className="transition-colors hover:text-sky-600">
                  Privacy &amp; Safety
                </a>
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
                className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-sky-50"
              >
                Open demo
              </Link>
            </div>
          </header>

          {/* Staggered editorial Albo hero headline */}
          <div className="relative z-10 mt-14 max-w-2xl sm:mt-18">
            <Reveal variant="up">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-sky-700 shadow-xs">
                <ShieldCheck className="size-3.5 text-sky-500" aria-hidden />
                For calm preventive health
              </p>
            </Reveal>

            <Reveal variant="up" delayMs={70}>
              <h1 className="mt-5 font-[var(--font-display)] text-4xl font-semibold leading-[1.06] tracking-tight text-ink sm:text-6xl">
                One preventive health platform for citizens &amp; clinics
              </h1>
            </Reveal>

            <Reveal variant="up" delayMs={140}>
              <p className="mt-5 max-w-xl text-base text-ink-soft sm:text-lg">
                Track daily wellbeing and local disease advisories on your own, scan a clinic QR to connect with your doctor, and empower verified health centers—guided by role-aware Albo AI.
              </p>
            </Reveal>

            <Reveal variant="up" delayMs={210} className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/sign-up"
                className="inline-flex h-12 items-center justify-center rounded-full bg-sky-500 px-6 text-sm font-semibold text-white shadow-[0_12px_30px_-6px_rgba(14,165,233,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-sky-600 active:scale-[0.98]"
              >
                Get started free
              </Link>
              <Link
                href="/sign-in"
                className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft transition-colors hover:text-sky-600"
              >
                Explore all 4 workspaces <ChevronRight className="size-4" aria-hidden />
              </Link>
            </Reveal>
          </div>

          {/* Glowing liquid-light 4-workspace live Albo preview */}
          <OrbitlyDashboardPreview />
        </div>
      </HeroMotionStage>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 sm:px-10">
        {/* Original Albo Animated 3D Showcase Strip (in-app signature animations) */}
        <section id="visuals" className="relative mt-20 pt-10">
          <ScrollLine orientation="horizontal" className="absolute inset-x-0 top-0" />

          <Reveal variant="up" className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-600">Built for clarity in motion</p>
            <h2 className="mt-2 font-[var(--font-display)] text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Live 3D signals, instant Clinic QR &amp; calm readiness
            </h2>
          </Reveal>

          <div className="mt-10 grid divide-y divide-line lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            {/* Column 1: Live 3D Weekly Activity Ribbon */}
            <Reveal variant="left" className="flex flex-col justify-between py-6 lg:py-2 lg:pr-8">
              <div>
                <p className="text-xs font-semibold text-sky-700">3D Weekly Activity</p>
                <p className="mt-1 font-[var(--font-display)] text-3xl font-bold text-ink">
                  <CountUp value={165} /> <span className="text-base font-medium text-muted">min</span>
                </p>
                <p className="mt-1 text-xs text-muted">Smooth scroll-reactive 3D ribbon tracking your daily movement.</p>
              </div>
              <div className="animate-ribbon-breathe mt-6">
                <svg viewBox="0 0 260 88" fill="none" className="h-24 w-full overflow-visible">
                  <defs>
                    <linearGradient id="landRibbonFill" x1="0" y1="0" x2="260" y2="88" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#0284c7" stopOpacity="0.06" />
                    </linearGradient>
                  </defs>
                  {/* Back ridge */}
                  <path
                    d="M6 54 C42 20, 74 24, 110 42 C148 60, 184 14, 222 28 C238 34, 248 24, 254 18"
                    stroke="#bae6fd"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  {/* Translucent 3D body */}
                  <path
                    d="M6 64 C42 28, 74 32, 110 50 C148 68, 184 22, 222 36 C238 42, 248 32, 254 26 L254 84 L6 84 Z"
                    fill="url(#landRibbonFill)"
                  />
                  {/* Front illuminated crest + traveling sheen */}
                  <path
                    d="M6 64 C42 28, 74 32, 110 50 C148 68, 184 22, 222 36 C238 42, 248 32, 254 26"
                    stroke="#0ea5e9"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M6 64 C42 28, 74 32, 110 50 C148 68, 184 22, 222 36 C238 42, 248 32, 254 26"
                    pathLength={100}
                    stroke="#ffffff"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeDasharray="16 84"
                    className="animate-ribbon-sheen"
                  />
                </svg>
              </div>
            </Reveal>

            {/* Column 2: Rotating 3D Albo Prism + Animated Clinic QR Check-In */}
            <Reveal variant="scale" delayMs={80} className="flex flex-col items-center justify-between py-6 text-center lg:px-8 lg:py-2">
              <div>
                <p className="text-xs font-semibold text-sky-700">Clinic QR Check-In</p>
                <p className="mt-1 text-xs text-muted">Scan at reception to select your verified doctor or nurse.</p>
              </div>
              <div className="my-2 flex items-center justify-center gap-5">
                <Albo3DCube variant="clinic" className="scale-90" />
                <div className="relative grid size-20 place-items-center rounded-2xl border border-sky-200 bg-sky-50/50 text-sky-600">
                  <QrCode className="size-10" aria-hidden />
                  <ScanLine className="animate-float-slow absolute inset-x-0 mx-auto size-12 text-sky-500/80" aria-hidden />
                </div>
              </div>
              <p className="font-mono text-xs font-semibold text-sky-700">ALBO-DHHC-4821 · Revocable anytime</p>
            </Reveal>

            {/* Column 3: Animated 3D Lifestyle Readiness Torus */}
            <Reveal variant="right" delayMs={140} className="flex flex-col justify-between py-6 lg:py-2 lg:pl-8">
              <div>
                <p className="text-xs font-semibold text-sky-700">Lifestyle Readiness</p>
                <p className="mt-1 font-[var(--font-display)] text-3xl font-bold text-ink">
                  <CountUp value={88} />%
                </p>
                <p className="mt-1 text-xs text-muted">Honest freshness score—never fakes low risk when inputs are stale.</p>
              </div>
              <div className="mt-5 flex items-center justify-between gap-4">
                <div className="space-y-1.5 text-xs text-ink-soft">
                  <p className="font-semibold text-ink">4/4 inputs fresh</p>
                  <p>Activity · Sleep · Nutrition · Tobacco</p>
                </div>
                <div className="relative grid size-28 shrink-0 place-items-center">
                  <svg viewBox="0 0 110 110" className="size-full -rotate-90">
                    <circle cx="55" cy="55" r="40" fill="none" stroke="#e0f2fe" strokeWidth="10" />
                    <circle
                      cx="55"
                      cy="55"
                      r="40"
                      fill="none"
                      stroke="#0ea5e9"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray="252"
                      strokeDashoffset="30"
                    />
                    <circle
                      cx="55"
                      cy="55"
                      r="40"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray="22 230"
                      className="animate-torus-orbit"
                    />
                  </svg>
                  <span className="absolute font-[var(--font-display)] text-lg font-bold text-ink">88%</span>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Original Albo Interactive 3-Step Flow */}
        <Reveal variant="scale">
          <InteractiveWorkflowSection />
        </Reveal>

        {/* Continuous flowing kinetic marquee ribbon */}
        <Reveal variant="left" delayMs={60}>
          <section aria-label="Core principles" className="mt-24 overflow-hidden py-5">
            <div className="animate-marquee flex w-max gap-10 hover:[animation-play-state:paused]">
              {[...GUARANTEES, ...GUARANTEES].map(({ icon: Icon, title }, idx) => (
                <div key={`${title}-${idx}`} className="flex shrink-0 items-center gap-3 text-sm font-semibold text-ink">
                  <span className="grid size-8 place-items-center rounded-full bg-sky-500/15 text-sky-600">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span>{title}</span>
                  <span className="ml-6 text-sky-300" aria-hidden>·</span>
                </div>
              ))}
            </div>
          </section>
        </Reveal>

        {/* Unboxed editorial hairline grid */}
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

        {/* Open floating CTA */}
        <Reveal variant="scale" delayMs={80}>
          <section className="relative mt-24 py-12 text-center">
            <div
              aria-hidden
              className="animate-blob-drift pointer-events-none absolute top-1/2 left-1/2 -z-10 h-44 w-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-300/30 blur-3xl"
            />
            <h2 className="font-[var(--font-display)] text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Ready to explore Albo?
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-ink-soft">
              Create your Citizen account or sign in to test Wellbeing, Care Desk, Clinic Hub, and Command in our synthetic preview.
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

      <footer className="mx-auto mt-14 w-full max-w-6xl border-t border-line px-5 py-6 text-center text-xs text-muted sm:px-10">
        Albo is not a diagnostic tool or emergency service. Indicators are preventive estimates and do not replace a qualified health worker.
        This demo uses synthetic data only.
      </footer>
    </div>
  );
}
