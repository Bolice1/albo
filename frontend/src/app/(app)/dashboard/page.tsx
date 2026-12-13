"use client";

import {
  NotDiagnosisNotice,
  RiskLevelBadge,
  RiskLevelIcon,
  Skeleton,
  SourceLine,
  StateBlock,
} from "@/components/domain";
import { ClinicCheckInDialog } from "@/components/domain/clinic-checkin-dialog";
import { Albo3DCube } from "@/components/ui/albo-3d-cube";
import { InlineAlert } from "@/components/ui/alert";
import { CountUp } from "@/components/ui/count-up";
import { Button, ButtonLink } from "@/components/ui/primitives";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import {
  CadenceIcon,
  CareScheduleIcon,
  HorizonIcon,
  IndicatorIcon,
  LedgerIcon,
  ReadinessIcon,
} from "@/components/ui/section-icons";
import { useToast } from "@/components/ui/toast";
import {
  useActivity,
  useEnvironment,
  useHealthInputs,
  useMe,
  useNotifications,
  useReferrals,
  useRequestRiskAssessment,
  useRiskAssessments,
  useTrends,
} from "@/lib/api/hooks";
import type { ActivityEvent, Referral } from "@/lib/api/types";
import { cn, formatDate, formatUseCaseLabel, freshness, greeting, relativeTime } from "@/lib/format";
import { HEALTH_FIELDS, PRIMARY_FIELD_CODES, fieldLabel, formatInputValue } from "@/lib/health-fields";
import {
  Activity,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudRain,
  HeartPulse,
  MapPin,
  Plus,
  QrCode,
  RefreshCw,
  SmilePlus,
  Thermometer,
  Wind,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

export default function DashboardPage() {
  const { data: me } = useMe();
  const { data: notifications } = useNotifications();
  const recalc = useRequestRiskAssessment();
  const { notify } = useToast();
  const [dismissedNoticeId, setDismissedNoticeId] = useState<string | null>(null);
  const [checkInOpen, setCheckInOpen] = useState(false);

  const actionNotice = notifications?.find(
    (n) => !n.read_at && (n.category === "safety" || n.category === "reminder") && n.id !== dismissedNoticeId,
  );
  const todayLabel = formatDate(new Date().toISOString(), { weekday: "long", day: "numeric", month: "long" });

  function onRecalculate() {
    recalc.mutate(undefined, {
      onSuccess: () =>
        notify({
          tone: "success",
          title: "Indicator refreshed",
          description: "Your latest preventive estimate has been calculated.",
        }),
      onError: (err) =>
        notify({
          tone: "error",
          title: "Could not recalculate",
          description: err.message,
        }),
    });
  }

  return (
    <div className="space-y-8 overflow-x-clip">
      {/* Edgeless Atmospheric Sky-Blue Welcome Hero + 3D Albo Crystal Prism */}
      <section className="relative -mx-4 -mt-4 px-5 pb-4 pt-6 sm:-mx-6 sm:px-8 lg:-mx-8 lg:px-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 68% 85% at 78% 35%, rgba(56, 189, 248, 0.22) 0%, rgba(186, 230, 253, 0.14) 45%, rgba(255, 255, 255, 0) 78%), radial-gradient(ellipse 55% 75% at 18% 20%, rgba(14, 165, 233, 0.11) 0%, rgba(255, 255, 255, 0) 72%)",
          }}
        />
        <div className="relative z-10 mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-sky-700">
              <span className="size-1.5 rounded-full bg-low" aria-hidden />
              Preventive hub · {todayLabel}
            </p>
            <h1 className="mt-2 font-[var(--font-display)] text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {greeting()}, {me?.display_name.split(" ")[0] ?? "there"}!
            </h1>
            <p className="mt-1.5 text-sm text-ink-soft">
              Track your daily preventive habits, monitor local health advisories, and connect to a verified clinic anytime you visit.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Link
                href="/health-inputs?add=1"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-sky-500 px-5 text-sm font-semibold text-white transition-all duration-200 ease-[var(--ease-snappy)] hover:-translate-y-0.5 hover:bg-sky-600 active:scale-[0.97]"
              >
                <Plus className="size-4" aria-hidden /> Add health input
              </Link>
              <Button
                variant="secondary"
                size="md"
                onClick={() => setCheckInOpen(true)}
              >
                <QrCode className="size-4" aria-hidden /> Scan clinic QR
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={onRecalculate}
                disabled={recalc.isPending}
              >
                <RefreshCw className={recalc.isPending ? "animate-spin" : undefined} />
                {recalc.isPending ? "Updating…" : "Recalculate"}
              </Button>
            </div>
          </div>

          <Albo3DCube variant="clinic" className="hidden shrink-0 md:grid" />
        </div>
      </section>

      <ClinicCheckInDialog open={checkInOpen} onClose={() => setCheckInOpen(false)} />

      {actionNotice && (
        <InlineAlert
          tone={actionNotice.category === "safety" ? "error" : "info"}
          icon={<BellRing />}
          title={actionNotice.title}
          action={
            <ButtonLink href="/health-inputs" variant="secondary" size="sm">
              Update
            </ButtonLink>
          }
          onDismiss={() => setDismissedNoticeId(actionNotice.id)}
        >
          {actionNotice.body}
        </InlineAlert>
      )}

      {/* Row 1 (Above the fold): 3D Weekly Activity Graph + Preventive Indicator */}
      <div className="relative">
        <ScrollLine orientation="horizontal" />
        <ScrollLine
          orientation="vertical"
          delayMs={120}
          className="absolute inset-y-0 left-[58.3333%] hidden lg:block"
        />
        <div className="grid lg:grid-cols-12">
          <Reveal variant="left" className="py-6 lg:col-span-7 lg:pr-8">
            <WeeklyActivitySection />
          </Reveal>
          <div className="lg:hidden">
            <ScrollLine orientation="horizontal" />
          </div>
          <Reveal variant="right" delayMs={90} className="py-6 lg:col-span-5 lg:pl-8">
            <RiskSpotlightSection />
          </Reveal>
        </div>
      </div>

      {/* Row 2 (Scroll-revealed): 3D Lifestyle Readiness Torus + Care Calendar */}
      <div className="relative">
        <ScrollLine orientation="horizontal" />
        <ScrollLine
          orientation="vertical"
          delayMs={140}
          className="absolute inset-y-0 left-[58.3333%] hidden lg:block"
        />
        <div className="grid lg:grid-cols-12">
          <Reveal variant="left" className="py-6 lg:col-span-7 lg:pr-8">
            <InputsPulseSection />
          </Reveal>
          <div className="lg:hidden">
            <ScrollLine orientation="horizontal" />
          </div>
          <Reveal variant="right" delayMs={100} className="py-6 lg:col-span-5 lg:pl-8">
            <ReferralsCalendarSection />
          </Reveal>
        </div>
      </div>

      {/* Row 3 (Scroll-revealed): Interactive Activity Ledger + Environment */}
      <div className="relative">
        <ScrollLine orientation="horizontal" />
        <ScrollLine
          orientation="vertical"
          delayMs={140}
          className="absolute inset-y-0 left-[58.3333%] hidden lg:block"
        />
        <div className="grid lg:grid-cols-12">
          <Reveal variant="left" className="py-7 lg:col-span-7 lg:pr-8">
            <ActivityStreamSection />
          </Reveal>
          <div className="lg:hidden">
            <ScrollLine orientation="horizontal" />
          </div>
          <Reveal variant="right" delayMs={100} className="py-7 lg:col-span-5 lg:pl-8">
            <EnvironmentContextSection />
          </Reveal>
        </div>
      </div>
    </div>
  );
}

