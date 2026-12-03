"use client";

import { FormAlert } from "@/components/auth/password-input";
import { ButtonLink, Field, inputClass } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { auth, RESET_CONFIRMATION, validateEmail } from "@/lib/auth/auth";
import { cn } from "@/lib/format";
import { Mail, MailCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const { notify } = useToast();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "pending" | "sent" | "error">("idle");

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
      <div className="w-full rounded-2xl border border-[#dce8f8] bg-[#eaf3fb]/90 p-7 text-center shadow-[0_8px_28px_-14px_rgba(37,65,130,0.18)]">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-white text-[#2e4d9a] shadow-sm">
          <MailCheck className="size-6" aria-hidden />
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink">Check your email</h1>
        <p role="status" className="mt-3 text-sm text-ink-soft">{RESET_CONFIRMATION}</p>
        <ButtonLink href="/sign-in" variant="secondary" className="mt-6">Back to log in</ButtonLink>
      </div>
    );
  }

  return (
    <div className="w-full">
      <h1 className="text-center text-3xl font-semibold tracking-tight text-ink">Reset Password</h1>
      <p className="mt-2 text-center text-sm text-ink-soft">
        Enter the email you use for Albo and we&apos;ll send you a reset link.
      </p>

      <form
        className="mt-6 space-y-4 rounded-2xl border border-[#dce8f8] bg-[#eaf3fb]/90 p-6 shadow-[0_8px_28px_-14px_rgba(37,65,130,0.18)] sm:p-7"
        onSubmit={onSubmit}
        noValidate
      >
        {state === "error" && <FormAlert>We couldn&apos;t send the link right now. Please try again shortly.</FormAlert>}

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

        <button
          type="submit"
          disabled={state === "pending"}
          className="h-11 w-full rounded-xl bg-sky-500 px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-6px_rgba(14,165,233,0.55)] transition-colors hover:bg-sky-600 disabled:pointer-events-none disabled:opacity-50"
        >
          {state === "pending" ? "Sending…" : "Send reset link"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-ink-soft">
        Remembered your password?{" "}
        <Link href="/sign-in" className="font-medium text-[#2b7de9] hover:underline">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
