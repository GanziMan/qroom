# Decisions

Choices that differ from PRD v1.0 (2026-12-20) or that the PRD leaves open. Newest first.

## 2026-12-20 — Initial plan

| Area | PRD | Decision | Why |
| --- | --- | --- | --- |
| Product name | StayLabel (working name) | Qroom (code, product names, docs); domain still to be chosen | Owner's decision, 2026-12-20; matches the repository name. |
| Background jobs | Upstash QStash -> /api/worker | `jobs` table + Next.js `after()` in the request that creates the job; the polling endpoint re-kicks jobs stuck in `running` for > 150 s | Vercel functions (Fluid compute) default to 300 s on every plan and `after()` shares that limit; analysis takes 25-45 s. Removes 3 secrets and signature code. Move to QStash if volume grows. |
| Claude box format | 0-1000 normalized | Pixel coordinates on the exact image sent (pre-resized with `claudeResizedSize`), converted to 0-1000 in `imageSize.ts` | Anthropic's vision guide: Claude does poorly with normalized coordinates. Gemini keeps 0-1000 `[ymin,xmin,ymax,xmax]`. |
| Claude JSON | "Return ONLY JSON" + parse retry | `client.messages.parse()` + `output_config.format` with zod schemas (`schemas.ts`) | Structured outputs; Sonnet 5.5 rejects forced `tool_choice` and non-default `temperature`. |
| Rate limiting | Upstash Redis + `rate_limits` table | `rate_limits` table + `hit_rate_limit()` RPC only | One fewer service. |
| Route protection | `middleware.ts` | `src/proxy.ts` | Next.js 16 renamed the convention. |
| Customer portal | `/api/portal?customerId=` | `CustomerPortal({ getExternalCustomerId })` from the session | Never trust a customer id from the query string. |
| Signup bonus | Granted on first dashboard load | Granted in `handle_new_user` trigger via `grant_credits` (key `signup_bonus:{uid}`) | Single path, idempotent. |
| Credit RPCs | Shared key for reserve/refund; `finalize_credits` not idempotent | Action-prefixed keys (`reserve:` / `refund:` / `finalize:`), explicit `ref_type`/`ref_id` args, `finalize` writes a `usage` row | With a shared key the refund silently no-ops; double "Approve" would double-finalize. Covered by `supabase/tests/credits.sql`. |
| RLS | Off on jobs, webhook_events, trial_claims, rate_limits | Enabled with no policies (service role only) | Tables in `public` without RLS are readable/writable with the anon key via PostgREST. |
| Label renumbering | `unique(appliance_id, idx)` | Same constraint, `deferrable initially deferred` | Reordering labels in one transaction would otherwise collide. |
| Scan logging | Insert + `scans_count++` separately | `log_scan()` RPC returns redirect target | Atomic, one round-trip. |
| QR in PDFs | PNG 1024 px embedded | Vector modules drawn with pdf-lib; PNG/SVG still downloadable | Sharp at any print size, smaller PDFs. |
| Polar API | `2026-10` | Pin `@polar-sh/sdk/2026-10`; only `external_customer_id` is ever sent | `2027-01` becomes current on 2027-01-11 and rejects requests that send both a Polar id and an external id. |

## Deferred until after launch

Listing-screenshot OCR, Turnstile, emails other than welcome, analytics charts (numbers only), PostHog beyond 6 core events, inactive-account cleanup cron.

## Sources checked 2026-12-20

- Claude model IDs/prices: Anthropic models table (claude-sonnet-5-5 $2/$10, claude-haiku-5-5 $0.10/$0.50)
- Gemini: https://ai.google.dev/gemini-api/docs/models/gemini-3.1-pro-preview , https://ai.google.dev/gemini-api/docs/pricing
- Polar: https://polar.sh/docs/guides/nextjs.md , https://polar.sh/docs/changelog/api.md
- Next.js 16.5: https://nextjs.org/blog/next-16-5
- Vercel durations: https://vercel.com/docs/functions/configuring-functions/duration

