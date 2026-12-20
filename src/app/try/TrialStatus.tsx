"use client";

import { useRouter } from "next/navigation";
import { useTrialSession } from "@/components/auth/TrialSession";
import { SaveGate } from "@/components/auth/SaveGate";

export function TrialStatus() {
  const session = useTrialSession();
  const router = useRouter();
  if (session.status === "loading") return <p className="text-neutral-600">Getting things ready…</p>;
  if (session.status === "error") return <p role="alert" className="text-red-700">{session.message}</p>;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-neutral-600">
        {session.user.is_anonymous ? "You're trying Qroom without an account." : "You're signed in."} Photo upload and
        AI labels arrive in the next update.
      </p>
      <SaveGate next="/dashboard" onProceed={() => router.push("/dashboard")} />
    </div>
  );
}
