"use client";

import { cn } from "@/lib/format";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

export type AlertTone = "info" | "success" | "warning" | "error";

const TONE_STYLES: Record<
  AlertTone,
  {
    icon: typeof Info;
    badge: string;
    ring: string;
    role: "status" | "alert";
  }
> = {
  info: {
    icon: Info,
    badge: "bg-accent-50 text-accent-600",
    ring: "border-accent-200/70",
    role: "status",
  },
  success: {
    icon: CheckCircle2,
    badge: "bg-low-bg text-low",
    ring: "border-low/20",
    role: "status",
  },
  warning: {
    icon: TriangleAlert,
    badge: "bg-accent-50 text-accent-600",
    ring: "border-accent-200/80",
    role: "status",
  },
  error: {
    icon: AlertCircle,
    badge: "bg-high-bg text-high",
    ring: "border-high/25",
    role: "alert",
  },
};

export function InlineAlert({
  tone = "info",
  title,
  children,
  action,
  icon,
  onDismiss,
  className,
}: {
  tone?: AlertTone;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}) {
  const style = TONE_STYLES[tone];
  const DefaultIcon = style.icon;

  return (
    <div
      role={style.role}
      className={cn(
        "flex flex-wrap items-start gap-3 rounded-2xl border bg-surface/95 px-4 py-3 text-sm shadow-[var(--shadow-card)] backdrop-blur",
        style.ring,
        className,
      )}
    >
      <span
        className={cn(
          "mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl [&>svg]:size-4",
          style.badge,
        )}
        aria-hidden
      >
        {icon ?? <DefaultIcon />}
      </span>

      <div className="min-w-0 flex-1 py-0.5">
        {title && <p className="font-semibold text-ink">{title}</p>}
        <div className={cn("text-ink-soft", title && "mt-0.5")}>{children}</div>
      </div>

      {(action || onDismiss) && (
        <div className="flex shrink-0 items-center gap-2 self-center">
          {action}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss message"
              className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
