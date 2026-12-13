"use client";

import { FormAlert } from "@/components/auth/password-input";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api/client";
import { qk } from "@/lib/api/hooks";
import { auth, AuthError, validateEmail } from "@/lib/auth/auth";
import { cn } from "@/lib/format";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Building2, CheckCircle2, Eye, EyeOff, Lock, Mail, Shield, Stethoscope, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SignInPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { notify } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const emailValid = email.trim().length > 0 && validateEmail(email) === null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const invalid = validateEmail(email);
    setEmailError(invalid);
    if (invalid) return;
    if (!password) {
      setFormError("Enter your password.");
      return;
    }
    setPending(true);
    try {
      await auth.signIn(email, password);
      qc.clear();
      const me = await api.getMe();
      qc.setQueryData(qk.me, me);
      const isAdmin = me.roles.includes("platform_admin");
      const isFacility = me.roles.includes("facility_user") && !me.roles.includes("citizen");
      const isProvider = me.roles.includes("provider") && !me.roles.includes("citizen");
      const needsOnboarding = !isAdmin && !isFacility && !isProvider && me.onboarding_completed_at === null;
      notify({
        tone: "success",
        title: isAdmin
          ? "Signed in to Admin Portal"
          : isFacility
            ? "Signed in to Health Center Portal"
            : isProvider
              ? "Signed in to Provider Workspace"
              : "Welcome back",
        description: isAdmin
          ? "Platform configuration and governance workspace."
          : isFacility
            ? "Manage organization staff and anonymized area uploads."
            : isProvider
              ? "Viewing assigned citizens within consented scopes."
              : needsOnboarding
                ? "Let's finish setting up your preventive profile."
                : "Signed in to your Albo workspace.",
      });
      router.push(
        isAdmin
          ? "/admin"
          : isFacility
            ? "/facility"
            : isProvider
              ? "/provider"
              : needsOnboarding
                ? "/onboarding"
                : "/dashboard",
      );
    } catch (err) {
      setFormError(err instanceof AuthError ? err.message : "We couldn't sign you in right now. Please try again shortly.");
      setPending(false);
    }
  }

  function fillDemo(role: "citizen" | "provider" | "facility" | "admin") {
    if (role === "admin") {
      setEmail("admin@albo.example");
      setPassword("admin-pass-123");
    } else if (role === "facility") {
      setEmail("clinic@albo.example");
      setPassword("clinic-pass-123");
    } else if (role === "provider") {
      setEmail("provider@albo.example");
      setPassword("provider-pass-123");
    } else {
      setEmail("demo@albo.example");
      setPassword("demo-pass-123");
    }
    setEmailError(null);
    setFormError(null);
  }

  return (
    <div>
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-ink">Sign In</h1>
          <p className="mt-2 text-sm text-muted">Access your preventive indicators and care tools.</p>
        </div>
        <svg viewBox="0 0 42 42" fill="none" className="mt-1 size-9 text-ink-soft/70" aria-hidden>
          <path d="M34 8 C20 10, 12 20, 11 33 M11 33 L6 26 M11 33 L18 28" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      <form className="mt-9 space-y-6" onSubmit={onSubmit} noValidate>
        {formError && <FormAlert>{formError}</FormAlert>}

        {/* Minimalist underline Email field */}
        <div>
          <label htmlFor="email" className="sr-only">Email address</label>
          <div className="relative flex items-center border-b border-line pb-2.5 transition-colors focus-within:border-sky-500">
            <Mail className="mr-3 size-4 shrink-0 text-muted" aria-hidden />
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              aria-invalid={!!emailError}
              aria-describedby={emailError ? "email-error" : undefined}
              className="w-full bg-transparent text-sm text-ink placeholder:text-muted/80 focus:outline-none"
            />
            {emailValid && <CheckCircle2 className="ml-2 size-4 shrink-0 text-low" aria-hidden />}
          </div>
          {emailError && (
            <p id="email-error" role="alert" className="mt-1.5 text-xs text-high">
              {emailError}
            </p>
          )}
        </div>

        {/* Minimalist underline Password field */}
        <div>
          <label htmlFor="password" className="sr-only">Password</label>
          <div className="relative flex items-center border-b border-line pb-2.5 transition-colors focus-within:border-sky-500">
            <Lock className="mr-3 size-4 shrink-0 text-muted" aria-hidden />
            <input
              id="password"
              type={showPass ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-transparent text-sm text-ink placeholder:text-muted/80 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label={showPass ? "Hide password" : "Show password"}
              className="ml-2 text-muted hover:text-ink"
            >
              {showPass ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
          <div className="mt-2 flex justify-end">
            <Link href="/forgot-password" className="text-xs font-medium text-sky-600 hover:underline">
              Forgot password?
            </Link>
          </div>
        </div>

        {/* Signature pill CTA button with circular arrow */}
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <button
            type="submit"
            disabled={pending}
            className={cn(
              "group inline-flex h-12 min-w-[175px] items-center justify-between gap-4 rounded-full bg-sky-500 pr-2 pl-6 text-sm font-semibold text-white shadow-[0_14px_30px_-8px_rgba(14,165,233,0.65)] transition-all duration-200 ease-[var(--ease-snappy)] hover:-translate-y-0.5 hover:bg-sky-600 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
            )}
          >
            <span>{pending ? "Signing in…" : "Sign In"}</span>
            <span className="grid size-8 place-items-center rounded-full bg-white/20 transition-transform duration-200 group-hover:translate-x-0.5">
              <ArrowRight className="size-4" aria-hidden />
            </span>
          </button>

          {/* Compact synthetic demo autofill */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <span>Demo:</span>
            <button
              type="button"
              onClick={() => fillDemo("citizen")}
              className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-3 py-1.5 font-medium text-sky-600 transition-all duration-200 hover:-translate-y-0.5 hover:bg-sky-100 active:scale-95"
            >
              <UserRound className="size-3" aria-hidden /> Citizen
            </button>
            <button
              type="button"
              onClick={() => fillDemo("provider")}
              className="inline-flex items-center gap-1 rounded-full bg-sky-50/70 px-3 py-1.5 font-medium text-sky-700 transition-all duration-200 hover:-translate-y-0.5 hover:bg-sky-100 active:scale-95"
            >
              <Stethoscope className="size-3" aria-hidden /> Provider
            </button>
            <button
              type="button"
              onClick={() => fillDemo("facility")}
              className="inline-flex items-center gap-1 rounded-full bg-sky-50/70 px-3 py-1.5 font-medium text-sky-800 transition-all duration-200 hover:-translate-y-0.5 hover:bg-sky-100 active:scale-95"
            >
              <Building2 className="size-3" aria-hidden /> Clinic
            </button>
            <button
              type="button"
              onClick={() => fillDemo("admin")}
              className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-3 py-1.5 font-medium text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-sky-100 active:scale-95"
            >
              <Shield className="size-3" aria-hidden /> Admin
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
