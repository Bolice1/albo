"use client";

import { AlboMark } from "@/components/shell/sidebar";
import { cn } from "@/lib/format";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Check,
  CheckCircle2,
  HeartPulse,
  Home,
  Info,
  Lock,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

/* ------------ Orbitly-style Interactive Dashboard Preview Frame ------------ */

type PreviewTab = "overview" | "inputs" | "consent" | "care";

const BAR_SERIES = {
  activity: [35, 55, 45, 75, 62, 88, 70, 92, 65, 84, 78, 95],
  sleep: [60, 72, 68, 74, 80, 76, 82, 78, 85, 80, 88, 84],
  freshness: [95, 92, 90, 88, 85, 96, 94, 92, 90, 95, 93, 96],
  care: [30, 42, 38, 52, 64, 58, 70, 62, 76, 72, 84, 90],
};

export function OrbitlyDashboardPreview() {
  const [tab, setTab] = useState<PreviewTab>("overview");
  const [indicatorMode, setIndicatorMode] = useState<"complete" | "limited">("complete");
  const [consents, setConsents] = useState({
    inputs: true,
    risk: true,
    alerts: false,
  });

  const navItems: { id: PreviewTab; label: string; icon: typeof Home }[] = [
    { id: "overview", label: "Overview", icon: Home },
    { id: "inputs", label: "Health inputs", icon: HeartPulse },
    { id: "consent", label: "Consent", icon: Lock },
    { id: "care", label: "Find care", icon: MapPin },
  ];

  return (
    <div className="relative z-10 mx-auto mt-12 max-w-5xl">
      {/* Radiant sky-blue liquid-light aura cascading over the top and down BOTH sides */}
      <div
        aria-hidden
        className="animate-hotspot-pulse pointer-events-none absolute -top-9 right-[24%] h-24 w-48 rounded-full bg-sky-400/75 blur-2xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-6 -top-4 h-16 rounded-full bg-gradient-to-r from-sky-400/45 via-sky-300/65 to-sky-400/55 blur-2xl"
      />
      {/* Left cascading side glow */}
      <div
        aria-hidden
        className="animate-beam-pulse pointer-events-none absolute top-4 -left-7 bottom-2 w-16 rounded-full bg-gradient-to-b from-sky-400/65 via-sky-300/45 to-sky-200/0 blur-2xl"
      />
      {/* Right cascading side glow */}
      <div
        aria-hidden
        className="animate-beam-pulse pointer-events-none absolute top-4 -right-7 bottom-2 w-16 rounded-full bg-gradient-to-b from-sky-400/75 via-sky-300/50 to-sky-200/0 blur-2xl"
      />

      {/* Animated SVG liquid-light streams splitting from top-right impact and flowing down left & right edges */}
      <svg
        aria-hidden
        viewBox="0 0 1000 420"
        fill="none"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -inset-[3px] z-20 h-[calc(100%+6px)] w-[calc(100%+6px)] overflow-visible"
      >
        <defs>
          <linearGradient id="rimGlowLeft" x1="720" y1="0" x2="0" y2="420" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="28%" stopColor="#38bdf8" />
            <stop offset="72%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="rimGlowRight" x1="720" y1="0" x2="1000" y2="420" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="35%" stopColor="#38bdf8" />
            <stop offset="75%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
          <filter id="rimSoftBlur" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>

        {/* Soft luminous base rim wrapping top + both sides */}
        <path
          d="M 4 410 L 4 32 Q 4 4 32 4 L 968 4 Q 996 4 996 32 L 996 410"
          stroke="#38bdf8"
          strokeWidth="6"
          strokeOpacity="0.45"
          filter="url(#rimSoftBlur)"
        />
        <path
          d="M 4 410 L 4 32 Q 4 4 32 4 L 968 4 Q 996 4 996 32 L 996 410"
          stroke="#bae6fd"
          strokeWidth="2.2"
          strokeOpacity="0.9"
        />

        {/* Animated liquid-light pulse flowing LEFT from impact point -> top-left corner -> down left edge */}
        <path
          d="M 730 4 L 32 4 Q 4 4 4 32 L 4 415"
          stroke="url(#rimGlowLeft)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="240 960"
          className="animate-rim-flow"
        />
        <path
          d="M 730 4 L 32 4 Q 4 4 4 32 L 4 415"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="90 1110"
          className="animate-rim-flow-slow"
        />

        {/* Animated liquid-light pulse flowing RIGHT from impact point -> top-right corner -> down right edge */}
        <path
          d="M 730 4 L 968 4 Q 996 4 996 32 L 996 415"
          stroke="url(#rimGlowRight)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="180 1020"
          className="animate-rim-flow"
        />
        <path
          d="M 730 4 L 968 4 Q 996 4 996 32 L 996 415"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="75 1125"
          className="animate-rim-flow-slow"
        />
      </svg>

      {/* Sparkling side spray particles */}
      <span
        aria-hidden
        className="animate-particle-rise pointer-events-none absolute top-16 -left-5 size-1.5 rounded-full bg-sky-400"
      />
      <span
        aria-hidden
        style={{ animationDelay: "1.4s" }}
        className="animate-particle-rise pointer-events-none absolute top-44 -left-7 size-2 rounded-full bg-sky-300"
      />
      <span
        aria-hidden
        style={{ animationDelay: "0.8s" }}
        className="animate-particle-rise pointer-events-none absolute top-20 -right-5 size-2 rounded-full bg-sky-400"
      />
      <span
        aria-hidden
        style={{ animationDelay: "2.1s" }}
        className="animate-particle-rise pointer-events-none absolute top-52 -right-6 size-1.5 rounded-full bg-sky-300"
      />

      <div className="relative overflow-hidden rounded-[1.75rem] bg-white/95 shadow-[0_28px_80px_-20px_rgba(2,132,199,0.42)] backdrop-blur-xl">
        <div className="grid min-h-[370px] md:grid-cols-[200px_1fr]">
          {/* Mini sidebar */}
          <aside className="hidden flex-col justify-between bg-sky-50/55 p-4 md:flex">
            <div>
              <div className="flex items-center gap-2 px-2 pb-4">
                <AlboMark className="h-6" />
                <span className="text-sm font-bold tracking-tight text-ink">Albo</span>
              </div>

              <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">
                Preview
              </p>
              <nav className="space-y-1" aria-label="Dashboard preview navigation">
                {navItems.map(({ id, label, icon: Icon }) => {
                  const active = tab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors",
                        active
                          ? "bg-sky-500 text-white shadow-sm"
                          : "text-ink-soft hover:bg-sky-100/70 hover:text-ink",
                      )}
                    >
                      <Icon className="size-3.5" aria-hidden />
                      {label}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="rounded-xl bg-white/90 p-3 text-[11px] text-ink-soft shadow-xs">
              <p className="font-semibold text-ink">Synthetic preview</p>
              <p className="mt-0.5 text-[10px] text-muted">No real patient data.</p>
            </div>
          </aside>

          {/* Main preview body */}
          <div className="flex flex-col p-4 sm:p-6">
            {/* Top window bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <div>
                <p className="text-base font-semibold text-ink">Good evening!</p>
                <p className="text-xs text-muted">Here&apos;s an overview of your consented preventive health indicators.</p>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1.5 rounded-full bg-sky-50/80 px-3 py-1.5 text-xs text-muted sm:inline-flex">
                  <Search className="size-3.5" aria-hidden /> Search inputs or care…
                </span>
                <div className="inline-flex rounded-full bg-sky-50 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setIndicatorMode("complete")}
                    className={cn(
                      "rounded-full px-2.5 py-1 font-medium transition-colors",
                      indicatorMode === "complete" ? "bg-sky-500 text-white shadow-sm" : "text-ink-soft hover:text-ink",
                    )}
                  >
                    Complete
                  </button>
                  <button
                    type="button"
                    onClick={() => setIndicatorMode("limited")}
                    className={cn(
                      "rounded-full px-2.5 py-1 font-medium transition-colors",
                      indicatorMode === "limited" ? "bg-sky-500 text-white shadow-sm" : "text-ink-soft hover:text-ink",
                    )}
                  >
                    Limited
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile tab pills */}
            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 md:hidden">
              {navItems.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1 text-xs font-medium",
                    tab === id ? "bg-sky-500 text-white" : "bg-sky-50 text-ink-soft",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Dynamic preview content */}
            {tab === "overview" && (
              <div key={`overview-${indicatorMode}`} className="animate-panel-enter mt-5 flex-1">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink-soft">Preventive overview</span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                    <Info className="size-3 text-sky-500" aria-hidden /> Not a medical diagnosis
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Stat 1: Indicator */}
                  <div className="rounded-2xl bg-sky-50/60 p-3.5">
                    <p className="text-[11px] font-medium text-muted">Lifestyle indicator</p>
                    {indicatorMode === "complete" ? (
                      <p className="mt-1 flex items-center gap-1.5 text-lg font-bold text-ink">
                        <CheckCircle2 className="size-4 text-low" aria-hidden /> Low
                      </p>
                    ) : (
                      <p className="mt-1 flex items-center gap-1.5 text-lg font-bold text-ink">
                        <ShieldAlert className="size-4 text-sky-600" aria-hidden /> Limited
                      </p>
                    )}
                    <p className="text-[10px] text-muted">
                      {indicatorMode === "complete" ? "rules-v1.0.0 · 4/4 fresh" : "Missing input · safe fallback"}
                    </p>
                    <MiniBars values={BAR_SERIES.freshness} />
                  </div>

                  {/* Stat 2: Weekly activity */}
                  <div className="rounded-2xl bg-sky-50/60 p-3.5">
                    <p className="text-[11px] font-medium text-muted">Weekly activity</p>
                    <p className="mt-1 text-lg font-bold text-ink">165 min</p>
                    <p className="text-[10px] text-sky-600">+18% vs last month</p>
                    <MiniBars values={BAR_SERIES.activity} />
                  </div>

                  {/* Stat 3: Sleep average */}
                  <div className="rounded-2xl bg-sky-50/60 p-3.5">
                    <p className="text-[11px] font-medium text-muted">Average sleep</p>
                    <p className="mt-1 text-lg font-bold text-ink">7.4 hrs</p>
                    <p className="text-[10px] text-muted">28 days left fresh</p>
                    <MiniBars values={BAR_SERIES.sleep} />
                  </div>

                  {/* Stat 4: Verified care */}
                  <div className="rounded-2xl bg-sky-50/60 p-3.5">
                    <p className="text-[11px] font-medium text-muted">Nearest care</p>
                    <p className="mt-1 text-lg font-bold text-ink">1.8 km</p>
                    <p className="text-[10px] text-sky-600">Gasabo Health Center</p>
                    <MiniBars values={BAR_SERIES.care} />
                  </div>
                </div>
              </div>
            )}

            {tab === "inputs" && (
              <div key="inputs" className="animate-panel-enter mt-5 grid flex-1 gap-3 sm:grid-cols-2">
                {[
                  { label: "Physical activity", value: "165 min/week", freshness: "28 days left" },
                  { label: "Tobacco status", value: "Never", freshness: "28 days left" },
                  { label: "Average sleep", value: "7.4 hours/day", freshness: "26 days left" },
                  { label: "Fruit & veg servings", value: "4 servings/day", freshness: "22 days left" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-2xl bg-sky-50/60 p-4"
                  >
                    <div>
                      <p className="text-xs text-muted">{item.label}</p>
                      <p className="mt-1 text-base font-semibold text-ink">{item.value}</p>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-sky-600 shadow-xs">
                      {item.freshness}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {tab === "consent" && (
              <div key="consent" className="animate-panel-enter mt-5 flex-1 space-y-2.5">
                <p className="text-xs text-muted">Toggle any purpose below to test Albo&apos;s consent-first design:</p>
                {(
                  [
                    { key: "inputs", label: "Store self-reported lifestyle inputs", note: "Required for personal history" },
                    { key: "risk", label: "Calculate explainable preventive indicators", note: "Deterministic rules-v1.0.0" },
                    { key: "alerts", label: "Send external reminders (email/SMS)", note: "Optional · off by default" },
                  ] as const
                ).map((item) => {
                  const on = consents[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setConsents((c) => ({ ...c, [item.key]: !c[item.key] }))}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-sky-50/60 px-4 py-3 text-left transition-colors hover:bg-sky-100/60"
                    >
                      <div>
                        <p className="text-sm font-medium text-ink">{item.label}</p>
                        <p className="text-xs text-muted">{item.note}</p>
                      </div>
                      <span
                        className={cn(
                          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
                          on ? "bg-sky-500" : "bg-sky-200",
                        )}
                      >
                        <span
                          className={cn(
                            "inline-block size-4 rounded-full bg-white shadow transition-transform",
                            on ? "translate-x-6" : "translate-x-1",
                          )}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === "care" && (
              <div key="care" className="animate-panel-enter mt-5 grid flex-1 gap-3 sm:grid-cols-2">
                {[
                  { name: "Gasabo Health Center", area: "Kigali · Preventive screening", dist: "1.8 km", verified: "Verified registry" },
                  { name: "Nyarugenge Community Clinic", area: "Kigali · Primary care", dist: "3.2 km", verified: "Verified registry" },
                ].map((f) => (
                  <div key={f.name} className="flex flex-col justify-between rounded-2xl bg-sky-50/60 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink">{f.name}</p>
                        <p className="text-xs text-muted">{f.area}</p>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-sky-600">
                        {f.dist}
                      </span>
                    </div>
                    <div className="mt-4 flex items-center justify-between pt-2.5 text-xs">
                      <span className="text-muted">{f.verified}</span>
                      <Link href="/care" className="inline-flex items-center gap-0.5 font-medium text-sky-600 hover:underline">
                        Open Find Care <ArrowUpRight className="size-3.5" aria-hidden />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniBars({ values }: { values: number[] }) {
  return (
    <div className="mt-3 flex h-12 items-end gap-1" aria-hidden>
      {values.map((v, idx) => (
        <span
          key={idx}
          style={{
            height: `${v}%`,
            animationDelay: `${idx * 140}ms`,
          }}
          className={cn(
            "animate-bar-breathe flex-1 rounded-t-sm transition-all",
            idx >= values.length - 3
              ? "bg-gradient-to-t from-sky-600 to-sky-400"
              : "bg-sky-200/90",
          )}
        />
      ))}
    </div>
  );
}

/* ------------------ Interactive 3-Step Flow Section ------------------- */

const FLOW_STEPS = [
  {
    id: "consent",
    step: "01",
    icon: ShieldCheck,
    title: "Start with transparent consent",
    summary: "Nothing is preselected. Pick exactly what Albo may use and withdraw anytime with one click.",
    previewTitle: "Consent Control Center",
    previewBadge: "Privacy-first · FR-003",
    bullets: [
      "Separate toggles for storage, risk indicators, notifications & sharing",
      "Clear plain-language explanation of what data is used",
      "Instant effect when you withdraw a purpose",
    ],
  },
  {
    id: "inputs",
    step: "02",
    icon: SlidersHorizontal,
    title: "Log simple lifestyle habits",
    summary: "Record approved inputs like weekly activity, sleep, tobacco status, and nutrition in seconds.",
    previewTitle: "Freshness-Tracked Inputs",
    previewBadge: "Audit-ready · Immutable history",
    bullets: [
      "30-day freshness window keeps every estimate honest",
      "Corrections preserve prior history without silent overwrites",
      "Only allowlisted fields—zero unnecessary personal data",
    ],
  },
  {
    id: "indicators",
    step: "03",
    icon: BarChart3,
    title: "Read explainable indicators & find care",
    summary: "See the exact contributing factors, limitations, preventive steps, and verified nearby facilities.",
    previewTitle: "Explainable Preventive View",
    previewBadge: "Deterministic · Non-diagnostic",
    bullets: [
      "Every indicator shows its version, factors, and clear limitations",
      "Missing or stale data returns a neutral Limited state—never fake Low",
      "Connect directly with verified care facilities and printable reports",
    ],
  },
] as const;

export function InteractiveWorkflowSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % FLOW_STEPS.length);
    }, 5500);
    return () => clearInterval(id);
  }, [paused]);

  const active = FLOW_STEPS[activeIndex] ?? FLOW_STEPS[0];
  const ActiveIcon = active.icon;

  return (
    <section
      id="how"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="mt-24"
    >
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-sky-600">
          <Sparkles className="size-3.5" aria-hidden /> How Albo flows
        </span>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
          Calm preventive clarity in three fluid steps.
        </h2>
        <p className="mt-3 text-base text-ink-soft">
          Watch each stage flow automatically or click any step to explore.
        </p>
      </div>

      <div className="mt-12 grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr]">
        {/* Unboxed kinetic vertical timeline with live progress rail */}
        <div className="space-y-2">
          {FLOW_STEPS.map((s, idx) => {
            const Icon = s.icon;
            const selected = idx === activeIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  "group relative flex w-full items-start gap-5 py-5 pl-6 text-left transition-all duration-300",
                  selected ? "opacity-100" : "opacity-55 hover:opacity-90",
                )}
              >
                {/* Vertical track rail */}
                <span
                  aria-hidden
                  className="absolute inset-y-2 left-0 w-[3px] overflow-hidden rounded-full bg-sky-200/70"
                >
                  {selected && (
                    <span
                      key={`${s.id}-${paused ? "paused" : "play"}`}
                      className={cn(
                        "block h-full w-full rounded-full bg-gradient-to-b from-sky-400 to-sky-600",
                        !paused && "animate-progress-fill",
                      )}
                    />
                  )}
                </span>

                <span
                  className={cn(
                    "mt-0.5 grid size-10 shrink-0 place-items-center rounded-full transition-all duration-300",
                    selected
                      ? "scale-110 bg-sky-500 text-white shadow-[0_10px_24px_-6px_rgba(14,165,233,0.65)]"
                      : "bg-sky-100/80 text-sky-600 group-hover:scale-105",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-bold tracking-wider text-sky-600">{s.step}</span>
                    <h3
                      className={cn(
                        "text-lg font-semibold tracking-tight transition-colors",
                        selected ? "text-ink" : "text-ink-soft",
                      )}
                    >
                      {s.title}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{s.summary}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Unboxed open-canvas floating visual stage */}
        <div className="relative min-h-[340px] py-4">
          <div
            aria-hidden
            className="animate-blob-drift pointer-events-none absolute -top-8 right-6 size-72 rounded-full bg-sky-300/35 blur-3xl"
          />
          <div
            aria-hidden
            className="animate-blob-drift-reverse pointer-events-none absolute -bottom-8 left-4 size-64 rounded-full bg-sky-200/45 blur-3xl"
          />

          <div key={active.id} className="animate-panel-enter relative space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-sky-500 px-3.5 py-1 text-xs font-semibold text-white shadow-sm">
                <ActiveIcon className="size-3.5" aria-hidden /> Step {active.step}
              </span>
              <span className="text-xs font-medium text-sky-700">{active.previewBadge}</span>
            </div>

            <h3 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {active.previewTitle}
            </h3>

            {/* Floating unboxed stream items */}
            <ul className="space-y-4">
              {active.bullets.map((b, i) => (
                <li
                  key={b}
                  style={{ animationDelay: `${i * 90}ms` }}
                  className="animate-panel-enter flex items-start gap-3.5 border-b border-sky-200/70 pb-4 last:border-b-0"
                >
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-sky-500/15 text-sky-600">
                    <Check className="size-3.5" aria-hidden />
                  </span>
                  <span className="text-sm font-medium text-ink">{b}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-5 pt-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-full bg-sky-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_12px_26px_-6px_rgba(14,165,233,0.6)] transition-transform hover:-translate-y-0.5 hover:bg-sky-600"
              >
                Try live preview
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
              <span className="flex items-center gap-1.5 text-xs text-muted">
                <Activity className="size-3.5 text-sky-500" aria-hidden /> 100% synthetic demo data
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
