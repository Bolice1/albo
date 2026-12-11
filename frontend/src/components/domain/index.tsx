import { cn, freshness, relativeTime } from "@/lib/format";
import type { RiskAssessment, RiskLevel, RiskStatus } from "@/lib/api/types";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  CircleDashed,
  Clock,
  Gauge,
  Info,
  Loader2,
  Lock,
  ShieldAlert,
  WifiOff,
} from "lucide-react";

/* ----------------------------- Risk level badge ---------------------------- */

interface LevelPresentation {
  label: string;
  className: string;
  iconClass: string;
  barClass: string;
  bars: 0 | 1 | 2 | 3;
  icon: React.ComponentType<{ className?: string }>;
}

/**
 * Maps a risk result to its visual presentation. A `limited` or `failed`
 * result is NEVER shown as low risk (ADR-003, ADR-014) and always uses neutral
 * styling. Colour is always paired with an icon and a text label (NFR-011).
 */
export function riskPresentation(status: RiskStatus, level: RiskLevel | null): LevelPresentation {
  if (status === "limited") {
    return {
      label: "Limited information",
      className: "border border-line bg-surface-muted text-neutral",
      iconClass: "border border-line bg-surface-muted text-neutral",
      barClass: "bg-neutral",
      bars: 0,
      icon: CircleDashed,
    };
  }
  if (status === "failed" || level === null) {
    return {
      label: "Unavailable",
      className: "border border-line bg-surface-muted text-neutral",
      iconClass: "border border-line bg-surface-muted text-neutral",
      barClass: "bg-neutral",
      bars: 0,
      icon: AlertCircle,
    };
  }
  switch (level) {
    case "high":
      return {
        label: "Elevated indicator",
        className: "border border-high/25 bg-white text-high",
        iconClass: "border border-high/25 bg-high-bg/60 text-high",
        barClass: "bg-high",
        bars: 3,
        icon: Activity,
      };
    case "moderate":
      return {
        label: "Moderate indicator",
        className: "border border-sky-200 bg-sky-50/70 text-sky-800",
        iconClass: "border border-sky-200 bg-sky-50 text-sky-600",
        barClass: "bg-sky-500",
        bars: 2,
        icon: Gauge,
      };
    case "low":
      return {
        label: "Low indicator",
        className: "border border-low/25 bg-white text-low",
        iconClass: "border border-low/25 bg-low-bg/70 text-low",
        barClass: "bg-low",
        bars: 1,
        icon: CheckCircle2,
      };
  }
}

export function RiskLevelBadge({ assessment, className }: { assessment: Pick<RiskAssessment, "status" | "level">; className?: string }) {
  const p = riskPresentation(assessment.status, assessment.level);
  const Icon = p.icon;
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold", p.className, className)}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span>{p.label}</span>
      <span className="ml-0.5 inline-flex items-end gap-0.5" aria-hidden>
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={cn(
              "w-1 rounded-full",
              step === 1 ? "h-1.5" : step === 2 ? "h-2.5" : "h-3.5",
              step <= p.bars ? p.barClass : "bg-line",
            )}
          />
        ))}
      </span>
    </span>
  );
}

export function RiskLevelIcon({ assessment }: { assessment: Pick<RiskAssessment, "status" | "level"> }) {
  const p = riskPresentation(assessment.status, assessment.level);
  const Icon = p.icon;
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", p.iconClass)}>
      <Icon className="size-4" aria-hidden />
      <span className="sr-only">{p.label}</span>
    </span>
  );
}

/* ---------------------------- Not-a-diagnosis note ------------------------- */

export function NotDiagnosisNotice({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <p className={cn("flex items-start gap-2 rounded-xl bg-accent-50 px-3 py-2.5 text-xs text-ink-soft", className)}>
      <Info className="mt-0.5 size-3.5 shrink-0 text-accent-600" aria-hidden />
      {compact
        ? "Preventive indicator, not a diagnosis."
        : "Albo indicators are preventive estimates based on the information available. They are not a diagnosis and do not replace a qualified health worker."}
    </p>
  );
}

/* ------------------------------- Freshness tag ----------------------------- */

export function FreshnessTag({ observedAt, maxAgeHours }: { observedAt: string; maxAgeHours: number }) {
  const f = freshness(observedAt, maxAgeHours);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[11px] font-medium",
        f.isStale ? "text-moderate" : "text-muted",
      )}
    >
      <Clock className="size-3" aria-hidden />
      {f.isStale ? "Out of date" : `${f.daysLeft} days left`}
    </span>
  );
}

export function SourceLine({ source, at }: { source: string; at: string }) {
  return (
    <p className="text-[11px] text-muted">
      Source: {source} · updated {relativeTime(at)}
    </p>
  );
}

/* ------------------------------ Reusable states ---------------------------- */

type StateKind = "loading" | "empty" | "error" | "unavailable" | "unauthorized" | "offline" | "limited";

const STATE_ICON: Record<StateKind, React.ComponentType<{ className?: string }>> = {
  loading: Loader2,
  empty: CircleDashed,
  error: AlertCircle,
  unavailable: WifiOff,
  unauthorized: Lock,
  offline: WifiOff,
  limited: ShieldAlert,
};

/** Implements UI_UX §14 reusable interface states. */
export function StateBlock({
  kind,
  title,
  description,
  action,
  className,
}: {
  kind: StateKind;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  const Icon = STATE_ICON[kind];
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      aria-live="polite"
      className={cn("flex flex-col items-center justify-center gap-2 rounded-2xl px-4 py-8 text-center", className)}
    >
      <Icon className={cn("size-6 text-muted", kind === "loading" && "animate-spin")} aria-hidden />
      <p className="text-sm font-medium text-ink">{title}</p>
      {description && <p className="max-w-sm text-xs text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-shimmer rounded-xl", className)} aria-hidden />;
}

/* -------------------------------- Page header ------------------------------ */

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/* --------------------------------- Stat card ------------------------------- */

export function StatCard({
  icon,
  label,
  value,
  foot,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  foot?: React.ReactNode;
}) {
  return (
    <div className="border-t-2 border-sky-200 pt-4 pb-2 transition-colors hover:border-sky-500">
      <p className="flex items-center gap-2 text-xs font-medium text-muted [&>svg]:size-4">
        {icon}
        {label}
      </p>
      <div className="mt-2.5 flex items-end justify-between gap-2">
        <span className="font-[var(--font-display)] text-3xl font-semibold tracking-tight text-ink">{value}</span>
        {foot && <span className="pb-1 text-xs text-muted">{foot}</span>}
      </div>
    </div>
  );
}
