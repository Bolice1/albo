"use client";

import { cn } from "@/lib/format";
import {
  Activity,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";

const SLIDES = [
  {
    id: "indicators",
    eyebrow: "Explainable indicators",
    headline: "Preventive clarity, never guesswork.",
    description:
      "Every indicator shows its exact contributing factors, freshness window, and non-diagnostic limitations.",
    badge: "Low · rules-v1.0.0",
    badgeTone: "text-low",
    cardTitle: "Lifestyle preventive estimate",
    rows: [
      { label: "Weekly activity", value: "165 min/wk" },
      { label: "Average sleep", value: "7.4 hrs/night" },
      { label: "Data freshness", value: "28 days left" },
    ],
    footnote: "Missing inputs return Limited—never a false low.",
  },
  {
    id: "consent",
    eyebrow: "Purpose-bound privacy",
    headline: "You decide what Albo may use.",
    description:
      "Nothing is preselected at onboarding. Grant or withdraw each data purpose whenever you choose.",
    badge: "Active · 2 of 3 on",
    badgeTone: "text-accent-600",
    cardTitle: "Consent preferences",
    rows: [
      { label: "Store lifestyle inputs", value: "Granted" },
      { label: "Risk calculation", value: "Granted" },
      { label: "External alerts", value: "Off" },
    ],
    footnote: "Withdrawing stops future processing immediately.",
  },
  {
    id: "care",
    eyebrow: "Verified care discovery",
    headline: "Connect with local health services.",
    description:
      "Search verified facilities with clear source attribution, services offered, and distance estimates.",
    badge: "Verified source",
    badgeTone: "text-accent-600",
    cardTitle: "Gasabo Health Center",
    rows: [
      { label: "Location", value: "Kigali · 1.8 km" },
      { label: "Focus", value: "Preventive screening" },
      { label: "Last verified", value: "Registry synced" },
    ],
    footnote: "Zero fabricated contacts or unverified clinics.",
  },
] as const;

export function AuthShowcaseCarousel() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % SLIDES.length);
    }, 6500);
    return () => clearInterval(id);
  }, []);

  const slide = SLIDES[index];

  return (
    <div className="relative my-8 flex flex-col gap-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3 py-1 text-[11px] font-medium text-white/95 backdrop-blur-md">
          {slide.id === "indicators" && <Activity className="size-3.5" aria-hidden />}
          {slide.id === "consent" && <Lock className="size-3.5" aria-hidden />}
          {slide.id === "care" && <MapPin className="size-3.5" aria-hidden />}
          {slide.eyebrow}
        </span>
        <h2 className="mt-4 max-w-sm text-3xl font-semibold leading-[1.12] tracking-tight text-white">
          {slide.headline}
        </h2>
        <p className="mt-2.5 max-w-sm text-sm text-white/80">{slide.description}</p>
      </div>

      {/* Floating glassmorphic product card */}
      <div className="rounded-3xl border border-white/30 bg-white/16 p-4 shadow-[0_24px_50px_-20px_rgba(17,22,74,0.5)] backdrop-blur-xl">
        <div className="rounded-2xl bg-white p-4 text-ink shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink">{slide.cardTitle}</p>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold",
                slide.badgeTone,
              )}
            >
              <CheckCircle2 className="size-3" aria-hidden />
              {slide.badge}
            </span>
          </div>

          <dl className="mt-3.5 divide-y divide-line">
            {slide.rows.map((r) => (
              <div key={r.label} className="flex items-center justify-between py-2 text-xs">
                <dt className="text-ink-soft">{r.label}</dt>
                <dd className="font-semibold text-ink">{r.value}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-2.5 flex items-center gap-1.5 border-t border-line pt-2.5 text-[11px] text-muted">
            <ShieldCheck className="size-3.5 shrink-0 text-accent-500" aria-hidden />
            {slide.footnote}
          </p>
        </div>
      </div>

      {/* Carousel controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Feature highlights">
          {SLIDES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={s.eyebrow}
              onClick={() => setIndex(i)}
              className={cn(
                "h-1.5 rounded-full transition-all",
                i === index ? "w-7 bg-white" : "w-2 bg-white/40 hover:bg-white/65",
              )}
            />
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous highlight"
            onClick={() => setIndex((i) => (i - 1 + SLIDES.length) % SLIDES.length)}
            className="grid size-8 place-items-center rounded-full border border-white/25 bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Next highlight"
            onClick={() => setIndex((i) => (i + 1) % SLIDES.length)}
            className="grid size-8 place-items-center rounded-full border border-white/25 bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
