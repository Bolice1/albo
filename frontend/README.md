# Albo Frontend

Preventive-health web application built with **Next.js 15 (App Router)**, **React 19**, **Tailwind CSS v4**, **TanStack Query**, and **Bun**.

## Workspaces & Routes

- **Sign-in & Onboarding**: `/sign-in`, `/onboarding`
- **Citizen Workspace**: `/dashboard`, `/health-inputs`, `/risk`, `/care`, `/referrals`, `/reports`, `/consultations`, `/check-ins`, `/assistant`, `/regional-health`, `/support`, `/settings`
- **Provider Portal**: `/provider`, `/provider/[citizenId]`
- **Health Center Workspace**: `/facility`
- **Platform Admin Command Center**: `/admin`
- **Internal Health & Dev Auth Routes**:
  - `GET /api/health` -> container health probe (`{ status: "ok", service: "albo-frontend" }`)
  - `POST /api/dev-auth/token` -> local non-production HS256 JWT signer (`404` when `NODE_ENV=production` or `ALBO_ALLOW_DEV_JWT=false`)

## Prerequisites

- **Bun** `>= 1.2` (`bun.lock` is authoritative; never commit npm lockfiles)

## Setup & Local Development

```bash
cp .env.example .env.local
bun install --frozen-lockfile
```

### 1. Offline Synthetic Mock Mode (Default)

Runs all four role workspaces against deterministic synthetic fixtures (`NEXT_PUBLIC_API_MODE=mock`) with zero backend dependencies:

```bash
bun run dev
```

### 2. Local Full-Stack Live Mode (NestJS Backend + Local Dev JWT)

Start `postgres`, `redis`, `ai-services`, and `backend` (`http://localhost:3001`), then set in `.env.local`:

```dotenv
NEXT_PUBLIC_API_MODE=live
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
ALBO_ALLOW_DEV_JWT=true
# ggignore - match backend/.env.example local signing secret
JWT_HS256_SECRET=example_placeholder_jwt_signing_secret_key_local_only
JWT_ISSUER=https://auth.synthetic.albo.invalid
JWT_AUDIENCE=albo-core-api
NEXT_PUBLIC_FEATURE_CHECKINS_ENABLED=true
NEXT_PUBLIC_FEATURE_ASSISTANT_ENABLED=true
NEXT_PUBLIC_FEATURE_PROVIDER_PORTAL_ENABLED=true
NEXT_PUBLIC_FEATURE_REGIONAL_ADVISORIES_ENABLED=true
```

Then run:

```bash
bun run dev
```

Access tokens issued by `/api/dev-auth/token` or Supabase Auth stay strictly in memory (`src/lib/auth/session.ts`) and are never persisted to `localStorage` or `sessionStorage`.

### 3. Production / Supabase OIDC Mode

Configure `NEXT_PUBLIC_API_MODE=live`, `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and leave `ALBO_ALLOW_DEV_JWT=false` (`NODE_ENV=production` always disables `/api/dev-auth/token`).

## Verification & Quality Checks

```bash
bun run lint
bun run typecheck
bun run test
bun run build
```

## Docker Standalone Build

```bash
docker build --file frontend/Dockerfile frontend -t albo-frontend:local
```
