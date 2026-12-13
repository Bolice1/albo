/**
 * Albo authentication adapter.
 *
 * Authentication is owned by the approved identity provider (Supabase Auth
 * cloud default, ADR-005 / ADR-011) — not by the Albo `/api/v1` API.
 *
 * Security invariants (UI_UX §5, SECURITY §8.3):
 *  - Access tokens live strictly in memory via `./session` (NEVER in localStorage or sessionStorage).
 *  - Errors never reveal whether an account exists.
 *  - Credentials are never logged or leaked to analytics/URLs.
 */

import { setMockFacilityProfile, setMockPersona, setMockProviderProfile } from "@/lib/api/client";
import type { Me } from "@/lib/api/types";
import {
  clearAccessToken,
  getAccessToken,
  isAuthenticated,
  setAccessToken,
  useAuthSession,
} from "./session";

export { clearAccessToken, getAccessToken, isAuthenticated, setAccessToken, useAuthSession };
export type { AuthSessionSnapshot } from "./session";

export type AuthErrorCode = "INVALID_CREDENTIALS" | "VALIDATION_ERROR" | "UNAVAILABLE";

export class AuthError extends Error {
  constructor(
    public readonly code: AuthErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export interface SignUpInput {
  email: string;
  password: string;
}

export interface AuthAdapter {
  signIn(email: string, password: string): Promise<void>;
  signUp(input: SignUpInput): Promise<void>;
  /** Always resolves with the same outcome, whether or not the account exists. */
  requestPasswordReset(email: string): Promise<void>;
  signOut(): Promise<void>;
}

/** Provisional client-side minimum; the identity provider's policy is authoritative. */
export const PASSWORD_MIN_LENGTH = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const GENERIC_SIGN_IN_ERROR = "That email and password combination didn't work. Check them and try again.";
export const RESET_CONFIRMATION =
  "If an account exists for that email, we've sent a link to reset the password. It may take a few minutes to arrive.";

export function isLiveApiMode(): boolean {
  return process.env.NEXT_PUBLIC_API_MODE === "live";
}

export function validateEmail(email: string): string | null {
  if (!email.trim()) return "Enter your email address.";
  if (!EMAIL.test(email.trim())) return "Enter an email address like name@example.com.";
  return null;
}

export function validateNewPassword(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Include at least one letter and one number.";
  return null;
}

/* ------------------------------- Mock adapter ----------------------------- */

const DYNAMIC_PROVIDERS = new Map<string, { password: string; profile: Me }>();
const DYNAMIC_FACILITIES = new Map<string, { password: string; profile: Me }>();

/**
 * Registers a clinic-issued provider account in the mock auth store so a newly
 * registered doctor/nurse can immediately test signing in on `/sign-in`.
 */
export function registerDynamicMockProvider(email: string, password: string, profile: Me) {
  DYNAMIC_PROVIDERS.set(email.trim().toLowerCase(), { password, profile });
}

/**
 * Registers an admin-issued clinic official account in the mock auth store so a
 * newly registered health center/clinic official can sign in immediately on `/sign-in`.
 */
export function registerDynamicMockFacility(email: string, password: string, profile: Me) {
  DYNAMIC_FACILITIES.set(email.trim().toLowerCase(), { password, profile });
}

/**
 * Mock adapter for UI development. Accepts synthetic citizen (`demo@albo.example`),
 * provider (`provider@albo.example`), facility (`clinic@albo.example`),
 * platform admin (`admin@albo.example`), and any dynamic or newly registered accounts.
 */
export function createMockAuth(delayMs = 300): AuthAdapter {
  const wait = () => new Promise((r) => setTimeout(r, delayMs));
  const accounts = new Map<string, string>([
    ["demo@albo.example", "demo-pass-123"],
    ["provider@albo.example", "provider-pass-123"],
    ["clinic@albo.example", "clinic-pass-123"],
    ["admin@albo.example", "admin-pass-123"],
  ]);

  return {
    async signIn(email, password) {
      await wait();
      const key = email.trim().toLowerCase();
      const dynamicProv = DYNAMIC_PROVIDERS.get(key);
      if (dynamicProv) {
        if (dynamicProv.password !== password) {
          throw new AuthError("INVALID_CREDENTIALS", GENERIC_SIGN_IN_ERROR);
        }
        setMockProviderProfile(dynamicProv.profile);
        setMockPersona("provider");
        setAccessToken("mock-in-memory-token");
        return;
      }
      const dynamicFac = DYNAMIC_FACILITIES.get(key);
      if (dynamicFac) {
        if (dynamicFac.password !== password) {
          throw new AuthError("INVALID_CREDENTIALS", GENERIC_SIGN_IN_ERROR);
        }
        setMockFacilityProfile(dynamicFac.profile);
        setMockPersona("facility_user");
        setAccessToken("mock-in-memory-token");
        return;
      }
      if (accounts.get(key) !== password) {
        throw new AuthError("INVALID_CREDENTIALS", GENERIC_SIGN_IN_ERROR);
      }
      if (key === "provider@albo.example") {
        setMockProviderProfile(null);
      }
      if (key === "clinic@albo.example") {
        setMockFacilityProfile(null);
      }
      setMockPersona(
        key === "admin@albo.example"
          ? "platform_admin"
          : key === "clinic@albo.example"
            ? "facility_user"
            : key === "provider@albo.example"
              ? "provider"
              : "citizen",
      );
      setAccessToken("mock-in-memory-token");
    },
    async signUp({ email, password }) {
      await wait();
      const emailError = validateEmail(email);
      const passwordError = validateNewPassword(password);
      if (emailError || passwordError) throw new AuthError("VALIDATION_ERROR", (emailError ?? passwordError)!);
      const key = email.trim().toLowerCase();
      if (!accounts.has(key)) accounts.set(key, password);
      setMockPersona("citizen");
      setAccessToken("mock-in-memory-token");
    },
    async requestPasswordReset() {
      await wait();
    },
    async signOut() {
      await wait();
      clearAccessToken();
      setMockPersona("citizen");
    },
  };
}

/* ----------------------------- Supabase OIDC/JWT -------------------------- */

export function createSupabaseAuth(supabaseUrl: string, anonKey: string): AuthAdapter {
  const base = supabaseUrl.replace(/\/$/, "");
  const headers = {
    apikey: anonKey,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  return {
    async signIn(email, password) {
      const res = await fetch(`${base}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers,
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      }).catch(() => {
        throw new AuthError("UNAVAILABLE", "We couldn't reach the sign-in service. Please try again shortly.");
      });
      const data = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number } | null;
      if (!res.ok || !data?.access_token) {
        throw new AuthError("INVALID_CREDENTIALS", GENERIC_SIGN_IN_ERROR);
      }
      setAccessToken(data.access_token, data.expires_in ?? 3600);
    },
    async signUp({ email, password }) {
      const emailError = validateEmail(email);
      const passwordError = validateNewPassword(password);
      if (emailError || passwordError) throw new AuthError("VALIDATION_ERROR", (emailError ?? passwordError)!);

      const res = await fetch(`${base}/auth/v1/signup`, {
        method: "POST",
        headers,
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      }).catch(() => {
        throw new AuthError("UNAVAILABLE", "Sign-up is temporarily unavailable. Please try again.");
      });
      const data = (await res.json().catch(() => null)) as {
        access_token?: string;
        expires_in?: number;
        session?: { access_token?: string; expires_in?: number } | null;
      } | null;
      if (!res.ok) {
        if (res.status >= 500) {
          throw new AuthError("UNAVAILABLE", "Sign-up is temporarily unavailable. Please try again.");
        }
        return;
      }
      const token = data?.access_token ?? data?.session?.access_token;
      const ttl = data?.expires_in ?? data?.session?.expires_in ?? 3600;
      if (token) setAccessToken(token, ttl);
    },
    async requestPasswordReset(email) {
      await fetch(`${base}/auth/v1/recover`, {
        method: "POST",
        headers,
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      }).catch(() => {
        /* Safe non-revealing outcome per SECURITY §5 */
      });
    },
    async signOut() {
      const token = getAccessToken();
      clearAccessToken();
      if (!token) return;
      await fetch(`${base}/auth/v1/logout`, {
        method: "POST",
        headers: {
          ...headers,
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => {
        /* In-memory session is already cleared */
      });
    },
  };
}

/* --------------------- Non-production local dev JWT auth ------------------ */

export function createLocalDevJwtAuth(): AuthAdapter {
  return {
    async signIn(email, password) {
      const res = await fetch("/api/dev-auth/token", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "sign_in", email: email.trim().toLowerCase(), password }),
      }).catch(() => {
        throw new AuthError("UNAVAILABLE", "Local sign-in helper is unavailable.");
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { access_token?: string; expires_in?: number };
      } | null;
      if (!res.ok || !body?.data?.access_token) {
        if (res.status >= 500) {
          throw new AuthError("UNAVAILABLE", "Authentication is temporarily unavailable.");
        }
        throw new AuthError("INVALID_CREDENTIALS", GENERIC_SIGN_IN_ERROR);
      }
      setAccessToken(body.data.access_token, body.data.expires_in ?? 3600);
    },
    async signUp({ email, password }) {
      const emailError = validateEmail(email);
      const passwordError = validateNewPassword(password);
      if (emailError || passwordError) throw new AuthError("VALIDATION_ERROR", (emailError ?? passwordError)!);

      const res = await fetch("/api/dev-auth/token", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "sign_up", email: email.trim().toLowerCase(), password }),
      }).catch(() => {
        throw new AuthError("UNAVAILABLE", "Local sign-up helper is unavailable.");
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { access_token?: string | null; expires_in?: number };
      } | null;
      if (!res.ok) {
        throw new AuthError("UNAVAILABLE", "Sign-up is temporarily unavailable. Please try again.");
      }
      if (body?.data?.access_token) {
        setAccessToken(body.data.access_token, body.data.expires_in ?? 3600);
      }
    },
    async requestPasswordReset() {
      /* Same non-revealing outcome */
    },
    async signOut() {
      clearAccessToken();
    },
  };
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

export const auth: AuthAdapter = !isLiveApiMode()
  ? createMockAuth()
  : supabaseUrl && supabaseAnonKey
    ? createSupabaseAuth(supabaseUrl, supabaseAnonKey)
    : createLocalDevJwtAuth();
