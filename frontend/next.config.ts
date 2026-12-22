import type { NextConfig } from "next";

function buildCsp(): string {
  const isDev = process.env.NODE_ENV !== "production";
  const extraConnect: string[] = [];
  for (const raw of [process.env.NEXT_PUBLIC_API_BASE_URL, process.env.NEXT_PUBLIC_SUPABASE_URL]) {
    if (!raw) continue;
    try {
      extraConnect.push(new URL(raw).origin);
    } catch {
      // Ignore malformed env URL when assembling CSP header.
    }
  }
  const connectSrc = Array.from(
    new Set([
      "'self'",
      ...extraConnect,
      "http://localhost:*",
      "http://127.0.0.1:*",
      "https:",
      ...(isDev ? ["ws://localhost:*", "ws://127.0.0.1:*"] : []),
    ]),
  ).join(" ");

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "object-src 'none'",
    ...(isDev ? [] : ["frame-ancestors 'none'"]),
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

const isDev = process.env.NODE_ENV !== "production";
const internalApiOrigin = (
  process.env.ALBO_INTERNAL_API_ORIGIN ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://127.0.0.1:4000"
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${internalApiOrigin}/api/v1/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: buildCsp() },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          ...(isDev ? [] : [{ key: "X-Frame-Options", value: "DENY" }]),
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};

export default nextConfig;
