"use client";

import { cn } from "@/lib/format";
import { useEffect, useRef, useState } from "react";

export type RevealVariant = "up" | "left" | "right" | "scale";

const HIDDEN_VARIANT_CLASSES: Record<RevealVariant, string> = {
  up: "translate-y-2.5 scale-[0.994] opacity-0",
  left: "-translate-x-3 opacity-0",
  right: "translate-x-3 opacity-0",
  scale: "translate-y-1.5 scale-[0.975] opacity-0",
};

/**
 * Precision-first reveal using IntersectionObserver.
 * Uses tight, calm micro-travel (`360ms`, default `once = true`) so settled
 * cards remain rock-solid during scroll. Respects `prefers-reduced-motion: reduce`.
 */
export function Reveal({
  children,
  className,
  delayMs = 0,
  variant = "up",
  once = true,
  immediate = false,
  as = "div",
  style,
  ...rest
}: React.HTMLAttributes<HTMLElement> & {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  variant?: RevealVariant;
  once?: boolean;
  immediate?: boolean;
  as?: "div" | "section";
}) {
  const ref = useRef<HTMLDivElement & HTMLElement>(null);
  const [visible, setVisible] = useState(immediate);

  useEffect(() => {
    if (immediate) {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduced || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) observer.unobserve(entry.target);
          } else if (!once) {
            setVisible(false);
          }
        }
      },
      { threshold: 0.04, rootMargin: "0px 0px -8px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [immediate, once]);

  const Component = as;

  return (
    <Component
      ref={ref}
      style={{ ...style, transitionDelay: visible ? `${delayMs}ms` : "0ms" }}
      className={cn(
        "transition-[transform,opacity] duration-[360ms] ease-[var(--ease-precision)] will-change-transform",
        visible ? "translate-x-0 translate-y-0 scale-100 opacity-100" : HIDDEN_VARIANT_CLASSES[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </Component>
  );
}

/**
 * Precision drawing architectural hairline divider.
 * Draws itself once upon entering the viewport (`440ms`) with a single clean
 * sky-blue leading sheen before settling into a calm 1px hairline.
 */
export function ScrollLine({
  orientation = "horizontal",
  delayMs = 0,
  once = true,
  className,
}: {
  orientation?: "horizontal" | "vertical";
  delayMs?: number;
  once?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduced || typeof IntersectionObserver === "undefined") {
      setDrawn(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setDrawn(true);
            if (once) observer.unobserve(entry.target);
          } else if (!once) {
            setDrawn(false);
          }
        }
      },
      { threshold: 0.02 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [once]);

  if (orientation === "vertical") {
    return (
      <div
        ref={ref}
        aria-hidden
        style={{ transitionDelay: drawn ? `${delayMs}ms` : "0ms" }}
        className={cn(
          "pointer-events-none w-px origin-top overflow-hidden bg-gradient-to-b from-sky-300/75 via-line to-sky-200/40 transition-transform duration-[440ms] ease-[var(--ease-precision)] will-change-transform",
          drawn ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0",
          className,
        )}
      >
        {drawn && (
          <span className="animate-hairline-trace-y block h-1/4 w-full bg-gradient-to-b from-transparent via-sky-500/80 to-transparent" />
        )}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      aria-hidden
      style={{ transitionDelay: drawn ? `${delayMs}ms` : "0ms" }}
      className={cn(
        "pointer-events-none h-px w-full origin-left overflow-hidden bg-gradient-to-r from-sky-300/75 via-line to-sky-200/40 transition-transform duration-[440ms] ease-[var(--ease-precision)] will-change-transform",
        drawn ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
        className,
      )}
    >
      {drawn && (
        <span className="animate-hairline-trace-x block h-full w-1/4 bg-gradient-to-r from-transparent via-sky-500/80 to-transparent" />
      )}
    </div>
  );
}

/**
 * Razor-thin luminous sky-blue scroll progress bar fixed to the top of the viewport.
 */
export function ScrollProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      setProgress(Math.min(1, Math.max(0, scrollTop / maxScroll)));
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] bg-transparent"
    >
      <div
        style={{ transform: `scaleX(${progress})` }}
        className="h-full origin-left bg-gradient-to-r from-sky-400 via-sky-500 to-cyan-400 transition-transform duration-75 ease-out"
      />
    </div>
  );
}
