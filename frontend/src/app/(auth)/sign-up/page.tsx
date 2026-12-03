"use client";

import { FormAlert, PasswordInput, PasswordStrength } from "@/components/auth/password-input";
import { Field, inputClass } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { auth, AuthError, PASSWORD_MIN_LENGTH, validateEmail, validateNewPassword } from "@/lib/auth/auth";
import { cn } from "@/lib/format";
import { Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SignUpPage() {
  const router = useRouter();
  const { notify } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const next = { email: validateEmail(email), password: validateNewPassword(password) };
    setErrors(next);
    if (next.email || next.password) return;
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
    <div className="w-full">
      <h1 className="text-center text-3xl font-semibold tracking-tight text-ink">Sign Up</h1>
      <p className="mt-2 text-center text-sm text-ink-soft">
        Next, we&apos;ll explain how Albo uses information and let you choose what to allow.
      </p>

      <form
        className="mt-6 space-y-4 rounded-2xl border border-[#dce8f8] bg-[#eaf3fb]/90 p-6 shadow-[0_8px_28px_-14px_rgba(37,65,130,0.18)] sm:p-7"
        onSubmit={onSubmit}
        noValidate
      >
        {formError && <FormAlert>{formError}</FormAlert>}

        <Field id="email" label="Email address" error={errors.email}>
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
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
            />
          </div>
        </Field>

        <Field
          id="password"
          label="Password"
          hint={`${PASSWORD_MIN_LENGTH} or more characters, with a letter and a number`}
          error={errors.password}
        >
          <PasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="Create a password"
            className="border-[#cfe0f4] bg-white focus:border-[#4b7bec] focus:ring-[#4b7bec]/15"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "password-error" : "password-hint"}
          />
          <PasswordStrength password={password} />
        </Field>

        <button
          type="submit"
          disabled={pending}
          className="h-11 w-full rounded-xl bg-sky-500 px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-6px_rgba(14,165,233,0.55)] transition-colors hover:bg-sky-600 disabled:pointer-events-none disabled:opacity-50"
        >
          {pending ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-ink-soft">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-medium text-[#2b7de9] hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
