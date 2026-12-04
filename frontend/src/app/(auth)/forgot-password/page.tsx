"use client";

import { FormAlert } from "@/components/auth/password-input";
import { ButtonLink } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { auth, RESET_CONFIRMATION, validateEmail } from "@/lib/auth/auth";
import { ArrowRight, CheckCircle2, Mail, MailCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const { notify } = useToast();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "pending" | "sent" | "error">("idle");

  const emailValid = email.trim().length > 0 && validateEmail(email) === null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const invalid = validateEmail(email);
    setEmailError(invalid);
    if (invalid) return;
    setState("pending");
    try {
      await auth.requestPasswordReset(email);
      setState("sent");
      notify({ tone: "success", title: "Reset request received", description: "Check your email inbox shortly." });
    } catch {
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <div className="space-y-4">
        <span className="grid size-14 place-items-center rounded-2xl bg-sky-50 text-sky-600">
          <MailCheck className="size-6" aria-hidden />
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Check your email</h1>
        <p role="status" className="text-sm leading-relaxed text-ink-soft">
          {RESET_CONFIRMATION}
        </p>
        <ButtonLink href="/sign-in" variant="secondary" className="mt-2">
          Back to sign in
        </ButtonLink>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-4xl font-bold tracking-tight text-ink">Reset Password</h1>
      <p className="mt-2 text-sm text-muted">
        Enter the email you use for Albo and we&apos;ll send you a reset link.
      </p>

      <form className="mt-9 space-y-6" onSubmit={onSubmit} noValidate>
        {state === "error" && <FormAlert>We couldn&apos;t send the link right now. Please try again shortly.</FormAlert>}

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

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <button
            type="submit"
            disabled={state === "pending"}
            className="inline-flex h-12 min-w-[190px] items-center justify-between gap-4 rounded-full bg-sky-500 pr-2 pl-6 text-sm font-semibold text-white shadow-[0_14px_30px_-8px_rgba(14,165,233,0.65)] transition-all hover:-translate-y-0.5 hover:bg-sky-600 disabled:pointer-events-none disabled:opacity-50"
          >
            <span>{state === "pending" ? "Sending…" : "Send reset link"}</span>
            <span className="grid size-8 place-items-center rounded-full bg-white/20">
              <ArrowRight className="size-4" aria-hidden />
            </span>
          </button>

          <Link href="/sign-in" className="text-xs font-medium text-sky-600 hover:underline">
            Back to sign in
          </Link>
        </div>
      </form>
    </div>
  );
}
