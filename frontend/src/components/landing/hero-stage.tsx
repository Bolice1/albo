"use client";

import { useState } from "react";

const PARTICLES = [
  { cx: 705, cy: 130, r: 3, delay: "0s", dur: "5.2s" },
  { cx: 760, cy: 215, r: 2.5, delay: "1.1s", dur: "4.8s" },
  { cx: 815, cy: 170, r: 2, delay: "2.3s", dur: "6.0s" },
  { cx: 880, cy: 260, r: 3.2, delay: "0.7s", dur: "5.5s" },
  { cx: 935, cy: 155, r: 2.4, delay: "1.9s", dur: "4.6s" },
  { cx: 985, cy: 235, r: 2.8, delay: "3.1s", dur: "5.9s" },
  { cx: 745, cy: 320, r: 2.2, delay: "2.6s", dur: "5.1s" },
  { cx: 845, cy: 360, r: 3.5, delay: "0.4s", dur: "4.4s" },
  { cx: 915, cy: 335, r: 2.4, delay: "1.5s", dur: "5.7s" },
  { cx: 665, cy: 265, r: 2, delay: "3.4s", dur: "6.2s" },
  { cx: 1020, cy: 180, r: 2.6, delay: "2.1s", dur: "5.3s" },
  { cx: 790, cy: 95, r: 2.8, delay: "0.9s", dur: "4.9s" },
];

export function HeroMotionStage({ children }: { children: React.ReactNode }) {
  const [spot, setSpot] = useState({ x: 72, y: 30, active: false });

  function handleMove(e: React.MouseEvent<HTMLElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setSpot({ x, y, active: true });
  }

  return (
    <section
      onMouseMove={handleMove}
      onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
      className="relative w-full overflow-hidden bg-gradient-to-b from-white via-[#f3f9ff] to-[#f2f8ff] px-5 pt-6 pb-14 sm:px-10 sm:pt-8 sm:pb-16"
    >
      {/* Interactive cursor-following sky-blue light glow */}
      <div
        aria-hidden
        style={{
          background: `radial-gradient(520px circle at ${spot.x}% ${spot.y}%, rgba(56, 189, 248, ${spot.active ? 0.22 : 0.12}), transparent 65%)`,
        }}
        className="pointer-events-none absolute inset-0 transition-[background] duration-300"
      />

      {/* Freeform drifting sky-blue ambient clouds */}
      <div
        aria-hidden
        className="animate-blob-drift pointer-events-none absolute -top-24 -left-20 size-96 rounded-full bg-sky-200/45 blur-3xl"
      />
      <div
        aria-hidden
        className="animate-blob-drift-reverse pointer-events-none absolute -right-24 top-10 size-[28rem] rounded-full bg-sky-300/35 blur-3xl"
      />

      {/* Animated flowing sky-blue light stream pouring into the dashboard */}
      <svg
        aria-hidden
        viewBox="0 0 1200 720"
        fill="none"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="skyBeamOuter" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.5" />
            <stop offset="48%" stopColor="#38bdf8" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.14" />
          </linearGradient>
          <linearGradient id="skyBeamCore" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.7" />
            <stop offset="55%" stopColor="#0ea5e9" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.3" />
          </linearGradient>
          <linearGradient id="filament" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.2" />
          </linearGradient>
          <filter id="beamBlurMotion" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="24" />
          </filter>
        </defs>

        {/* Breathing luminous outer funnel */}
        <path
          d="M665 -20 C755 180 788 320 818 468 L878 468 C908 320 946 180 1045 -20 Z"
          fill="url(#skyBeamOuter)"
          filter="url(#beamBlurMotion)"
          className="animate-beam-pulse"
        />

        {/* Core glowing stream */}
        <path
          d="M742 -20 C798 175 820 325 836 462 L862 462 C878 325 900 175 968 -20 Z"
          fill="url(#skyBeamCore)"
          opacity="0.72"
          className="animate-beam-pulse"
        />

        {/* Continuously flowing luminous light filaments streaming downward */}
        <path
          d="M785 -20 C818 165 832 300 845 462"
          stroke="url(#filament)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="110 130"
          className="animate-beam-flow"
        />
        <path
          d="M852 -20 C852 160 850 305 849 462"
          stroke="url(#filament)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="85 155"
          className="animate-beam-flow-slow"
        />
        <path
          d="M925 -20 C888 165 868 300 854 462"
          stroke="url(#filament)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeDasharray="95 145"
          className="animate-beam-flow"
        />

        {/* Drifting sky-blue light particles */}
        {PARTICLES.map((p, idx) => (
          <circle
            key={idx}
            cx={p.cx}
            cy={p.cy}
            r={p.r}
            fill={idx % 2 === 0 ? "#0ea5e9" : "#ffffff"}
            style={{ animationDelay: p.delay, animationDuration: p.dur }}
            className="animate-particle-rise"
          />
        ))}
      </svg>

      {children}
    </section>
  );
}
