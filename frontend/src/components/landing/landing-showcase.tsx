"use client";

import { AlboMark } from "@/components/shell/sidebar";
import { Albo3DCube } from "@/components/ui/albo-3d-cube";
import { cn } from "@/lib/format";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  LayoutGrid,
  QrCode,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

/* ------------ Orbitly-style Interactive Dashboard Preview Frame ------------ */

type PreviewTab = "wellbeing" | "care_desk" | "clinic_hub" | "command";

export function OrbitlyDashboardPreview() {
  const [tab, setTab] = useState<PreviewTab>("wellbeing");

  const navItems: { id: PreviewTab; label: string; role: string; icon: typeof LayoutGrid }[] = [
    { id: "wellbeing", label: "Wellbeing", role: "Citizen", icon: LayoutGrid },
    { id: "care_desk", label: "Care Desk", role: "Provider", icon: Stethoscope },
    { id: "clinic_hub", label: "Clinic Hub", role: "Health Center", icon: Building2 },
    { id: "command", label: "Command", role: "Platform Admin", icon: Shield },
  ];

  const activeMeta = navItems.find((n) => n.id === tab) ?? navItems[0];

  return (
    <div id="workspaces" className="relative z-10 mx-auto mt-12 max-w-5xl">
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

      <div className="relative overflow-hidden rounded-[1.75rem] border border-sky-200/70 bg-white shadow-[0_28px_80px_-20px_rgba(2,132,199,0.38)]">
        <div className="grid min-h-[540px] md:grid-cols-[216px_1fr]">
          {/* Real Albo #eef6ff sidebar with inverted-curve docked tab */}
          <aside className="hidden flex-col justify-between border-r border-line bg-[#eef6ff] px-4 py-5 md:flex">
            <div>
              <div className="flex items-center justify-between px-2 pb-5">
                <div className="flex items-center gap-2">
                  <AlboMark className="h-6" />
                  <span className="text-sm font-bold tracking-tight text-ink">Albo</span>
                </div>
                <span className="rounded-full bg-sky-100/90 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-sky-700">
                  {activeMeta.role}
                </span>
              </div>

              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">
                Workspaces
              </p>
              <nav className="space-y-1" aria-label="Albo workspace preview">
                {navItems.map(({ id, label, icon: Icon }) => {
                  const active = tab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      className={cn(
                        "relative flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors",
                        active
                          ? "nav-dock-active font-semibold text-sky-700"
                          : "text-muted hover:text-ink",
                      )}
                    >
                      <Icon className={cn("size-3.5", active ? "text-sky-600" : "text-muted")} aria-hidden />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="border-l-2 border-sky-400 bg-white/70 px-3 py-2 text-[10px] text-ink-soft">
              <p className="font-semibold text-ink">Rwanda Law N° 058/2021</p>
              <p className="mt-0.5 text-muted">Role-isolated · Synthetic preview</p>
            </div>
          </aside>

          {/* Main preview body matching our actual flat hairline app */}
          <div className="flex flex-col bg-white">
            {/* Compact topbar with ⌘K Quick Jump */}
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
              <div className="flex items-center gap-2 rounded-full border border-line bg-[#f4f8ff] px-3 py-1.5 text-[11px] text-muted">
                <Search className="size-3" aria-hidden />
                <span>Jump to {activeMeta.label.toLowerCase()}, assistant, settings…</span>
                <kbd className="ml-2 hidden rounded border border-line bg-white px-1 font-mono text-[9px] sm:inline">⌘K</kbd>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-semibold text-sky-700 sm:inline-flex">
                  Albo AI active
                </span>
                <span className="grid size-7 place-items-center rounded-full bg-sky-100 text-[10px] font-semibold text-sky-700">
                  {activeMeta.role.slice(0, 2).toUpperCase()}
                </span>
              </div>
            </div>

            {/* Mobile workspace switcher */}
            <div className="flex gap-1.5 overflow-x-auto border-b border-line px-4 py-2 md:hidden">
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

            {/* Edgeless Aurora Welcome Hero + Live 3D Albo Crystal Prism */}
            <div className="relative overflow-hidden px-6 pb-4 pt-5">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse 68% 90% at 82% 35%, rgba(56, 189, 248, 0.22) 0%, rgba(186, 230, 253, 0.14) 45%, rgba(255, 255, 255, 0) 78%), radial-gradient(ellipse 50% 75% at 15% 20%, rgba(14, 165, 233, 0.1) 0%, rgba(255, 255, 255, 0) 70%)",
                }}
              />
              <div className="relative z-10 flex items-center justify-between gap-4">
                <div className="max-w-md">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-700">
                    <span className="size-1.5 rounded-full bg-low" aria-hidden />
                    {tab === "wellbeing" && "Citizen Preventive Hub · Consented data only"}
                    {tab === "care_desk" && "Verified Provider · Assigned consenting citizens"}
                    {tab === "clinic_hub" && "Demo Hills Health Centre · Admin-verified"}
                    {tab === "command" && "Platform Creator · Zero personal health record access"}
                  </p>
                  <h3 className="mt-1 font-[var(--font-display)] text-lg font-bold tracking-tight text-ink sm:text-xl">
                    {tab === "wellbeing" && "Good evening — stay ahead of daily health"}
                    {tab === "care_desk" && "Care Desk — assigned preventive panel"}
                    {tab === "clinic_hub" && "Clinic Hub — staff, QR check-in & area signals"}
                    {tab === "command" && "Platform Command — governance & compliance"}
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      href={
                        tab === "wellbeing"
                          ? "/dashboard"
                          : tab === "care_desk"
                            ? "/provider"
                            : tab === "clinic_hub"
                              ? "/facility"
                              : "/admin"
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-3.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-sky-600"
                    >
                      Open {activeMeta.label} <ArrowUpRight className="size-3" aria-hidden />
                    </Link>
                    {tab === "wellbeing" && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1.5 text-[11px] font-medium text-ink-soft">
                        <QrCode className="size-3 text-sky-600" aria-hidden /> Scan clinic QR
                      </span>
                    )}
                    {tab === "clinic_hub" && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1.5 text-[11px] font-medium text-ink-soft">
                        <QrCode className="size-3 text-sky-600" aria-hidden /> ALBO-DHHC-4821
                      </span>
                    )}
                  </div>
                </div>
                <Albo3DCube variant={tab === "command" ? "admin" : "clinic"} className="hidden scale-75 sm:grid" />
              </div>
            </div>

            {/* Full-scale Architectural Hairline KPI Strip + Rich Live Workspace Visuals */}
            <div key={tab} className="animate-panel-enter flex-1 border-t border-line px-6 py-5">
              {tab === "wellbeing" && (
                <div className="space-y-5">
                  {/* Row 1: 4-column hairline KPI strip */}
                  <div className="grid grid-cols-2 divide-x divide-line border-b border-line pb-4 sm:grid-cols-4">
                    <div className="pr-3">
                      <p className="text-[11px] font-medium text-muted">Preventive indicator</p>
                      <p className="mt-1 flex items-center gap-1.5 font-[var(--font-display)] text-xl font-bold text-ink">
                        <CheckCircle2 className="size-4 text-low" aria-hidden /> Low
                      </p>
                      <p className="text-[10px] text-muted">4/4 inputs fresh</p>
                    </div>
                    <div className="px-3">
                      <p className="text-[11px] font-medium text-muted">Weekly activity</p>
                      <p className="mt-1 font-[var(--font-display)] text-xl font-bold text-ink">165 min</p>
                      <p className="text-[10px] text-sky-600">+18% vs last month</p>
                    </div>
                    <div className="px-3">
                      <p className="text-[11px] font-medium text-muted">Average sleep</p>
                      <p className="mt-1 font-[var(--font-display)] text-xl font-bold text-ink">7.4 hrs</p>
                      <p className="text-[10px] text-muted">Within healthy range</p>
                    </div>
                    <div className="pl-3">
                      <p className="text-[11px] font-medium text-muted">Area advisory</p>
                      <p className="mt-1 font-[var(--font-display)] text-xl font-bold text-sky-700">Watch</p>
                      <p className="text-[10px] text-muted">Demo District East</p>
                    </div>
                  </div>

                  {/* Row 2: 3D Weekly Activity Ribbon + 3D Lifestyle Readiness Crystal Torus */}
                  <div className="grid gap-6 sm:grid-cols-[1.35fr_1fr]">
                    <div className="sm:border-r sm:border-line sm:pr-6">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-ink">Weekly activity cadence</span>
                        <span className="font-mono text-[11px] text-sky-600">165 / 150 min goal</span>
                      </div>
                      <div className="animate-ribbon-breathe mt-3">
                        <svg viewBox="0 0 280 80" fill="none" className="h-20 w-full overflow-visible">
                          <defs>
                            <linearGradient id="previewRibbon" x1="0" y1="0" x2="280" y2="80" gradientUnits="userSpaceOnUse">
                              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
                              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.06" />
                            </linearGradient>
                          </defs>
                          <path
                            d="M4 50 C44 18, 82 22, 122 38 C164 56, 204 12, 244 26 C260 32, 270 22, 276 16"
                            stroke="#bae6fd"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                          <path
                            d="M4 58 C44 26, 82 30, 122 46 C164 64, 204 20, 244 34 C260 40, 270 30, 276 24 L276 76 L4 76 Z"
                            fill="url(#previewRibbon)"
                          />
                          <path
                            d="M4 58 C44 26, 82 30, 122 46 C164 64, 204 20, 244 34 C260 40, 270 30, 276 24"
                            stroke="#0ea5e9"
                            strokeWidth="3"
                            strokeLinecap="round"
                          />
                          <path
                            d="M4 58 C44 26, 82 30, 122 46 C164 64, 204 20, 244 34 C260 40, 270 30, 276 24"
                            pathLength={100}
                            stroke="#ffffff"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeDasharray="16 84"
                            className="animate-ribbon-sheen"
                          />
                        </svg>
                      </div>
                      <div className="mt-1 flex justify-between font-mono text-[10px] text-muted">
                        <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-ink">Lifestyle readiness</p>
                        <p className="mt-1 text-[11px] text-muted">All 4 preventive inputs are fresh &amp; verified.</p>
                        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-semibold text-sky-700">
                          Not a medical diagnosis
                        </span>
                      </div>
                      <div className="relative grid size-24 shrink-0 place-items-center">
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
                        <span className="absolute font-[var(--font-display)] text-base font-bold text-ink">88%</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === "care_desk" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-3 divide-x divide-line border-b border-line pb-4">
                    <div className="pr-4">
                      <p className="text-[11px] text-muted">Assigned citizens</p>
                      <p className="mt-1 font-[var(--font-display)] text-2xl font-bold text-ink">3</p>
                      <p className="text-[10px] text-muted">Explicitly citizen-confirmed</p>
                    </div>
                    <div className="px-4">
                      <p className="text-[11px] text-muted">Regional advisories</p>
                      <p className="mt-1 font-[var(--font-display)] text-2xl font-bold text-sky-700">2</p>
                      <p className="text-[10px] text-muted">Watch &amp; elevated districts</p>
                    </div>
                    <div className="pl-4">
                      <p className="text-[11px] text-muted">Clinical assistant</p>
                      <p className="mt-1 font-[var(--font-display)] text-xl font-bold text-ink">Ready</p>
                      <p className="text-[10px] text-muted">Non-diagnostic follow-up prep</p>
                    </div>
                  </div>
                  <div className="divide-y divide-line">
                    {[
                      { name: "Synthetic Citizen A", area: "Demo District North", level: "Moderate", scopes: "Inputs · Indicators · Follow-ups" },
                      { name: "Synthetic Citizen B", area: "Demo District East", level: "Low", scopes: "Inputs · Indicators" },
                    ].map((row) => (
                      <div key={row.name} className="flex items-center justify-between py-2.5 text-xs">
                        <div>
                          <p className="font-semibold text-ink">{row.name}</p>
                          <p className="text-[11px] text-muted">{row.area} · {row.scopes}</p>
                        </div>
                        <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                          {row.level}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === "clinic_hub" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-3 divide-x divide-line border-b border-line pb-4">
                    <div className="pr-4">
                      <p className="text-[11px] text-muted">Registered staff</p>
                      <p className="mt-1 font-[var(--font-display)] text-2xl font-bold text-ink">2</p>
                      <p className="text-[10px] text-muted">One-time credential onboarding</p>
                    </div>
                    <div className="px-4">
                      <p className="text-[11px] text-muted">CSV batch intake</p>
                      <p className="mt-1 font-[var(--font-display)] text-2xl font-bold text-sky-700">Zero PII</p>
                      <p className="text-[10px] text-muted">Anonymized area counts only</p>
                    </div>
                    <div className="pl-4">
                      <p className="text-[11px] text-muted">Clinic QR code</p>
                      <p className="mt-1 font-mono text-base font-bold text-sky-700">ALBO-DHHC-4821</p>
                      <p className="text-[10px] text-muted">Reception check-in active</p>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="border-l-2 border-sky-500 bg-sky-50/50 px-3.5 py-2.5 text-xs">
                      <p className="font-semibold text-ink">Recent area submissions</p>
                      <p className="mt-1 text-ink-soft">Demo District East · Malaria / vector-borne (+14)</p>
                      <p className="mt-0.5 text-ink-soft">Demo District North · Respiratory / air-quality (+9)</p>
                    </div>
                    <div className="border-l-2 border-sky-300 bg-sky-50/30 px-3.5 py-2.5 text-xs">
                      <p className="font-semibold text-ink">Metadata-only staff activity</p>
                      <p className="mt-1 text-ink-soft">Citizen scanned clinic QR → connected to Nurse A</p>
                      <p className="mt-0.5 text-ink-soft">Dr. Clinician D signed in · 0 PHI exposed</p>
                    </div>
                  </div>
                </div>
              )}

              {tab === "command" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-3 divide-x divide-line border-b border-line pb-4">
                    <div className="pr-4">
                      <p className="text-[11px] text-muted">Organizations</p>
                      <p className="mt-1 font-[var(--font-display)] text-2xl font-bold text-ink">3</p>
                      <p className="text-[10px] text-muted">Verified clinics &amp; hospitals</p>
                    </div>
                    <div className="px-4">
                      <p className="text-[11px] text-muted">Feature switches</p>
                      <p className="mt-1 font-[var(--font-display)] text-2xl font-bold text-sky-700">Live</p>
                      <p className="text-[10px] text-muted">Instant platform kill switches</p>
                    </div>
                    <div className="pl-4">
                      <p className="text-[11px] text-muted">Privacy boundary</p>
                      <p className="mt-1 font-[var(--font-display)] text-base font-bold text-ink">Law N° 058/2021</p>
                      <p className="text-[10px] text-muted">Zero citizen health-record access</p>
                    </div>
                  </div>
                  <div className="divide-y divide-line text-xs">
                    {[
                      { event: "admin.organization.registered", detail: "Demo Hills Health Centre · 1-time official credentials issued", outcome: "allowed" },
                      { event: "admin.health_record_access_attempt", detail: "Blocked by Law N° 058/2021 separation wall", outcome: "denied" },
                    ].map((ev) => (
                      <div key={ev.event} className="flex items-center justify-between py-2.5">
                        <div>
                          <p className="font-mono font-semibold text-ink">{ev.event}</p>
                          <p className="text-[11px] text-muted">{ev.detail}</p>
                        </div>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                            ev.outcome === "allowed" ? "bg-low-bg text-low" : "bg-high-bg text-high",
                          )}
                        >
                          {ev.outcome}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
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
          <Activity className="size-3.5" aria-hidden /> How Albo flows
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
