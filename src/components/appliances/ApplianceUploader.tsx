"use client";

import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { analysisErrorMessage } from "@/lib/appliances/errors";
import { MAX_PHOTOS } from "@/lib/appliances/paths";
import { compressImage } from "./compressImage";
import { track } from "@/lib/analytics";

type Phase =
  | { step: "pick" }
  | { step: "working"; label: string }
  | { step: "done"; applianceId: string }
  | { step: "failed"; message: string; hint?: string | null; applianceId?: string; upgrade?: boolean };

const HOST_LANGS = [
  ["en", "English"],
  ["ko", "한국어"],
  ["ja", "日本語"],
  ["zh-Hans", "简体中文"],
  ["es", "Español"],
  ["de", "Deutsch"],
  ["fr", "Français"],
  ["pt", "Português"],
] as const;

/**
 * Photo -> AI labels. Used by /try (anonymous, creates "My place") and by the dashboard (propertyId given).
 * Photos are resized in the browser and uploaded straight to Storage with signed URLs.
 */
export function ApplianceUploader({
  propertyId,
  askHostLang = false,
  onDone,
}: {
  propertyId?: string;
  askHostLang?: boolean;
  onDone: (applianceId: string) => React.ReactNode;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [name, setName] = useState("");
  const [hostLang, setHostLang] = useState("en");
  const [phase, setPhase] = useState<Phase>({ step: "pick" });

  async function run(existingId?: string) {
    const sb = supabaseBrowser();
    try {
      let applianceId = existingId;
      if (!applianceId) {
        setPhase({ step: "working", label: "Preparing photos…" });
        const blobs = await Promise.all(files.map((f) => compressImage(f)));
        track("trial_upload_started", { signedIn: Boolean(propertyId) });
        const res = await fetch("/api/appliances", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ propertyId, name, hostLang, photoCount: blobs.length }),
        });
        const body = await res.json();
        if (!res.ok) return setPhase({ step: "failed", message: body.message, upgrade: res.status === 402 });
        applianceId = body.applianceId as string;
        setPhase({ step: "working", label: "Uploading…" });
        for (const [i, u] of (body.uploads as { path: string; token: string }[]).entries()) {
          const { error } = await sb.storage.from("uploads").uploadToSignedUrl(u.path, u.token, blobs[i], { contentType: "image/jpeg" });
          if (error) return setPhase({ step: "failed", message: "Upload failed. Check your connection and try again.", applianceId });
        }
      }

      setPhase({ step: "working", label: "Reading the buttons… this takes about 30-60 seconds." });
      const start = await fetch(`/api/appliances/${applianceId}/analyze`, { method: "POST" });
      if (!start.ok) {
        const body = await start.json().catch(() => ({}));
        return setPhase({ step: "failed", message: body.message ?? "Could not start the analysis.", applianceId, upgrade: start.status === 402 });
      }

      const deadline = Date.now() + 4 * 60_000;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 2500));
        const { data } = await sb.from("appliances").select("status, error, closeup_hint").eq("id", applianceId).single();
        if (data?.status === "needs_review" || data?.status === "ready") {
          track("analysis_completed");
          return setPhase({ step: "done", applianceId });
        }
        if (data?.status === "failed") {
          return setPhase({ step: "failed", message: analysisErrorMessage(data.error), hint: data.closeup_hint, applianceId });
        }
      }
      setPhase({ step: "failed", message: "This is taking longer than usual. Reload the page in a minute to see the result.", applianceId });
    } catch {
      setPhase({ step: "failed", message: "Something went wrong. Please try again." });
    }
  }

  if (phase.step === "done") return <>{onDone(phase.applianceId)}</>;

  if (phase.step === "working") {
    return (
      <p role="status" className="rounded-md bg-neutral-100 p-4 text-neutral-700">
        {phase.label}
      </p>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void run();
      }}
    >
      {phase.step === "failed" && (
        <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          <p>{phase.message}</p>
          {phase.hint && <p className="mt-1">Tip: {phase.hint}</p>}
          {phase.upgrade && (
            <a href="/dashboard/upgrade" className="mt-2 inline-block font-medium underline">
              See plans
            </a>
          )}
        </div>
      )}
      <label className="flex flex-col gap-1">
        <span className="font-medium">Photos of the control panel (1-{MAX_PHOTOS})</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic"
          multiple
          onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS))}
        />
        <span className="text-sm text-neutral-500">Main view first. Add close-ups if the text is small.</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium">What do you call it? (optional)</span>
        <input
          className="rounded-md border border-neutral-300 px-3 py-2"
          value={name}
          maxLength={60}
          placeholder="e.g. Boiler, Washing machine"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {askHostLang && (
        <label className="flex flex-col gap-1">
          <span className="font-medium">Your language</span>
          <select className="rounded-md border border-neutral-300 px-3 py-2" value={hostLang} onChange={(e) => setHostLang(e.target.value)}>
            {HOST_LANGS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={files.length === 0}
          className="rounded-md bg-neutral-900 px-4 py-2.5 font-medium text-white disabled:opacity-50"
        >
          Label it with AI
        </button>
        {phase.step === "failed" && phase.applianceId && !phase.hint && (
          <button type="button" className="rounded-md border px-4 py-2.5" onClick={() => void run(phase.applianceId)}>
            Retry without re-uploading
          </button>
        )}
      </div>
    </form>
  );
}
