"use client";

import { cn } from "@/lib/format";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type ToastTone = "success" | "info" | "warning" | "error";

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  durationMs?: number;
  action?: { label: string; href: string };
}

interface ToastItem extends Required<Pick<ToastInput, "title" | "tone">> {
  id: string;
  description?: string;
  action?: { label: string; href: string };
}

interface ToastContextValue {
  notify: (input: ToastInput) => string;
  dismiss: (id: string) => void;
}

const NOOP_CONTEXT: ToastContextValue = {
  notify: () => "",
  dismiss: () => {},
};

const ToastContext = createContext<ToastContextValue>(NOOP_CONTEXT);

const TONE_META: Record<
  ToastTone,
  { icon: typeof Info; badge: string; accent: string; role: "status" | "alert" }
> = {
  success: {
    icon: CheckCircle2,
    badge: "bg-low-bg text-low",
    accent: "bg-low",
    role: "status",
  },
  info: {
    icon: Info,
    badge: "bg-accent-50 text-accent-600",
    accent: "bg-accent-500",
    role: "status",
  },
  warning: {
    icon: TriangleAlert,
    badge: "bg-accent-50 text-accent-600",
    accent: "bg-accent-500",
    role: "status",
  },
  error: {
    icon: AlertCircle,
    badge: "bg-high-bg text-high",
    accent: "bg-high",
    role: "alert",
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    const t = timers.current.get(id);
    if (t) {
      clearTimeout(t);
      timers.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    ({ title, description, tone = "info", durationMs = 4200, action }: ToastInput) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone, action }]);
      if (durationMs > 0) {
        const timer = setTimeout(() => dismiss(id), durationMs);
        timers.current.set(id, timer);
      }
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      activeTimers.forEach((timer) => clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ notify, dismiss }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2.5 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-full sm:max-w-sm"
      >
        {toasts.map((toast) => {
          const meta = TONE_META[toast.tone];
          const Icon = meta.icon;
          return (
            <div
              key={toast.id}
              role={meta.role}
              className="animate-toast-in pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-2xl border border-line bg-surface/95 p-3.5 shadow-[var(--shadow-pop)] backdrop-blur-md"
            >
              <span
                className={cn("absolute inset-y-0 left-0 w-1", meta.accent)}
                aria-hidden
              />
              <span
                className={cn(
                  "ml-1 mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl",
                  meta.badge,
                )}
                aria-hidden
              >
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-ink-soft">{toast.description}</p>
                )}
                {toast.action && (
                  <Link
                    href={toast.action.href}
                    onClick={() => dismiss(toast.id)}
                    className="mt-1.5 inline-block text-xs font-medium text-accent-600 underline-offset-4 hover:underline"
                  >
                    {toast.action.label}
                  </Link>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Close notification"
                className="grid size-7 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
