"use client";

import type { PostHog } from "posthog-js";

/**
 * PostHog, loaded only when NEXT_PUBLIC_POSTHOG_KEY is set, the visitor accepted analytics
 * in the cookie banner, and the page is not a guest page (/g, /a, /q). Events are no-ops otherwise.
 */
const CONSENT_KEY = "qroom-consent";
let ph: PostHog | null = null;
let loading = false;

export type AnalyticsEvent =
  | "trial_upload_started"
  | "analysis_completed"
  | "appliance_approved"
  | "guide_published"
  | "checkout_started"
  | "sticker_pdf_downloaded";

export function initAnalytics(): void {
  if (typeof window === "undefined" || ph || loading) return;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key || localStorage.getItem(CONSENT_KEY) !== "accepted") return;
  if (/^\/(g|a|q)\//.test(window.location.pathname)) return;
  loading = true;
  import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(key, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://eu.i.posthog.com",
        capture_pageview: "history_change",
        person_profiles: "identified_only",
        disable_session_recording: true,
      });
      ph = posthog;
    })
    .catch(() => {})
    .finally(() => {
      loading = false;
    });
}

export function track(event: AnalyticsEvent, props?: Record<string, string | number | boolean>): void {
  ph?.capture(event, props);
}
