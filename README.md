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

## Deploy notes

- Vercel: Node runtime; analysis runs inside `after()` (300 s default limit). A paid product needs the Vercel Pro plan (Hobby is for non-commercial use).
- Allow the user agent `Polar/1.0 (+https://polar.sh)` through the Vercel Firewall so Polar's review and webhooks get through.