## AI pipeline details (PR 4)

| Decision | Why |
|---|---|
| Pass C failure leaves labels unverified ("not_checked") instead of failing the job | Verification is a safety net; the host still reviews every label, and unverified labels get the "Please check" badge. |
| Pass C contact-sheet ids drawn with a built-in 5x7 pixel font | No system fonts needed on Vercel; ids are only `c` and digits. |
| Off-image rule: drop a box only when it lies entirely outside the photo | PRD's "합 < 5" would also drop real tiny controls such as LEDs; clampBox enforces the 15-unit minimum instead. |
| Risk = max(Pass A risk, Pass C risk_hint) | PRD safety rule: when unsure, go up a level. |
| Gemini thinking level LOW for Pass B | Box refinement needs little reasoning; re-check with the eval (`--skip-b` compares against no Pass B). |

## Review and approval (PR 6)

| Decision | Why |
|---|---|
| Restored the `@tailwindcss/turbopack` CSS loader in `next.config.ts` | PR 1 replaced create-next-app's config and dropped it, so Tailwind classes were not generated. `cacheComponents` / `partialPrefetching` from the template stay off for now: the dashboard reads cookies on every request; revisit with the guest pages' caching. |
| Pin numbers drawn with the pixel font, composited by sharp | No font files needed on the server; the badge look gets redone in the design pass. |
| Approving charges once and issues the QR once; re-publishing after edits re-renders pins only | Hosts fix things (e.g. a wrong label) without paying again or reprinting. |
| Any edit clears `is_verified` on that label and stale translations | Translations are made from the approved English (PR 7). |

## Guest pages and translations (PR 7)

| Decision | Why |
|---|---|
| Appliance guest pages go live when the appliance is approved, before the guide is published | The printed sticker must work as soon as the host prints it; the guide (PR 9) publishes separately. |
| New properties offer all 8 guest languages by default | Translation is lazy (made on approval and on first visit), so unused languages cost nothing. Hosts narrow the list in settings later. |
| One Sonnet call per language (Prompt D) + one back-translation call when there are danger labels | Simpler than splitting safe labels to Haiku; per-language cost stays around a cent. A danger label whose back-translation fails shows the English text next to the translation. |
| Guest pages are ISR (`revalidate = 300`) with `revalidatePath` on approve and on translation | `cacheComponents` is off (see PR 6), so tag-based `revalidateTag` isn't used yet. |
| PRD's "JS ≤ 15KB" budget is not met by the App Router runtime itself | Pages ship no client components of their own (language switcher is plain links); revisit in the performance/design pass. |

## Print (PR 8)

| Decision | Why |
|---|---|
| Fonts in `assets/fonts` (not `public/`), static Noto instances subset with `scripts/build-fonts.py` | ~8MB total instead of ~40MB of variable fonts; traced into the print function only. |
| Fonts built with no GSUB features, 4-byte glyph padding, OVERLAP_SIMPLE cleared | pdf-lib's fontkit applied `vert` (rotated CJK) and its subsetter dropped glyphs from 1-byte-padded `glyf` data. |
| Per-character CJK fallback (host-language font first, then SC/JP/KR) | Han characters differ by locale; e.g. simplified 扫码 is not in the Korean font. |
| Wi-Fi card reads the guide's wifi section; blank lines until the guide exists (PR 9) | Lets hosts print the poster and cards before writing the guide. |
| QR rotation keeps the label (A1) and moves the appliance to the new code | The host reprints one sticker; old ones show "This guide has moved". |

## Guidebook (PR 9)

