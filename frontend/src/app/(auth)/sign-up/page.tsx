"use client";

import { FormAlert } from "@/components/auth/password-input";
import { useToast } from "@/components/ui/toast";
import { auth, AuthError, PASSWORD_MIN_LENGTH, validateEmail, validateNewPassword } from "@/lib/auth/auth";
import { cn } from "@/lib/format";
import { ArrowRight, Check, CheckCircle2, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SignUpPage() {
  const router = useRouter();
  const { notify } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null; confirm?: string | null }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const emailValid = email.trim().length > 0 && validateEmail(email) === null;
  const passRules = [
    { label: `At least ${PASSWORD_MIN_LENGTH} characters`, ok: password.length >= PASSWORD_MIN_LENGTH },
    { label: "At least one letter (a–z)", ok: /[A-Za-z]/.test(password) },
    { label: "At least one number (0–9)", ok: /\d/.test(password) },
  ];
  const passScore = passRules.filter((r) => r.ok).length;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const next = {
      email: validateEmail(email),
      password: validateNewPassword(password),
      confirm: confirmPassword && confirmPassword !== password ? "Passwords do not match." : null,
    };
    setErrors(next);
    if (next.email || next.password || next.confirm) return;
    setPending(true);
    try {
      await auth.signUp({ email, password });
      notify({
        tone: "success",
        title: "Account created",
        description: "Next, choose your privacy and consent preferences.",
      });
      router.push("/onboarding");
    } catch (err) {
      setFormError(err instanceof AuthError ? err.message : "We couldn't create your account right now. Please try again shortly.");
      setPending(false);
    }
  }

  return (
    <div>
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-ink">Sign Up</h1>
          <p className="mt-2 text-sm text-muted">
            Create your free Citizen account to monitor daily health &amp; local advisories — and scan a clinic QR anytime you visit a health center.
          </p>
        </div>
        <svg viewBox="0 0 42 42" fill="none" className="mt-1 size-9 text-ink-soft/70" aria-hidden>
          <path d="M34 8 C20 10, 12 20, 11 33 M11 33 L6 26 M11 33 L18 28" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      <p className="mt-4 border-l-2 border-sky-400 bg-sky-50/50 px-3.5 py-2 text-xs text-ink-soft">
        <strong className="text-ink">Healthcare official or clinic?</strong> Self-sign-up is for citizens only. Sign in with the credentials issued by your health center or Platform Admin.
      </p>

      <form className="mt-8 space-y-5" onSubmit={onSubmit} noValidate>
        {formError && <FormAlert>{formError}</FormAlert>}

        {/* Display Name underline field */}
        <div>
          <label htmlFor="name" className="sr-only">Full name</label>
          <div className="relative flex items-center border-b border-line pb-2.5 transition-colors focus-within:border-sky-500">
            <User className="mr-3 size-4 shrink-0 text-muted" aria-hidden />
            <input
              id="name"
              type="text"
              autoComplete="name"
              placeholder="Your name (optional)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-transparent text-sm text-ink placeholder:text-muted/80 focus:outline-none"
            />
            {name.trim().length >= 2 && <CheckCircle2 className="ml-2 size-4 shrink-0 text-low" aria-hidden />}
          </div>
        </div>

        {/* Email underline field */}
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
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
              className="w-full bg-transparent text-sm text-ink placeholder:text-muted/80 focus:outline-none"
            />
            {emailValid && <CheckCircle2 className="ml-2 size-4 shrink-0 text-low" aria-hidden />}
          </div>
          {errors.email && (
            <p id="email-error" role="alert" className="mt-1.5 text-xs text-high">
              {errors.email}
            </p>
          )}
        </div>

        {/* Password underline field + live progress underline + inline checklist */}
        <div>
          <label htmlFor="password" className="sr-only">Password</label>
          <div className="relative flex items-center border-b border-line pb-2.5 transition-colors focus-within:border-sky-500">
            <Lock className="mr-3 size-4 shrink-0 text-muted" aria-hidden />
            <input
              id="password"
              type={showPass ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? "password-error" : undefined}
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
            {/* Dynamic bottom strength bar */}
            <span
              aria-hidden
              style={{ width: `${(passScore / 3) * 100}%` }}
              className={cn(
                "absolute bottom-0 left-0 h-[2px] transition-all duration-300",
                passScore === 3 ? "bg-low" : "bg-sky-500",
              )}
            />
          </div>

          <ul className="mt-3 space-y-1.5 text-xs" aria-live="polite">
            {passRules.map((r) => (
              <li
                key={r.label}
                className={cn(
                  "flex items-center gap-2 transition-colors",
                  r.ok ? "font-medium text-low" : "text-muted",
                )}
              >
                {r.ok ? (
                  <Check className="size-3.5 shrink-0 text-low" aria-hidden />
                ) : (
                  <span className="mx-1 size-1.5 rounded-full bg-muted/60" aria-hidden />
                )}
                {r.label}
              </li>
            ))}
          </ul>
          {errors.password && (
            <p id="password-error" role="alert" className="mt-1.5 text-xs text-high">
              {errors.password}
            </p>
          )}
        </div>

        {/* Re-Type Password underline field */}
        <div>
          <label htmlFor="confirm-password" className="sr-only">Re-type password</label>
          <div className="relative flex items-center border-b border-line pb-2.5 transition-colors focus-within:border-sky-500">
            <Lock className="mr-3 size-4 shrink-0 text-muted" aria-hidden />
            <input
              id="confirm-password"
              type={showPass ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Re-type password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-transparent text-sm text-ink placeholder:text-muted/80 focus:outline-none"
            />
            {confirmPassword.length > 0 && confirmPassword === password && (
              <CheckCircle2 className="ml-2 size-4 shrink-0 text-low" aria-hidden />
            )}
          </div>
          {errors.confirm && (
            <p role="alert" className="mt-1.5 text-xs text-high">
              {errors.confirm}
            </p>
          )}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={pending}
            className="group inline-flex h-12 min-w-[180px] items-center justify-between gap-4 rounded-full bg-sky-500 pr-2 pl-6 text-sm font-semibold text-white shadow-[0_14px_30px_-8px_rgba(14,165,233,0.65)] transition-all duration-200 ease-[var(--ease-snappy)] hover:-translate-y-0.5 hover:bg-sky-600 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
          >
            <span>{pending ? "Creating…" : "Sign Up"}</span>
            <span className="grid size-8 place-items-center rounded-full bg-white/20 transition-transform duration-200 group-hover:translate-x-0.5">
              <ArrowRight className="size-4" aria-hidden />
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
