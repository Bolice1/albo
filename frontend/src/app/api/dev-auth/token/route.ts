import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

/**
 * Non-production OIDC-compatible JWT helper for local full-stack development
 * against `backend/` (`ADR-011`).
 *
 * Security invariants:
 * - Strictly disabled (`404`) when `NODE_ENV === "production"` or `ALBO_ALLOW_DEV_JWT === "false"`.
 * - Signing secret stays server-side only (never in `NEXT_PUBLIC_*`).
 * - Errors never reveal whether an account exists (`SECURITY.md` §5).
 * - Credentials are never logged (`AGENTS.md` Rules 7 & 12).
 */

const GENERIC_ERROR = "That email and password combination didn't work. Check them and try again.";

const DEV_ACCOUNTS: Record<string, { password: string; sub: string }> = {
  "demo@albo.example": { password: "demo-pass-123", sub: "sub_synthetic_citizen_001" }, // ggignore
  "provider@albo.example": { password: "provider-pass-123", sub: "sub_synthetic_provider_001" }, // ggignore
  "clinic@albo.example": { password: "clinic-pass-123", sub: "sub_synthetic_facility_001" }, // ggignore
  "admin@albo.example": { password: "admin-pass-123", sub: "sub_synthetic_admin_001" }, // ggignore
};

const ephemeralDevAccounts = new Map<string, { password: string; sub: string }>();

function base64Url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function safeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function signHs256Jwt(
  subject: string,
  secret: string,
  issuer: string,
  audience: string,
): { access_token: string; expires_in: number } {
  const now = Math.floor(Date.now() / 1000);
  const expiresIn = 3600;
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64Url(
    JSON.stringify({
      sub: subject,
      iss: issuer,
      aud: audience,
      iat: now,
      exp: now + expiresIn,
    }),
  );
  const signingInput = `${header}.${payload}`;
  const signature = base64Url(createHmac("sha256", secret).update(signingInput).digest());
  return { access_token: `${signingInput}.${signature}`, expires_in: expiresIn };
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || process.env.ALBO_ALLOW_DEV_JWT === "false") {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Not available." } }, { status: 404 });
  }

  const secret = process.env.JWT_HS256_SECRET ?? "example_placeholder_jwt_signing_secret_key_local_only"; // ggignore
  if (secret.length < 32) {
    return NextResponse.json(
      { error: { code: "UNAVAILABLE", message: "Authentication is temporarily unavailable." } },
      { status: 503 },
    );
  }

  const issuer = process.env.JWT_ISSUER ?? "https://auth.synthetic.albo.invalid";
  const audience = process.env.JWT_AUDIENCE ?? "albo-core-api";

  const body = (await request.json().catch(() => null)) as {
    action?: "sign_in" | "sign_up";
    email?: string;
    password?: string;
  } | null;

  const action = body?.action ?? "sign_in";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json({ error: { code: "INVALID_CREDENTIALS", message: GENERIC_ERROR } }, { status: 401 });
  }

  if (action === "sign_up") {
    const existing = DEV_ACCOUNTS[email] ?? ephemeralDevAccounts.get(email);
    if (!existing) {
      const slug = email.replace(/[^a-z0-9]+/g, "_").slice(0, 40);
      ephemeralDevAccounts.set(email, { password, sub: `sub_dev_${slug}_${Date.now().toString(36)}` });
    }
    const target = DEV_ACCOUNTS[email] ?? ephemeralDevAccounts.get(email)!;
    // Never disclose whether an email already existed.
    if (safeEquals(target.password, password)) {
      const token = signHs256Jwt(target.sub, secret, issuer, audience);
      return NextResponse.json({ data: token }, { status: 200, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json(
      { data: { access_token: null, requires_sign_in: true } },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const account = DEV_ACCOUNTS[email] ?? ephemeralDevAccounts.get(email);
  if (!account || !safeEquals(account.password, password)) {
    return NextResponse.json({ error: { code: "INVALID_CREDENTIALS", message: GENERIC_ERROR } }, { status: 401 });
  }

  const token = signHs256Jwt(account.sub, secret, issuer, audience);
  return NextResponse.json({ data: token }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
