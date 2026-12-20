"use client";

import { useSyncExternalStore } from "react";
import { initAnalytics } from "@/lib/analytics";

const KEY = "qroom-consent";
type Consent = "accepted" | "declined" | null;

function read(): Consent {
  const v = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
  return v === "accepted" || v === "declined" ? v : null;
}
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function set(v: Exclude<Consent, null>) {
  localStorage.setItem(KEY, v);
  listeners.forEach((l) => l());
}

/** True only after the visitor accepted optional analytics. Analytics code must check this. */
export function hasAnalyticsConsent(): boolean {
  return read() === "accepted";
}

/**
 * Consent for optional analytics (GDPR/UK). Essential cookies (sign-in) don't need it, and the
 * site works the same after "Decline".
 */
export function CookieBanner() {
  const consent = useSyncExternalStore(subscribe, read, () => "declined" as Consent);
  if (consent) return null;
  return (
    <div role="dialog" aria-label="Cookies" className="fixed inset-x-0 bottom-0 z-50 border-t border-neutral-200 bg-white p-4 text-sm shadow-lg">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3">
        <p className="flex-1">
          We use essential cookies to keep you signed in. With your OK we also use privacy-friendly analytics to improve Qroom.{" "}
          <a href="/privacy#cookies" className="underline">
            Details
          </a>
        </p>
        <button type="button" onClick={() => set("declined")} className="rounded-md border px-3 py-1.5">
          Decline
        </button>
        <button type="button" onClick={() => {
            set("accepted");
            initAnalytics();
          }} className="rounded-md bg-neutral-900 px-3 py-1.5 text-white">
          Accept
        </button>
      </div>
    </div>
  );
}
