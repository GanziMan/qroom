# Qroom

Photo of an appliance -> numbered button labels in the guest's language -> printable QR sticker -> multilingual guest guide.
Spec: PRD v1.0 (`prd-4-airbnb-qr-guide.md`, written under the working name "StayLabel"; the product is now Qroom). Implementation plan and PR order: see the project's "StayLabel MVP 구현 계획" doc. Deviations from the PRD: `DECISIONS.md`.

## Stack

Next.js 16.5 (App Router, TypeScript strict, Tailwind 4) · Supabase (Auth, Postgres + RLS, Storage) · Polar (MoR, API 2026-10) ·
Claude Sonnet 5.5 / Haiku 5.5 + Gemini 3.1 Pro (all IDs in `src/lib/ai/models.ts`) · sharp + @resvg/resvg-js · qrcode + pdf-lib.

## Local setup

```bash
npm install
cp .env.example .env.local        # fill in keys
supabase start && supabase db reset   # applies supabase/migrations/*
psql "$(supabase status -o env | grep DB_URL | cut -d= -f2- | tr -d '\"')" -v ON_ERROR_STOP=1 -f supabase/tests/credits.sql
npm run dev
```

Checks: `npm run lint`, `npm run typecheck`, `npm run build` (also run in CI).

## Deploy guide

Do these once, in order. Everything here is outside the code.

### 1. Supabase (region: Seoul, `ap-northeast-2`)
1. Create the project. Copy the URL, anon key and service-role key into the env vars below.
2. Apply the migrations: `supabase link --project-ref <ref>` then `supabase db push` (runs `supabase/migrations/*`).
3. Auth → Providers: enable **Google** (client id/secret from Google Cloud → OAuth client, redirect URI `https://<ref>.supabase.co/auth/v1/callback`) and **Email** (OTP).
4. Auth → Settings: enable **anonymous sign-ins** and **manual linking** (try-first flow).
5. Auth → URL configuration: Site URL = your `NEXT_PUBLIC_APP_URL`; add `<APP_URL>/auth/callback` to redirect URLs.
6. Optional: Auth → Bot protection → Turnstile (secret there, site key in `NEXT_PUBLIC_TURNSTILE_SITE_KEY`).

### 2. Polar (start in the sandbox)
1. Create the 6 products from `src/lib/billing/products.ts` (4 subscriptions, 2 one-time) and put their ids in `POLAR_PRODUCT_*`.
2. Create an organization access token (`POLAR_ACCESS_TOKEN`), set `POLAR_ENVIRONMENT=sandbox`.
3. Add a webhook to `<APP_URL>/api/webhook/polar`, format Raw, API version **2026-10**, events: `order.paid`, `order.refunded`, `subscription.*`. Put the secret in `POLAR_WEBHOOK_SECRET`.
4. Test checkout → webhook → credits/plan → portal → refund in the sandbox, then repeat with production values. Review checklist: PRD §6.4.

### 3. Vercel
1. Import the repo, framework Next.js. Set every variable from `.env.example` (Production and Preview).
2. `NEXT_PUBLIC_APP_URL` = the production URL. QR codes encode it, so set the final domain **before** hosts print stickers.
3. `CRON_SECRET` = random string; `vercel.json` runs `/api/cron/cleanup` daily at 04:00 KST.
4. Firewall: allow the user agent `Polar/1.0 (+https://polar.sh)` so Polar's review and webhooks get through.
5. A paid product needs the **Pro** plan (Hobby is non-commercial only). Analysis runs in `after()` within the 300 s function limit.

### 4. Monitoring (optional)
- Sentry: `SENTRY_DSN` (server) and `NEXT_PUBLIC_SENTRY_DSN` (browser). Nothing loads when empty.
- PostHog: `NEXT_PUBLIC_POSTHOG_KEY` (+ `NEXT_PUBLIC_POSTHOG_HOST`). Loads only after cookie consent and never on guest pages (`/g`, `/a`, `/q`). Events: `trial_upload_started`, `analysis_completed`, `appliance_approved`, `guide_published`.

### 5. Before launch
- Support email on your own domain in `NEXT_PUBLIC_SUPPORT_EMAIL` (Polar flags Gmail addresses).
- Run `npm run eval` on real appliance photos (`eval/README.md`).
- Local paid-path testing without Polar: `POST /api/dev/grant?product=lifetime_1` (disabled in production).

## Operations

- Cron `/api/cron/cleanup`: deletes unsaved trial users after 7 days (and their files), arrival links 30 days after expiry, scans older than 12 months, old rate-limit/webhook/job rows. Returns counts as JSON.
- Deleting a property or account removes its Storage files (`{user}/{property}/…` in uploads, renders, exports) and cascades in the DB. Accounts with a renewing subscription must cancel in the Polar portal first.
