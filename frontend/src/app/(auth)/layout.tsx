import { Logo } from "@/components/shell/sidebar";
import { ArrowLeft, HeartPulse, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";

const TRUST_POINTS = [
  { icon: ShieldCheck, label: "Purpose-bound consent", detail: "Nothing preselected; withdraw any time." },
  { icon: HeartPulse, label: "Explainable indicators", detail: "Preventive estimates, never a diagnosis." },
  { icon: Lock, label: "Privacy first", detail: "Your health data is never sold or shared." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-white text-ink">
      {/* Freeform drifting sky-blue & white ambient shapes */}
      <div
        aria-hidden
        className="animate-blob-drift pointer-events-none absolute -top-32 -left-24 h-[28rem] w-[30rem] rounded-full bg-sky-100/90 blur-2xl"
      />
      <div
        aria-hidden
        className="animate-blob-drift-reverse pointer-events-none absolute -top-20 -right-28 h-[32rem] w-[26rem] rounded-full bg-sky-200/55 blur-2xl"
      />
      <div
        aria-hidden
        className="animate-blob-drift-reverse pointer-events-none absolute -bottom-36 -left-20 h-[24rem] w-[28rem] rounded-full bg-sky-100/75 blur-2xl"
      />
      <div
        aria-hidden
        className="animate-blob-drift pointer-events-none absolute -bottom-32 -right-20 h-[22rem] w-[26rem] rounded-full bg-sky-50/95 blur-2xl"
      />

      {/* Top bar with subtle Back link + centered Logo */}
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-center px-4 pt-8 sm:px-6">
        <Link
          href="/"
          className="absolute left-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-muted hover:text-ink sm:left-6"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Home
        </Link>
        <Logo href="/" />
      </header>

      {/* Centered auth content */}
      <main id="main" className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-8">
        {children}
      </main>

      {/* Bottom centered trust & safety section */}
      <footer className="relative z-10 mx-auto w-full max-w-3xl px-4 pt-4 pb-10 text-center sm:px-6">
        <h2 className="text-lg font-semibold tracking-tight text-ink sm:text-xl">
          Calm preventive health, built around your privacy.
        </h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {TRUST_POINTS.map(({ icon: Icon, label, detail }) => (
            <div
              key={label}
              className="flex flex-col items-center rounded-2xl border border-line/80 bg-white/80 px-4 py-3.5 backdrop-blur-sm"
            >
              <span className="grid size-8 place-items-center rounded-full bg-accent-50 text-accent-600">
                <Icon className="size-4" aria-hidden />
              </span>
              <p className="mt-2 text-xs font-semibold text-ink">{label}</p>
              <p className="mt-0.5 text-[11px] text-muted">{detail}</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-[11px] text-muted">
          Albo is not a diagnostic tool or emergency service. In an emergency, contact your local emergency number.
        </p>
      </footer>
    </div>
  );
}