/* ----------------------- 1. Lifestyle Readiness -------------------------- */

function InputsPulseSection({ className }: { className?: string }) {
  const { data, isLoading } = useHealthInputs();
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [inView, setInView] = useState(false);
  const torusRef = useRef<HTMLDivElement | null>(null);
  const total = PRIMARY_FIELD_CODES.length;

  useEffect(() => {
    const el = torusRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fieldStates = PRIMARY_FIELD_CODES.map((code) => {
    const input = data?.find((i) => i.field_code === code);
    const meta = HEALTH_FIELDS[code];
    const f = input ? freshness(input.observed_at, meta.maxAgeHours) : null;
    const freshPct = f ? Math.max(0, Math.min(100, (f.daysLeft / Math.max(1, meta.maxAgeHours / 24)) * 100)) : 0;
    return {
      code,
      label: fieldLabel(code),
      displayValue: input ? formatInputValue(code, input.value, input.unit) : "Not recorded",
      fresh: Boolean(input && f && !f.isStale),
      stale: Boolean(input && f && f.isStale),
      daysLeft: f?.daysLeft ?? null,
      freshPct,
    };
  });

  const freshCount = fieldStates.filter((s) => s.fresh).length;
  const pct = total ? Math.round((freshCount / total) * 100) : 0;
  const hoveredField = hoveredCode ? fieldStates.find((s) => s.code === hoveredCode) ?? null : null;
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const gap = 15;
  const segLen = Math.max(12, circumference / Math.max(1, total) - gap);

  const nextDue = fieldStates
    .filter((s) => s.daysLeft !== null)
    .sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999))[0];

  return (
    <section className={cn("flex flex-col justify-between", className)}>
      <div className="flex items-center justify-between gap-5">
        <div className="min-w-0 flex-1">
          <h2 className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
            <ReadinessIcon /> Lifestyle readiness
          </h2>

          {isLoading ? (
            <Skeleton className="mt-3 h-12 w-36" />
          ) : (
            <p className="mt-2 font-[var(--font-display)] text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
              <CountUp value={freshCount} />
              <span className="text-xl font-normal text-muted"> / {total} fresh</span>
            </p>
          )}

          <p className="mt-2 text-sm text-ink-soft">
            {freshCount === total
              ? "All approved lifestyle inputs are within their 30-day freshness window."
              : "Keep your lifestyle inputs fresh so Albo can calculate complete indicators."}
          </p>

          {nextDue && (
            <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-sky-700">
              <Clock className="size-3.5 text-sky-500" aria-hidden />
              Next update: {nextDue.label} ({nextDue.stale ? "out of date" : `${nextDue.daysLeft}d left`})
            </p>
          )}
        </div>

        {/* Sculpted 3D Segmented Crystal Torus Gauge (scroll-draw + living orbit + interactive arcs) */}
        <div ref={torusRef} className="relative grid size-32 shrink-0 place-items-center">
          <svg
            viewBox="0 0 116 116"
            className="size-full overflow-visible"
            role="img"
            aria-label={`Lifestyle readiness ${pct}% fresh (${freshCount} of ${total} inputs)`}
          >
            <defs>
              <linearGradient id="torus3dLit" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#7dd3fc" />
                <stop offset="48%" stopColor="#0ea5e9" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
              <linearGradient id="torus3dDepth" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0284c7" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#0369a1" stopOpacity="0.12" />
              </linearGradient>
              <linearGradient id="torusOrbitSheen" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="50%" stopColor="#e0f2fe" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <filter id="torusGlow" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>

            {/* Soft 3D cast reflection underneath the floating torus */}
            <ellipse cx="58" cy="106" rx="28" ry="4.5" fill="#0ea5e9" fillOpacity="0.15" filter="url(#torusGlow)" />

            <g className="animate-ribbon-breathe">
              {/* Extruded 3D back depth ring (shifted slightly down-right) */}
              <g transform="translate(60, 60) rotate(-90)">
                {fieldStates.map((s, idx) => {
                  const drawn = inView ? segLen : 0.01;
                  return (
                    <circle
                      key={`depth-${s.code}`}
                      r={radius}
                      fill="none"
                      stroke={s.fresh ? "url(#torus3dDepth)" : "#dbeafe"}
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={`${drawn} ${circumference - drawn}`}
                      strokeDashoffset={-idx * (circumference / total) - gap / 2}
                      style={{ transitionDelay: `${idx * 110}ms` }}
                      className="transition-[stroke-dasharray] duration-700 ease-[var(--ease-snappy)]"
                    />
                  );
                })}
              </g>

              {/* Front luminous 3D crystal segments + specular sheen */}
              <g transform="translate(57, 56) rotate(-90)">
                {fieldStates.map((s, idx) => {
                  const isHovered = hoveredCode === s.code;
                  const dimmed = hoveredCode !== null && !isHovered;
                  const drawn = inView ? segLen : 0.01;
                  const sheenLen = Math.max(6, drawn - 12);
                  return (
                    <g
                      key={s.code}
                      onMouseEnter={() => setHoveredCode(s.code)}
                      onMouseLeave={() => setHoveredCode(null)}
                      className="cursor-pointer"
                    >
                      <circle
                        r={radius}
                        fill="none"
                        stroke={s.fresh ? "url(#torus3dLit)" : "#e8f2fc"}
                        strokeWidth={isHovered ? 11.5 : 9}
                        strokeLinecap="round"
                        strokeOpacity={dimmed ? 0.45 : 1}
                        strokeDasharray={`${drawn} ${circumference - drawn}`}
                        strokeDashoffset={-idx * (circumference / total) - gap / 2}
                        style={{ transitionDelay: inView ? `${idx * 110}ms` : "0ms" }}
                        className="transition-all duration-500 ease-[var(--ease-snappy)]"
                      />
                      {s.fresh && (
                        <circle
                          r={radius}
                          fill="none"
                          stroke="#ffffff"
                          strokeOpacity={dimmed ? 0.25 : 0.6}
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeDasharray={`${sheenLen} ${circumference - sheenLen}`}
                          strokeDashoffset={-idx * (circumference / total) - gap / 2 - 5}
                          style={{ transitionDelay: inView ? `${idx * 110}ms` : "0ms" }}
                          className="pointer-events-none transition-all duration-500 ease-[var(--ease-snappy)]"
                        />
                      )}
                    </g>
                  );
                })}

                {/* Continuous orbiting light glint along the crystal torus */}
                {inView && (
                  <circle
                    r={radius}
                    fill="none"
                    stroke="url(#torusOrbitSheen)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={`28 ${circumference - 28}`}
                    className="animate-torus-orbit pointer-events-none"
                  />
                )}
              </g>
            </g>
          </svg>

          <div className="pointer-events-none absolute -translate-y-0.5 text-center transition-all duration-200">
            {hoveredField ? (
              <>
                <span className="block max-w-[74px] truncate text-[11px] font-semibold text-ink">
                  {hoveredField.label.split(" ")[0]}
                </span>
                <span
                  className={cn(
                    "mt-0.5 block text-[10px] font-semibold",
                    hoveredField.fresh ? "text-sky-600" : "text-muted",
                  )}
                >
                  {hoveredField.fresh ? "Fresh" : "Due"}
                </span>
              </>
            ) : (
              <>
                <span className="font-[var(--font-display)] text-2xl font-bold text-ink">
                  <CountUp value={inView ? pct : 0} />%
                </span>
                <span className="block text-[10px] font-medium text-muted">Fresh</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Flat 2x2 interactive habit telemetry grid */}
      <div className="mt-6 grid gap-x-8 gap-y-3 border-t border-line pt-4 sm:grid-cols-2">
        {fieldStates.map((s) => (
          <Link
            key={s.code}
            href="/health-inputs"
            onMouseEnter={() => setHoveredCode(s.code)}
            onMouseLeave={() => setHoveredCode(null)}
            className="group block py-1.5 transition-colors"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink group-hover:text-sky-600">
                {s.fresh ? (
                  <CheckCircle2 className="size-3.5 text-low" aria-hidden />
                ) : (
                  <Clock className="size-3.5 text-sky-500" aria-hidden />
                )}
                {s.label}
              </span>
              <span className={cn("font-mono text-[11px] tabular-nums", s.fresh ? "text-ink-soft" : "font-semibold text-sky-600")}>
                {s.fresh ? s.displayValue : "Update →"}
              </span>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-sky-100/80" aria-hidden>
              <div
                style={{ width: `${s.fresh ? Math.max(12, s.freshPct) : 0}%` }}
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-sky-600 transition-all duration-500 ease-[var(--ease-snappy)]"
              />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ---------------------- 2. Preventive Indicator -------------------------- */

function RiskSpotlightSection({ className }: { className?: string }) {
  const { data, isLoading, isError } = useRiskAssessments();
  const latest = useMemo(() => {
    const seen = new Set<string>();
    return (data ?? []).filter((a) => (seen.has(a.use_case) ? false : (seen.add(a.use_case), true)));
  }, [data]);
  const primary = latest[0];

  return (
    <section className={cn("flex flex-col justify-between", className)}>
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
            <IndicatorIcon /> Preventive indicator
          </h2>
          <Link
            href="/risk"
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink-soft transition-colors hover:text-sky-600"
          >
            History <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>

        {isLoading && <Skeleton className="mt-4 h-36" />}
        {isError && (
          <StateBlock kind="error" title="Indicators unavailable" description="Please try again shortly." className="py-6" />
        )}
        {!isLoading && !isError && !primary && (
          <StateBlock
            kind="empty"
            title="No current indicator available"
            description="Add your health inputs so Albo can calculate a preventive indicator. No indicator does not mean no risk."
            className="py-6"
          />
        )}

        {primary && (
          <div className="mt-4">
            <div className="flex items-center gap-3">
              <RiskLevelIcon assessment={primary} />
              <div>
                <h2 className="text-base font-semibold text-ink">{formatUseCaseLabel(primary.use_case)}</h2>
                <p className="text-xs text-muted">
                  Calculated {relativeTime(primary.calculated_at)} · {primary.rule_model_version}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-l-2 border-sky-500 pl-3.5">
              <RiskLevelBadge assessment={primary} />
              <Link
                href={`/risk/${primary.id}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
              >
                Inspect factors <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            </div>

            {primary.contributing_factors[0] && (
              <p className="mt-3.5 text-xs leading-relaxed text-ink-soft">
                <span className="font-semibold text-ink">Top factor:</span>{" "}
                {primary.contributing_factors[0].label}
              </p>
            )}
          </div>
        )}
      </div>

      <NotDiagnosisNotice compact className="mt-5" />
    </section>
  );
}

/* ---------------- 3. Smooth Area / Line Weekly Graph --------------------- */

function buildSmoothPath(pts: { x: number; y: number }[]) {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function WeeklyActivitySection({ className }: { className?: string }) {
  const { data, isLoading, isError } = useTrends();
  const series = data?.find((s) => s.field_code === "physical_activity_minutes_per_week");
  const todayKey = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [userInteracting, setUserInteracting] = useState(false);

  const points = useMemo(() => series?.points ?? [], [series?.points]);
  const maxVal = Math.max(30, ...points.map((p) => p.value ?? 0));

  // Gently tour across days when idle so the graph readout stays visibly alive; pauses on hover/click
  useEffect(() => {
    if (userInteracting || points.length < 2) return;
    const id = setInterval(() => {
      setSelectedDate((prev) => {
        const idx = points.findIndex((p) => p.date === prev);
        const nextIdx = idx < 0 ? 0 : (idx + 1) % points.length;
        return points[nextIdx]?.date ?? null;
      });
    }, 3000);
    return () => clearInterval(id);
  }, [userInteracting, points]);

  const activePoint =
    points.find((p) => p.date === selectedDate) ??
    points.find((p) => p.date === todayKey) ??
    points[points.length - 1];

  const totalMinutes = points.reduce((sum, p) => sum + (p.value ?? 0), 0);

  const W = 560;
  const H = 148;
  const padX = 24;
  const padTop = 18;
  const padBottom = 14;
  const plotH = H - padTop - padBottom;
  const stepX = points.length > 1 ? (W - padX * 2) / (points.length - 1) : 0;

  const coords = points.map((p, idx) => {
    const x = padX + idx * stepX;
    const y = p.value === null ? padTop + plotH : padTop + plotH - (p.value / maxVal) * plotH;
    return { ...p, x, y };
  });

  const segments: { x: number; y: number }[][] = [];
  let current: { x: number; y: number }[] = [];
  for (const c of coords) {
    if (c.value === null) {
      if (current.length) segments.push(current);
      current = [];
    } else {
      current.push({ x: c.x, y: c.y });
    }
  }
  if (current.length) segments.push(current);

  const activeCoord = coords.find((c) => c.date === activePoint?.date);

  return (
    <section className={className}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
            <CadenceIcon /> Weekly activity
          </h2>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <p className="font-[var(--font-display)] text-2xl font-bold text-ink">
              {activePoint?.value !== null && activePoint?.value !== undefined ? (
                <>
                  <CountUp value={activePoint.value} durationMs={320} /> min
                </>
              ) : (
                "No entry"
              )}
            </p>
            <span className="text-xs text-muted">
              {activePoint
                ? formatDate(activePoint.date, { weekday: "short", day: "numeric", month: "short" })
                : "Self-reported"}
            </span>
          </div>
        </div>

        <div className="text-right">
          <p className="text-xs font-medium text-sky-700">
            7-day total: <span className="font-semibold"><CountUp value={totalMinutes} /> min</span>
          </p>
          <p className="text-[11px] text-muted">Pace guide: 150 min/wk</p>
        </div>
      </div>

      {isLoading && <Skeleton className="mt-5 h-36" />}
      {isError && <StateBlock kind="unavailable" title="Trend unavailable" className="py-6" />}

      {series && coords.length > 0 && (
        <div
          className="animate-chart-rise mt-4"
          onMouseEnter={() => setUserInteracting(true)}
          onMouseLeave={() => setUserInteracting(false)}
        >
          <svg
            viewBox={`0 0 ${W} ${H + 22}`}
            className="h-44 w-full overflow-visible"
            role="img"
            aria-label="3D sculpted active minutes ribbon over the last 7 days"
          >
            <defs>
              {/* 3D front ribbon glossy gradient */}
              <linearGradient id="ribbonFront" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.65" />
                <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.04" />
              </linearGradient>
              {/* 3D extruded back depth ribbon */}
              <linearGradient id="ribbonBack" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0284c7" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.02" />
              </linearGradient>
              {/* 3D top-edge specular ribbon */}
              <linearGradient id="ribbonTopEdge" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="50%" stopColor="#0ea5e9" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
              {/* Sweeping 3D liquid-light reflection across the entire 3D surface */}
              <linearGradient id="ribbonSurfaceWave" x1="-60%" y1="0%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="50%" stopColor="#e0f2fe" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                <animate attributeName="x1" values="-60%;120%" dur="2.1s" repeatCount="indefinite" />
                <animate attributeName="x2" values="0%;180%" dur="2.1s" repeatCount="indefinite" />
              </linearGradient>
              {/* 3D floor plane gradient */}
              <linearGradient id="floorPlane" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <filter id="floorShadow" x="-10%" y="-20%" width="120%" height="160%">
                <feGaussianBlur stdDeviation="5" />
              </filter>
            </defs>

            {/* Perspective 3D isometric floor plane (no lines) */}
            <polygon
              points={`${padX + 14},${padTop + plotH - 8} ${W - padX + 14},${padTop + plotH - 8} ${W - padX - 4},${padTop + plotH + 14} ${padX - 4},${padTop + plotH + 14}`}
              fill="url(#floorPlane)"
            />

            {/* Pure 3D Extruded Sculpted Glass Ribbon Segments */}
            {segments.map((seg, i) => {
              const frontLine = buildSmoothPath(seg);
              const backSeg = seg.map((p) => ({ x: p.x + 12, y: p.y - 9 }));
              const backLine = buildSmoothPath(backSeg);
              const first = seg[0];
              const last = seg[seg.length - 1];
              const bFirst = backSeg[0];
              const bLast = backSeg[backSeg.length - 1];

              const backArea =
                seg.length > 1
                  ? `${backLine} L ${bLast.x} ${padTop + plotH - 8} L ${bFirst.x} ${padTop + plotH - 8} Z`
                  : "";
              const frontArea =
                seg.length > 1
                  ? `${frontLine} L ${last.x} ${padTop + plotH + 4} L ${first.x} ${padTop + plotH + 4} Z`
                  : "";
              const reversedBack = [...backSeg].reverse();
              const roofPath =
                seg.length > 1
                  ? `${frontLine} L ${bLast.x} ${bLast.y} ${buildSmoothPath(reversedBack).replace(/^M/, "L")} Z`
                  : "";

              return (
                <g key={i}>
                  {seg.length > 1 && (
                    <ellipse
                      cx={(first.x + last.x) / 2}
                      cy={padTop + plotH + 6}
                      rx={Math.max(24, (last.x - first.x) / 2)}
                      ry="6"
                      fill="#0ea5e9"
                      fillOpacity="0.16"
                      filter="url(#floorShadow)"
                    />
                  )}
                  <g className="animate-ribbon-breathe" style={{ animationDelay: `${i * 0.85}s` }}>
                    {backArea && <path d={backArea} fill="url(#ribbonBack)" />}
                    {roofPath && <path d={roofPath} fill="#7dd3fc" fillOpacity="0.48" />}
                    {roofPath && <path d={roofPath} fill="url(#ribbonSurfaceWave)" />}
                    {frontArea && <path d={frontArea} fill="url(#ribbonFront)" />}
                    {frontArea && <path d={frontArea} fill="url(#ribbonSurfaceWave)" />}
                    {seg.length > 1 && (
                      <>
                        {/* Back 3D ridge sheen */}
                        <path
                          d={backLine}
                          fill="none"
                          stroke="#bae6fd"
                          strokeWidth="1.5"
                          strokeOpacity="0.7"
                          strokeLinecap="round"
                          pathLength={100}
                          strokeDasharray="24 76"
                          style={{ animationDelay: `${i * 0.6}s` }}
                          className="animate-ribbon-sheen"
                        />
                        {/* Front 3D crest */}
                        <path
                          d={frontLine}
                          fill="none"
                          stroke="url(#ribbonTopEdge)"
                          strokeWidth="2.75"
                          strokeLinecap="round"
                        />
                        {/* Proportional luminous sheen gliding across every 3D segment (left & right) */}
                        <path
                          d={frontLine}
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2.1"
                          strokeOpacity="0.9"
                          strokeLinecap="round"
                          pathLength={100}
                          strokeDasharray="26 74"
                          style={{ animationDelay: `${i * 0.6}s` }}
                          className="animate-ribbon-sheen"
                        />
                      </>
                    )}
                  </g>
                </g>
              );
            })}

            {/* Invisible interactive hover zones (no visible points or lines) */}
            {coords.map((c) => (
              <rect
                key={c.date}
                x={c.x - 28}
                y={0}
                width={56}
                height={H + 18}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setSelectedDate(c.date)}
                onClick={() => setSelectedDate(c.date)}
              />
            ))}
          </svg>

          <div className="mt-1 grid grid-cols-7 text-center">
            {coords.map((c) => {
              const isToday = c.date === todayKey;
              const isSelected = activeCoord?.date === c.date;
              const day = new Intl.DateTimeFormat("en-GB", { weekday: "short" }).format(new Date(c.date));
              return (
                <button
                  key={c.date}
                  type="button"
                  onClick={() => setSelectedDate(c.date)}
                  onMouseEnter={() => setSelectedDate(c.date)}
                  className={cn(
                    "rounded-full py-0.5 text-[11px] transition-colors",
                    isSelected ? "font-semibold text-sky-600" : isToday ? "font-semibold text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  {day}
                  <span className="sr-only">
                    {c.value === null ? " no data" : ` ${c.value} minutes`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

/* --------------------- 4. Referrals & Care Calendar ---------------------- */

const REFERRAL_STATUS: Record<Referral["status"], string> = {
  requested: "Requested",
  acknowledged: "Acknowledged",
  accepted: "Accepted",
  declined: "Declined",
  completed: "Completed",
  cancelled: "Cancelled",
};

function ReferralsCalendarSection({ className }: { className?: string }) {
  const { data, isLoading } = useReferrals();
  const [offset, setOffset] = useState(0);
  const days = useMemo(() => {
    const start = new Date();
    start.setDate(start.getDate() - 3 + offset * 7);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [offset]);
  const today = new Date().toDateString();
  const upcoming = data?.filter((r) => r.status !== "cancelled" && r.status !== "completed" && r.status !== "declined") ?? [];

  return (
    <section className={cn("flex flex-col", className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
          <CareScheduleIcon /> Care &amp; visits
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => setOffset((o) => o - 1)}
            className="grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-sky-50 hover:text-ink"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Next week"
            onClick={() => setOffset((o) => o + 1)}
            className="grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-sky-50 hover:text-ink"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <ol className="my-4 grid grid-cols-7 text-center">
        {days.map((d) => {
          const isToday = d.toDateString() === today;
          const hasItem = upcoming.some(
            (r) => r.preferred_date && new Date(r.preferred_date).toDateString() === d.toDateString(),
          );
          return (
            <li key={d.toISOString()} className="flex flex-col items-center gap-1">
              <span className="text-[11px] text-muted">
                {new Intl.DateTimeFormat("en-GB", { weekday: "short" }).format(d).slice(0, 2)}
              </span>
              <span
                className={cn(
                  "relative grid size-9 place-items-center rounded-full text-sm transition-colors",
                  isToday ? "bg-sky-500 font-semibold text-white" : "text-ink",
                )}
                aria-current={isToday ? "date" : undefined}
              >
                {d.getDate()}
                {hasItem && (
                  <span
                    className={cn("absolute -bottom-1 size-1.5 rounded-full", isToday ? "bg-sky-600" : "bg-sky-500")}
                    aria-label="Planned visit"
                  />
                )}
              </span>
            </li>
          );
        })}
      </ol>

      {isLoading && <Skeleton className="h-32" />}
      {!isLoading && upcoming.length === 0 && (
        <StateBlock
          kind="empty"
          title="No upcoming visits"
          description="Search verified facilities whenever you want preventive care."
          action={<ButtonLink href="/care" variant="secondary" size="sm">Find care</ButtonLink>}
          className="py-5"
        />
      )}

      <ul className="divide-y divide-line">
        {upcoming.slice(0, 2).map((r) => (
          <li key={r.id} className="flex items-center gap-3 py-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sky-50 text-sky-600">
              <MapPin className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{r.reason_category}</p>
              <p className="truncate text-xs text-muted">
                {r.facility_name}
                {r.preferred_date && ` · ${formatDate(r.preferred_date, { day: "numeric", month: "short" })}`}
              </p>
            </div>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700">
              {REFERRAL_STATUS[r.status]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* --------------------- 5. Interactive Activity Ledger -------------------- */

const OUTCOME_STYLE: Record<NonNullable<ActivityEvent["outcome"]>, { label: string; pill: string }> = {
  done: { label: "Done", pill: "bg-low-bg/70 text-low" },
  pending: { label: "Pending", pill: "bg-sky-50 text-sky-700" },
  limited: { label: "Update now", pill: "bg-sky-500 text-white" },
};

const KIND_META: Record<
  ActivityEvent["kind"],
  { icon: typeof Activity; href: string; badge: string }
> = {
  health_input: { icon: HeartPulse, href: "/health-inputs", badge: "bg-sky-50 text-sky-600" },
  risk_assessment: { icon: Activity, href: "/risk", badge: "bg-sky-50 text-sky-600" },
  check_in: { icon: SmilePlus, href: "/check-ins", badge: "bg-sky-50 text-sky-600" },
  notification: { icon: BellRing, href: "/notifications", badge: "bg-surface-muted text-ink-soft" },
  referral: { icon: MapPin, href: "/referrals", badge: "bg-sky-50 text-sky-600" },
};

function ActivityStreamSection({ className }: { className?: string }) {
  const { data, isLoading } = useActivity();
  const [filter, setFilter] = useState<"all" | "done" | "action">("all");

  const filtered = (data ?? []).filter((e) => {
    if (filter === "done") return e.outcome === "done";
    if (filter === "action") return e.outcome === "pending" || e.outcome === "limited";
    return true;
  });

  return (
    <section className={className}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
          <LedgerIcon /> Recent activity
        </h2>
        <div className="inline-flex items-center gap-1 text-xs" role="group" aria-label="Filter activity">
          {(
            [
              { id: "all", label: "All" },
              { id: "action", label: "Needs action" },
              { id: "done", label: "Done" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={cn(
                "rounded-full px-2.5 py-1 font-medium transition-colors",
                filter === f.id
                  ? "bg-sky-500 text-white"
                  : "text-muted hover:bg-sky-50 hover:text-ink",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <Skeleton className="mt-4 h-40" />}
      {!isLoading && filtered.length === 0 && (
        <p className="mt-6 text-sm text-muted">No matching activity for this filter.</p>
      )}
      {filtered.length > 0 && (
        <ol key={filter} className="animate-panel-enter mt-4 divide-y divide-line">
          {filtered.map((e) => {
            const outcome = e.outcome ? OUTCOME_STYLE[e.outcome] : null;
            const meta = KIND_META[e.kind];
            const Icon = meta.icon;
            const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(e.at));

            return (
              <li key={e.id}>
                <Link
                  href={meta.href}
                  className="group -mx-2 flex items-center gap-3.5 rounded-xl px-2 py-3 transition-colors hover:bg-sky-50/70"
                >
                  <span className="w-11 shrink-0 font-mono text-xs text-muted tabular-nums">{time}</span>
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", meta.badge)}>
                    <Icon className="size-3.5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{e.label}</p>
                    <p className="truncate text-xs text-muted">{e.detail}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {outcome && (
                      <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", outcome.pill)}>
                        {outcome.label}
                      </span>
                    )}
                    <ArrowUpRight
                      className="size-3.5 text-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-sky-600 group-hover:opacity-100"
                      aria-hidden
                    />
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/* ---------------------- 6. Environmental Context ------------------------- */

function envVisual(metric: string, value: number) {
  const m = metric.toLowerCase();
  if (m.includes("pm") || m.includes("air") || m.includes("aqi")) {
    return { icon: Wind, pct: Math.min(100, Math.max(8, (value / 50) * 100)), band: value <= 25 ? "Clean" : "Moderate" };
  }
  if (m.includes("temp")) {
    return { icon: Thermometer, pct: Math.min(100, Math.max(10, (value / 40) * 100)), band: value <= 28 ? "Mild" : "Warm" };
  }
  return { icon: CloudRain, pct: Math.min(100, Math.max(8, (value / 25) * 100)), band: value <= 10 ? "Light" : "Heavy" };
}

function EnvironmentContextSection({ className }: { className?: string }) {
  const { data, isLoading, error } = useEnvironment();
  const area = data?.[0]?.area_label ?? "Area-level";

  return (
    <section className={className}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-ink">
          <HorizonIcon /> Environment
        </h2>
        <span className="inline-flex items-center gap-1 text-xs text-muted">
          <MapPin className="size-3 text-sky-500" aria-hidden /> {area}
        </span>
      </div>

      {isLoading && <Skeleton className="mt-4 h-36" />}
      {error && (
        <StateBlock
          kind="unauthorized"
          title="Environmental context is off"
          description="Turn on “Show environmental context” in Consent & privacy to see area-level weather and air quality."
          action={<ButtonLink href="/settings/consent" variant="secondary" size="sm">Manage consent</ButtonLink>}
          className="py-6"
        />
      )}

      {data && (
        <ul className="mt-4 divide-y divide-line">
          {data.map((o) => {
            const stale = Date.now() - new Date(o.observed_at).getTime() > 24 * 3_600_000;
            const vis = envVisual(o.metric, o.value);
            const Icon = vis.icon;
            return (
              <li key={o.id} className="py-4 first:pt-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sky-50 text-sky-600">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-ink">{o.label}</p>
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                          {vis.band}
                        </span>
                      </div>
                      <SourceLine source={o.source} at={o.observed_at} />
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-ink">
                      <CountUp value={o.value} />
                      <span className="ml-0.5 text-xs font-normal text-muted">{o.unit}</span>
                    </p>
                    {stale && (
                      <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-muted">
                        <Clock className="size-2.5" aria-hidden /> Stale
                      </span>
                    )}
                  </div>
                </div>

                {/* Flat inline visual scale bar */}
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-sky-100/80" aria-hidden>
                  <div
                    style={{ width: `${vis.pct}%` }}
                    className={cn(
                      "h-full rounded-full transition-all duration-700 ease-[var(--ease-snappy)]",
                      stale ? "bg-muted/40" : "bg-gradient-to-r from-sky-400 to-sky-600",
                    )}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
