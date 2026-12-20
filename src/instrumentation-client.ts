import { initAnalytics } from "@/lib/analytics";

// Browser error monitoring: only with NEXT_PUBLIC_SENTRY_DSN, no session replay, no PII.
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  import("@sentry/nextjs")
    .then((Sentry) => Sentry.init({ dsn: process.env.NEXT_PUBLIC_SENTRY_DSN, tracesSampleRate: 0 }))
    .catch(() => {});
}

// Product analytics: only after cookie consent, never on guest pages.
initAnalytics();
