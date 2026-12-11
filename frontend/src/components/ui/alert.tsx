"use client";

import { cn } from "@/lib/format";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

export type AlertTone = "info" | "success" | "warning" | "error";

const TONE_STYLES: Record<
  AlertTone,
  {
    icon: typeof Info;
    iconColor: string;
    bar: string;
    role: "status" | "alert";
  }
> = {
  info: {
    icon: Info,
    iconColor: "text-sky-600",
    bar: "border-l-sky-500 bg-sky-50/60",
    role: "status",
  },
  success: {
    icon: CheckCircle2,
    iconColor: "text-low",
    bar: "border-l-low bg-low-bg/50",
    role: "status",
  },
  warning: {
    icon: TriangleAlert,
    iconColor: "text-sky-600",
    bar: "border-l-sky-500 bg-sky-50/60",
    role: "status",
  },
  error: {
    icon: AlertCircle,
    iconColor: "text-high",
    bar: "border-l-high bg-high-bg/50",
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
        "flex flex-wrap items-center gap-3 rounded-r-xl border-l-[3px] px-4 py-3 text-sm",
        style.bar,
        className,
      )}
    >
      <span className={cn("shrink-0 [&>svg]:size-4", style.iconColor)} aria-hidden>
        {icon ?? <DefaultIcon />}
      </span>

      <div className="min-w-0 flex-1">
        {title && <span className="mr-2 font-semibold text-ink">{title}</span>}
        <span className="text-ink-soft">{children}</span>
      </div>

      {(action || onDismiss) && (
        <div className="flex shrink-0 items-center gap-2">
          {action}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss message"
              className="grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-white/80 hover:text-ink"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
