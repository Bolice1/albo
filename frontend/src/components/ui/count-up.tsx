"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Smooth ease-out KPI number counter.
 * Rolls from 0 on initial mount and smoothly interpolates whenever `value` changes.
 * Respects `prefers-reduced-motion: reduce` by snapping immediately.
 */
export function CountUp({
  value,
  durationMs = 520,
  decimals = 0,
}: {
  value: number;
  durationMs?: number;
  decimals?: number;
}) {
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduced || durationMs <= 0) {
      prevRef.current = value;
      setDisplay(value);
      return;
    }

    const from = prevRef.current;
    const to = value;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (to - from) * eased;
      setDisplay(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      prevRef.current = to;
    };
  }, [value, durationMs]);

  const formatted = decimals > 0 ? display.toFixed(decimals) : String(Math.round(display));
  return <span className="tabular-nums">{formatted}</span>;
}
