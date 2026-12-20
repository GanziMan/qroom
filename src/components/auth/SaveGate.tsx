"use client";

import { useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useTrialSession } from "./TrialSession";

/**
 * The only place the try-first flow asks for an account: "Save & get PDF".
 * Signed-in hosts go straight to `onProceed`. Anonymous visitors link Google to their trial user
 * (same user id, nothing to move); "Use email instead" goes to /login, which adopts the trial.
 */
export function SaveGate({ next, onProceed, label = "Save & get PDF" }: { next: string; onProceed: () => void; label?: string }) {
  const session = useTrialSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const anonymous = session.status === "ready" && session.user.is_anonymous;

  async function save() {
    if (!anonymous) return onProceed();
    setBusy(true);
    setError(null);
    await fetch("/api/auth/link-start", { method: "POST" });
    const redirectTo = new URL("/auth/callback", window.location.origin);
    redirectTo.searchParams.set("next", next);
    const { error } = await supabaseBrowser().auth.linkIdentity({
      provider: "google",
      options: { redirectTo: redirectTo.toString() },
    });
    if (error) {
      setBusy(false);
      setError("Google sign-in didn't start. Try again or use email.");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={save}
        disabled={busy || session.status !== "ready"}
        className="rounded-md bg-neutral-900 px-4 py-2.5 font-medium text-white disabled:opacity-60"
      >
        {anonymous ? `${label} — continue with Google` : label}
      </button>
      {anonymous && (
        <p className="text-sm text-neutral-600">
          Free account, no card. Sign in so you can edit the guide later without reprinting the QR.{" "}
          <Link className="underline" href={`/login?next=${encodeURIComponent(next)}`}>
            Use email instead
          </Link>
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
