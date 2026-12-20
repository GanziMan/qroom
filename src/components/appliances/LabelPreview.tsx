"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Label = {
  idx: number;
  photo_index: number;
  text_original: string | null;
  box: { x: number; y: number; w: number; h: number };
  function_en: string | null;
  action_en: string | null;
  risk: string;
  is_verified: boolean;
};

const RISK_STYLE: Record<string, string> = {
  safe: "border-neutral-900 bg-neutral-900/10",
  caution: "border-amber-600 bg-amber-500/20",
  danger: "border-red-600 bg-red-500/25",
};

/** Read-only result of an analysis: the photo with numbered boxes and the label list. Editing comes with the review screen. */
export function LabelPreview({ applianceId }: { applianceId: string }) {
  const [data, setData] = useState<{ name: string; photoUrl: string | null; primary: number; labels: Label[] } | null>(null);

  useEffect(() => {
    const sb = supabaseBrowser();
    (async () => {
      const { data: app } = await sb.from("appliances").select("name, photo_paths, primary_photo_index").eq("id", applianceId).single();
      const { data: labels } = await sb
        .from("appliance_labels")
        .select("idx, photo_index, text_original, box, function_en, action_en, risk, is_verified")
        .eq("appliance_id", applianceId)
        .order("idx");
      if (!app) return;
      const path = app.photo_paths[app.primary_photo_index] ?? app.photo_paths[0];
      const { data: signed } = path ? await sb.storage.from("uploads").createSignedUrl(path, 3600) : { data: null };
      setData({ name: app.name, photoUrl: signed?.signedUrl ?? null, primary: app.primary_photo_index, labels: (labels ?? []) as Label[] });
    })();
  }, [applianceId]);

  if (!data) return <p className="text-neutral-600">Loading labels…</p>;
  const onPhoto = data.labels.filter((l) => l.photo_index === data.primary);

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">{data.name}</h2>
      {data.photoUrl && (
        <div className="relative w-full">
          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from a private bucket */}
          <img src={data.photoUrl} alt={data.name} className="block w-full rounded-md" />
          {onPhoto.map((l) => (
            <div
              key={l.idx}
              className={`absolute rounded border-2 ${RISK_STYLE[l.risk] ?? RISK_STYLE.safe}`}
              style={{ left: `${l.box.x / 10}%`, top: `${l.box.y / 10}%`, width: `${l.box.w / 10}%`, height: `${l.box.h / 10}%` }}
            >
              <span className="absolute -left-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-900 px-1 text-xs font-bold text-white">
                {l.idx}
              </span>
            </div>
          ))}
        </div>
      )}
      <ol className="flex flex-col gap-2">
        {data.labels.map((l) => (
          <li key={l.idx} className="rounded-md border border-neutral-200 p-3">
            <div className="flex items-center gap-2">
              <span className="font-bold">{l.idx}.</span>
              <span className="font-medium">{l.text_original ?? "(no text)"}</span>
              {l.risk !== "safe" && <span className="rounded bg-amber-100 px-1.5 text-xs text-amber-900">{l.risk}</span>}
              {!l.is_verified && <span className="rounded bg-neutral-100 px-1.5 text-xs text-neutral-700">Please check</span>}
            </div>
            <p className="text-sm text-neutral-700">{l.function_en}</p>
            <p className="text-sm text-neutral-500">{l.action_en}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
