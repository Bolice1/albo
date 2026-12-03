"use client";

import { inputClass } from "@/components/ui/primitives";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/auth";
import { cn } from "@/lib/format";
import { AlertCircle, Check, CheckCircle2, Eye, EyeOff, Lock } from "lucide-react";
import { useState } from "react";

export function PasswordInput({
  id,
  className,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { id: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Lock
        className="pointer-events-none absolute inset-y-0 left-3.5 my-auto size-4 text-muted"
        aria-hidden
      />
      <input
        id={id}
        type={visible ? "text" : "password"}
        className={cn(inputClass, "pl-10 pr-11", className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-controls={id}
        className="absolute inset-y-0 right-1 my-auto grid size-9 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-ink"
      >
        {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

export function PasswordStrength({ password }: { password: string }) {
  const rules = [
    { label: `${PASSWORD_MIN_LENGTH}+ characters`, ok: password.length >= PASSWORD_MIN_LENGTH },
    { label: "A letter", ok: /[A-Za-z]/.test(password) },
    { label: "A number", ok: /\d/.test(password) },
  ];
  const score = rules.filter((r) => r.ok).length;

  return (
    <div className="mt-2 space-y-2" aria-live="polite">
      <div className="grid grid-cols-3 gap-1.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 rounded-full transition-colors",
              i < score
                ? score === 3
                  ? "bg-low"
                  : "bg-accent-500"
                : "bg-line",
            )}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
        {rules.map((r) => (
          <li
            key={r.label}
            className={cn(
              "inline-flex items-center gap-1 transition-colors",
              r.ok ? "font-medium text-low" : "text-muted",
            )}
          >
            <Check className={cn("size-3", r.ok ? "opacity-100" : "opacity-35")} aria-hidden />
            {r.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FormAlert({ children, tone = "error" }: { children: React.ReactNode; tone?: "error" | "success" }) {
  const Icon = tone === "error" ? AlertCircle : CheckCircle2;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-2xl border bg-surface/95 px-3.5 py-2.5 text-sm shadow-[var(--shadow-card)]",
        tone === "error" ? "border-high/25 text-ink" : "border-low/25 text-ink",
      )}
    >
      <Icon
        className={cn("mt-0.5 size-4 shrink-0", tone === "error" ? "text-high" : "text-low")}
        aria-hidden
      />
      <p className="min-w-0 flex-1 text-ink-soft">{children}</p>
    </div>
  );
}