| Decision | Why |
|---|---|
| AI draft (Prompt E) only fills an empty guide | A second click never overwrites host edits. Items the model marks `PRIVATE:` (door codes, lockbox) go to a private check-in section, shown only through the arrival link (PR 12). |
| Editor autosaves straight to `guide_sections` from the browser (1s debounce) | RLS already scopes rows to the owner, so no API route per edit. |
| A trigger marks translations `stale` when a section's title/body/items change, unless the host edited the translation | Guests keep the stale text until the new one is saved; no app code has to remember to invalidate. |
| Publish translates all offered languages in `after()`; a guest visit with missing or stale sections enqueues one more job | Deduplicated by `enqueue_property_translation`; the host language is never translated. |

## Billing (PR 10)

| Decision | Why |
|---|---|
| `/api/checkout` builds the checkout with `polar.checkouts.create` instead of the query-string `Checkout` adapter | The adapter takes `external_customer_id` from the URL; here it is always the signed-in user's id. |
| Credits are granted on `order.paid` only (purchases, subscription starts and renewals), key `order:{orderId}` | Every paid period produces exactly one order, so one path covers all grants. `subscription.*` events only update the subscription row and the plan. |
| Webhook route uses `webhooks.validateEvent` directly, dedupes on the `webhook-id` header (`begin_webhook` / `finish_webhook`) | The adapter hides the delivery id. A failed handler returns 500 and the retry reprocesses; every RPC is idempotent. |
| `profiles.plan` is recomputed in SQL (`recompute_plan`) from paid lifetime orders + live subscriptions | Handles overlaps (e.g. lifetime 1 + Pro 3) and late/out-of-order events; a revoked subscription never comes back. |
| Renewal carry-over: before a `subscription_cycle` grant, balance above one period's grant expires | PRD: carry over at most one period. |
| Full refund takes back up to the order's credits, never below a zero balance | Spent credits are not clawed back into a debt. Partial refunds change only the payment status. |
| Over-limit properties after a downgrade: the oldest N stay writable, the rest are read-only (`property_is_writable`) | Guests keep working; add/analyze/approve/draft/publish return 402 with an upgrade link. Guide autosave is not blocked yet. |
| `/api/dev/grant?product=` (non-production only) records a fake order through the same RPCs | Lets the paid paths be tested locally without Polar. |

## Landing, pricing, legal (PR 11)

| Decision | Why |
|---|---|
| Landing CTA goes to `/try`, not `/login?next=/dashboard/properties/new` | Owner's try-first decision: no sign-in until "Save & get PDF". |
| Seller name, country and support email live in `src/lib/site.ts`; the email comes from `NEXT_PUBLIC_SUPPORT_EMAIL` | Polar checks they match the checkout. No domain email exists yet, so pages point to `/contact` until it is set. |
| Policies describe what the code does, not the PRD draft where they differ | No 12-month credit expiry (not implemented); subscription carry-over is one period; processors list only services in use (no QStash/Upstash/Resend/Turnstile). |
| `npm run check:copy` in CI blocks the PRD §6.3 phrases and the old "StayLabel" name in `src/app`, `src/components` | Polar's automated review scans the site. Terms say "get around logins" instead of "bypass". |
| Cookie banner only on marketing pages; `hasAnalyticsConsent()` gates analytics (PR 12) | Guest guide pages set no tracking cookies. |

## Operations (PR 12)

| Decision | Why |
|---|---|
| Private arrival links (`/a/[token]`) are paid-only, expire 23:59 the day after check-out in the property's timezone, and are rendered dynamically with `noindex` | They carry door codes; never cache or index them. Private sections show in the host's language (they are not machine-translated). |
| Cleanup is one daily Vercel Cron route, not a Supabase scheduled function | Storage deletes need the Storage API; one place for all cleanup. Orphan-upload sweeps are left out: uploads always belong to an appliance row and are removed with it. |
| Account deletion is refused while a subscription still renews | Otherwise Polar keeps charging a customer we deleted. |
| Sentry and PostHog load only when their env vars are set; PostHog also needs cookie consent and skips guest pages | Guests never agreed to anything; hosts opt in through the banner. |
