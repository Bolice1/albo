import { Reveal, ScrollLine } from "@/components/ui/reveal";
import { cn } from "@/lib/format";
import Link from "next/link";
import { forwardRef } from "react";

/* --------------------------------- Card ---------------------------------- */

export type CardVariant = "surface" | "hairline" | "interactive" | "callout";

const CARD_VARIANTS: Record<CardVariant, string> = {
  surface:
    "group/card relative overflow-hidden rounded-2xl border border-line bg-white p-5 sm:p-6 transition-[border-color,background-color] duration-200 ease-[var(--ease-tactile)] hover:border-sky-200/90",
  hairline: "relative py-5",
  interactive:
    "group/card relative overflow-hidden rounded-2xl border border-line bg-white p-5 sm:p-6 transition-[transform,border-color,background-color] duration-200 ease-[var(--ease-tactile)] hover:-translate-y-[1px] hover:border-sky-300 hover:bg-sky-50/15 focus-within:border-sky-400 focus-within:ring-2 focus-within:ring-sky-100",
  callout:
    "relative overflow-hidden rounded-r-2xl rounded-l-sm border border-sky-200/80 border-l-[3px] border-l-sky-500 bg-sky-50/35 p-4 sm:p-5",
};

export function Card({
  className,
  children,
  variant = "surface",
  delayMs = 0,
  immediate = false,
  ...props
}: React.HTMLAttributes<HTMLElement> & {
  variant?: CardVariant;
  delayMs?: number;
  immediate?: boolean;
}) {
  return (
    <Reveal
      as="section"
      delayMs={delayMs}
      immediate={immediate}
      className={cn(CARD_VARIANTS[variant], className)}
      {...props}
    >
      {variant === "hairline" ? (
        <ScrollLine orientation="horizontal" className="absolute inset-x-0 top-0" />
      ) : variant !== "callout" ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sky-400/75 via-sky-200/45 to-transparent opacity-65 transition-opacity duration-200 group-hover/card:opacity-100"
        />
      ) : null}
      {children}
    </Reveal>
  );
}

export function CardHeader({
  icon,
  eyebrow,
  title,
  subtitle,
  action,
  className,
}: {
  icon?: React.ReactNode;
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-4 flex items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-sky-100 bg-sky-50/75 text-sky-600 [&>svg]:size-5"
            aria-hidden
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-700">
              {eyebrow}
            </p>
          )}
          <h2 className="truncate text-base font-semibold tracking-tight text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

export function CardFooter({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <footer className={cn("mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line/80 pt-4", className)}>
      {children}
    </footer>
  );
}

/* -------------------------------- Button --------------------------------- */

type Variant = "primary" | "secondary" | "ghost" | "accent";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-ink-soft",
  accent: "bg-accent-500 text-white hover:bg-accent-600",
  secondary: "bg-surface-muted text-ink hover:bg-accent-50 border border-line",
  ghost: "text-ink-soft hover:bg-surface-muted",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-sm",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-tactile)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&>svg]:size-4",
    variants[variant],
    sizes[size],
    className,
  );
}

export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }
>(function Button({ variant, size, className, type = "button", ...props }, ref) {
  return <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...props} />;
});

export function ButtonLink({
  href,
  variant,
  size,
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-flex size-10 items-center justify-center rounded-full border border-line bg-white text-ink-soft transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-tactile)] hover:bg-accent-50 active:scale-95 [&>svg]:size-[18px]",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* --------------------------------- Pill ---------------------------------- */

export function Pill({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink-soft [&>svg]:size-3",
        className,
      )}
      {...props}
    />
  );
}

/* ------------------------------ Segmented tabs ---------------------------- */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex rounded-full border border-line bg-surface-muted/70 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-full px-4 py-1.5 text-sm text-muted transition-[transform,background-color,color] duration-150 ease-[var(--ease-tactile)] active:scale-[0.97]",
            value === o.value
              ? "bg-white font-semibold text-sky-700 ring-1 ring-sky-200/80"
              : "hover:text-ink",
          )}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 text-xs text-muted">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------- Progress -------------------------------- */

export function Progress({
  value,
  tone = "accent",
  label,
  className,
}: {
  value: number;
  tone?: "accent" | "moderate" | "high" | "neutral" | "white";
  label: string;
  className?: string;
}) {
  const toneClass = {
    accent: "bg-gradient-to-r from-sky-400 to-sky-600",
    moderate: "bg-sky-500",
    high: "bg-high",
    neutral: "bg-neutral/40",
    white: "bg-white",
  }[tone];
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-sky-100/80", className)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-400 ease-[var(--ease-precision)]", toneClass)} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ------------------------------ Field controls ---------------------------- */

export function Field({
  id,
  label,
  hint,
  error,
  optional,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium text-ink">
        {label}
        {optional && <span className="text-xs font-normal text-muted">Optional</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-high">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-accent-400 focus:outline-none focus:ring-4 focus:ring-accent-100";
