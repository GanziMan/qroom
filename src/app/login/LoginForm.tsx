"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

type Step = "email" | "code";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const callbackUrl = () => {
    const u = new URL("/auth/callback", window.location.origin);
    u.searchParams.set("next", next);
    return u.toString();
  };

  // If the visitor has an anonymous trial, remember it so it can be moved into the account.
  const rememberTrial = () => fetch("/api/auth/link-start", { method: "POST" }).catch(() => undefined);

  async function signInWithGoogle() {
    setBusy(true);
    setError(null);
    await rememberTrial();
    const { error } = await supabaseBrowser().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) {
      setError(error.message);
      setBusy(false);
    }
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    await rememberTrial();
    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true, emailRedirectTo: callbackUrl() },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setStep("code");
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabaseBrowser().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (error) {
      setBusy(false);
      setError("That code didn't work. Check the latest email and try again.");
      return;
    }
    await fetch("/api/auth/adopt", { method: "POST" }).catch(() => undefined);
    router.replace(next);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={busy}
        className="rounded-md border border-neutral-300 px-4 py-2.5 font-medium hover:bg-neutral-50 disabled:opacity-60"
      >
        Continue with Google
      </button>

      <div className="flex items-center gap-3 text-xs text-neutral-500">
        <span className="h-px flex-1 bg-neutral-200" /> or <span className="h-px flex-1 bg-neutral-200" />
      </div>

      {step === "email" ? (
        <form onSubmit={sendCode} className="flex flex-col gap-3">
          <label className="text-sm font-medium" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-md border border-neutral-300 px-3 py-2"
          />
          <button type="submit" disabled={busy} className="rounded-md bg-neutral-900 px-4 py-2.5 font-medium text-white disabled:opacity-60">
            Email me a sign-in code
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="flex flex-col gap-3">
          <p className="text-sm text-neutral-700">
            We sent a 6-digit code to <strong>{email}</strong>. You can also tap the link in that email.
          </p>
          <label className="text-sm font-medium" htmlFor="code">
            Code
          </label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="rounded-md border border-neutral-300 px-3 py-2 tracking-[0.4em]"
          />
          <button type="submit" disabled={busy} className="rounded-md bg-neutral-900 px-4 py-2.5 font-medium text-white disabled:opacity-60">
            Sign in
          </button>
          <button type="button" onClick={() => setStep("email")} className="text-sm text-neutral-600 underline">
            Use a different email
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
