"use client";

import { cn } from "@/lib/format";

/**
 * True CSS 3D rotating translucent sky-blue crystal Albo cube.
 * Hover pauses rotation so the user can inspect each custom Albo face.
 */
export function Albo3DCube({
  variant = "clinic",
  className,
}: {
  variant?: "clinic" | "admin";
  className?: string;
}) {
  const half = 40; // Sculpted rounded 3D crystal prism

  const faceBase =
    "absolute inset-0 grid place-items-center rounded-[22px] border border-white/75 backdrop-blur-xs";

  return (
    <div
      aria-hidden
      className={cn("group relative grid h-40 w-48 place-items-center select-none", className)}
      style={{ perspective: "680px" }}
    >
      {/* Soft luminous reflection pool beneath the crystal prism */}
      <div
        className="pointer-events-none absolute bottom-1 h-6 w-32 rounded-full bg-sky-400/25 blur-md transition-transform duration-500 group-hover:scale-110"
      />

      {/* Sculpted concentric orbital rings around the prism */}
      <div
        className="pointer-events-none absolute mt-5 size-32 rounded-full border border-sky-300/60"
        style={{ transform: "rotateX(70deg) rotateZ(-14deg)" }}
      />
      <div
        className="pointer-events-none absolute mt-5 size-36 rounded-full border border-dashed border-sky-200/80"
        style={{ transform: "rotateX(70deg) rotateZ(18deg)" }}
      />

      {/* Signature Albo swoosh "A" + dot hovering gently above the rotating 3D prism */}
      <div className="animate-float-slow pointer-events-none absolute -top-1 z-20 flex flex-col items-center">
        <svg viewBox="0 0 40 36" fill="none" className="h-7 w-auto drop-shadow-[0_6px_12px_rgba(2,132,199,0.35)]">
          <defs>
            <linearGradient id="alboTopHover" x1="4" y1="32" x2="36" y2="4" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="55%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
          </defs>
          <path
            d="M6.5 29.5C4.6 29.5 3.4 27.6 4.2 25.8L14.8 5.2C16.2 2.5 20.1 2.5 21.5 5.2L31.4 24.4C31.9 25.4 30.8 26.4 29.9 25.8C26.2 23.3 21.6 22.8 17.2 24.6C13.8 26.0 10.6 29.5 6.5 29.5ZM18.1 10.6L12.6 21.3C16.1 19.6 20.1 19.2 23.7 20.2L18.1 10.6Z"
            fill="url(#alboTopHover)"
          />
          <circle cx="31.5" cy="29.5" r="4.2" fill="url(#alboTopHover)" />
        </svg>
      </div>

      {/* Floating vertical breathe wrapper */}
      <div className="animate-ribbon-breathe mt-5">
        {/* True 3D rotating sculpted crystal prism */}
        <div
          className="animate-cube-spin relative size-[80px] group-hover:[animation-play-state:paused]"
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* FRONT FACE — Signature Albo Swoosh "A" + Dot */}
          <div
            className={cn(faceBase, "bg-gradient-to-br from-sky-300/80 via-sky-500/85 to-sky-600/90")}
            style={{ transform: `translateZ(${half}px)` }}
          >
            <svg viewBox="0 0 40 36" fill="none" className="h-9 w-auto">
              <path
                d="M6.5 29.5C4.6 29.5 3.4 27.6 4.2 25.8L14.8 5.2C16.2 2.5 20.1 2.5 21.5 5.2L31.4 24.4C31.9 25.4 30.8 26.4 29.9 25.8C26.2 23.3 21.6 22.8 17.2 24.6C13.8 26.0 10.6 29.5 6.5 29.5ZM18.1 10.6L12.6 21.3C16.1 19.6 20.1 19.2 23.7 20.2L18.1 10.6Z"
                fill="#ffffff"
              />
              <circle cx="31.5" cy="29.5" r="4.2" fill="#e0f2fe" />
            </svg>
          </div>

          {/* RIGHT FACE — Live ECG Preventive Pulse Wave */}
          <div
            className={cn(faceBase, "bg-gradient-to-br from-sky-400/82 via-sky-500/85 to-sky-700/90")}
            style={{ transform: `rotateY(90deg) translateZ(${half}px)` }}
          >
            <svg viewBox="0 0 44 28" fill="none" className="h-8 w-11">
              <path
                d="M2 15 H11 L15 5 L21 24 L27 10 L31 15 H42"
                stroke="#ffffff"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="42" cy="15" r="2.2" fill="#bae6fd" />
            </svg>
          </div>

          {/* BACK FACE — Connected Area Fusion Network */}
          <div
            className={cn(faceBase, "bg-gradient-to-br from-cyan-400/80 via-sky-500/85 to-sky-600/90")}
            style={{ transform: `rotateY(180deg) translateZ(${half}px)` }}
          >
            <svg viewBox="0 0 40 40" fill="none" className="size-9">
              <circle cx="20" cy="20" r="13" stroke="#e0f2fe" strokeOpacity="0.55" strokeWidth="1.6" strokeDasharray="4 3" />
              <line x1="12" y1="26" x2="20" y2="12" stroke="#ffffff" strokeWidth="1.8" strokeOpacity="0.85" />
              <line x1="28" y1="26" x2="20" y2="12" stroke="#ffffff" strokeWidth="1.8" strokeOpacity="0.85" />
              <line x1="12" y1="26" x2="28" y2="26" stroke="#bae6fd" strokeWidth="1.8" strokeOpacity="0.85" />
              <circle cx="20" cy="12" r="3.4" fill="#ffffff" />
              <circle cx="12" cy="26" r="2.8" fill="#e0f2fe" />
              <circle cx="28" cy="26" r="2.8" fill="#e0f2fe" />
            </svg>
          </div>

          {/* LEFT FACE — Precision Albo Care Emblem (Clinic) or Governance Nodes (Admin) */}
          <div
            className={cn(faceBase, "bg-gradient-to-br from-sky-400/82 via-sky-600/85 to-sky-700/90")}
            style={{ transform: `rotateY(-90deg) translateZ(${half}px)` }}
          >
            {variant === "admin" ? (
              <svg viewBox="0 0 40 40" fill="none" className="size-9">
                <rect x="8" y="8" width="10" height="10" rx="3" fill="#ffffff" />
                <rect x="22" y="8" width="10" height="10" rx="3" fill="#bae6fd" fillOpacity="0.85" />
                <rect x="8" y="22" width="10" height="10" rx="3" fill="#bae6fd" fillOpacity="0.85" />
                <circle cx="27" cy="27" r="5" stroke="#ffffff" strokeWidth="2.4" />
              </svg>
            ) : (
              <svg viewBox="0 0 40 40" fill="none" className="size-9">
                <rect x="16.5" y="7" width="7" height="26" rx="3.5" fill="#ffffff" />
                <rect x="7" y="16.5" width="26" height="7" rx="3.5" fill="#e0f2fe" fillOpacity="0.92" />
                <circle cx="20" cy="20" r="2.5" fill="#0284c7" />
              </svg>
            )}
          </div>

          {/* TOP FACE — Frosted Luminous Crystal Cap */}
          <div
            className={cn(faceBase, "bg-gradient-to-br from-white/90 via-sky-100/80 to-sky-200/75")}
            style={{ transform: `rotateX(90deg) translateZ(${half}px)` }}
          >
            <div className="size-8 rounded-full border border-sky-300/60 bg-white/70" />
          </div>

          {/* BOTTOM FACE */}
          <div
            className={cn(faceBase, "bg-sky-600/55")}
            style={{ transform: `rotateX(-90deg) translateZ(${half}px)` }}
          />
        </div>
      </div>
    </div>
  );
}
