"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** No sections yet: paste the listing/notes for an AI draft, or start from an empty template. */
export function GuideStart({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<null | "draft" | "template">(null);
  const [error, setError] = useState<string | null>(null);

  async function go(kind: "draft" | "template") {
    setBusy(kind);
    setError(null);
    const res = await fetch(`/api/properties/${propertyId}/guide/${kind}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: kind === "draft" ? JSON.stringify({ text }) : "{}",
    });
    setBusy(null);
    if (res.ok) router.refresh();
    else setError((await res.json().catch(() => ({}))).message ?? "Something went wrong.");
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="font-medium">Paste your listing description, house manual or notes</span>
        <textarea
          rows={10}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="rounded-md border border-neutral-300 p-3"
          placeholder="Check-in from 3pm. Wi-Fi: ... Trash goes out on Tuesday ..."
        />
        <span className="text-sm text-neutral-500">We only use what you paste. Missing details become questions for you, never guesses.</span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy !== null || text.trim().length < 20}
          onClick={() => go("draft")}
          className="rounded-md bg-neutral-900 px-4 py-2.5 font-medium text-white disabled:opacity-50"
        >
          {busy === "draft" ? "Writing your guide… (about 20 seconds)" : "Write a draft for me"}
        </button>
        <button type="button" disabled={busy !== null} onClick={() => go("template")} className="rounded-md border px-4 py-2.5 disabled:opacity-50">
          Start from an empty template
        </button>
      </div>
    </div>
  );
}
