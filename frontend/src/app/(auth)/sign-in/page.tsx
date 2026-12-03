"use client";

import { FormAlert, PasswordInput } from "@/components/auth/password-input";
import { Field, inputClass } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { auth, AuthError, validateEmail } from "@/lib/auth/auth";
import { cn } from "@/lib/format";
import { Mail, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SignInPage() {
  const router = useRouter();
  const { notify } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
      notify({ tone: "success", title: "Welcome back", description: "Signed in to your Albo workspace." });
      router.push("/dashboard");
    } catch (err) {
      setFormError(err instanceof AuthError ? err.message : "We couldn't sign you in right now. Please try again shortly.");
      setPending(false);
    }
  }

  function fillDemo() {
    setEmail("demo@albo.example");
    setPassword("demo-pass-123");
    setEmailError(null);
    setFormError(null);
  }

  return (
    <div className="w-full">
      <h1 className="text-center text-3xl font-semibold tracking-tight text-ink">Log In</h1>

      {/* Soft-tinted centered card matching Kapa99 */}
      <form
        className="mt-6 space-y-4 rounded-2xl border border-[#dce8f8] bg-[#eaf3fb]/90 p-6 shadow-[0_8px_28px_-14px_rgba(37,65,130,0.18)] sm:p-7"
        onSubmit={onSubmit}
        noValidate
      >
        {formError && <FormAlert>{formError}</FormAlert>}

        <Field id="email" label="Email address" error={emailError}>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute inset-y-0 left-3.5 my-auto size-4 text-muted"
              aria-hidden
            />
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className={cn(inputClass, "border-[#cfe0f4] bg-white pl-10 focus:border-[#4b7bec] focus:ring-[#4b7bec]/15")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!emailError}
              aria-describedby={emailError ? "email-error" : undefined}
            />
          </div>
        </Field>

        <Field id="password" label="Password">
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            className="border-[#cfe0f4] bg-white focus:border-[#4b7bec] focus:ring-[#4b7bec]/15"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-soft select-none">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="size-4 rounded border-[#b9cde8] accent-[#2e4d9a]"
          />
          Remember me
        </label>

        <button
          type="submit"
          disabled={pending}
          className="h-11 w-full rounded-xl bg-sky-500 px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-6px_rgba(14,165,233,0.55)] transition-colors hover:bg-sky-600 disabled:pointer-events-none disabled:opacity-50"
        >
          {pending ? "Logging in…" : "Login"}
        </button>
      </form>

      {/* Centered links below the card */}
      <div className="mt-5 space-y-2 text-center text-sm">
        <p>
          <Link href="/forgot-password" className="font-medium text-[#2b7de9] hover:underline">
            Forgot your password?
          </Link>
        </p>
        <p className="text-ink-soft">
          Don&apos;t have an account yet?{" "}
          <Link href="/sign-up" className="font-medium text-[#2b7de9] hover:underline">
            Sign up
          </Link>
        </p>
      </div>

      {/* Compact synthetic demo helper */}
      <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-line bg-white/90 px-3.5 py-2.5 text-xs text-ink-soft">
        <div className="min-w-0">
          <p className="font-medium text-ink">Synthetic demo account</p>
          <p className="truncate text-[11px] text-muted">demo@albo.example · demo-pass-123</p>
        </div>
        <button
          type="button"
          onClick={fillDemo}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent-50 px-3 py-1 text-[11px] font-medium text-[#2e4d9a] transition-colors hover:bg-accent-100"
        >
          <Sparkles className="size-3" aria-hidden /> Fill
        </button>
      </div>
    </div>
  );
}
