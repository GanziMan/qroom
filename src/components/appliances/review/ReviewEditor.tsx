"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CONTROL_KINDS, RISKS } from "@/lib/appliances/types";
import { PinEditor } from "./PinEditor";
import type { EditableLabel, EditableStep } from "./types";
import { track } from "@/lib/analytics";

let seq = 0;
const newKey = () => `k${++seq}`;

/**
 * Host review: fix boxes, texts, explanations, risk and steps, confirm danger labels, approve.
 * Order in the list = number on the pin.
 */
export function ReviewEditor({
  applianceId,
  status,
  initialName,
  photoUrls,
  primaryPhoto,
  initialLabels,
  initialSteps,
}: {
  applianceId: string;
  status: "needs_review" | "ready";
  initialName: string;
  photoUrls: string[];
  primaryPhoto: number;
  initialLabels: Omit<EditableLabel, "key">[];
  initialSteps: { text_en: string; warning: boolean }[];
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [labels, setLabels] = useState<EditableLabel[]>(() => initialLabels.map((l) => ({ ...l, key: newKey() })));
  const [steps, setSteps] = useState<EditableStep[]>(() => initialSteps.map((s) => ({ ...s, key: newKey() })));
  const [photo, setPhoto] = useState(primaryPhoto);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string; upgrade?: boolean } | null>(null);

  const numberOf = useMemo(() => {
    const m = new Map(labels.map((l, i) => [l.key, i + 1]));
    return (key: string) => m.get(key) ?? 0;
  }, [labels]);
  const update = (key: string, patch: Partial<EditableLabel>) =>
    setLabels((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch, is_verified: false } : l)));
  const dangerKeys = labels.filter((l) => l.risk === "danger").map((l) => l.key);
  const allDangerConfirmed = dangerKeys.every((k) => confirmed.has(k));

  function addLabel() {
    const key = newKey();
    setLabels((ls) => [
      ...ls,
      {
        key,
        photo_index: photo,
        text_original: "",
        kind: "button",
        box: { x: 450, y: 450, w: 100, h: 60 },
        shape: "rect",
        function_en: "",
        action_en: "",
        risk: "safe",
        confidence: null,
        is_verified: false,
        is_host_added: true,
      },
    ]);
    setSelected(key);
  }

  function moveLabel(key: string, dir: -1 | 1) {
    setLabels((ls) => {
      const i = ls.findIndex((l) => l.key === key);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= ls.length) return ls;
      const copy = [...ls];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  }

  async function save(): Promise<boolean> {
    const res = await fetch(`/api/appliances/${applianceId}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name,
        labels: labels.map((l) => ({
          photo_index: l.photo_index,
          text_original: l.text_original?.trim() || null,
          kind: l.kind,
          box: l.box,
          shape: l.shape,
          function_en: l.function_en,
          action_en: l.action_en,
          risk: l.risk,
          confidence: l.confidence,
          is_verified: l.is_verified,
          is_host_added: l.is_host_added,
        })),
        steps: steps.filter((s) => s.text_en.trim()).map((s, i) => ({ order: i + 1, text_en: s.text_en, warning: s.warning })),
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setMessage({ kind: "error", text: body.message ?? "Could not save." });
      return false;
    }
    return true;
  }

  async function onSave() {
    setBusy(true);
    setMessage(null);
    if (await save()) setMessage({ kind: "ok", text: "Saved." });
    setBusy(false);
  }

  async function onApprove() {
    setBusy(true);
    setMessage(null);
    if (await save()) {
      const res = await fetch(`/api/appliances/${applianceId}/approve`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirmedDanger: labels.flatMap((l, i) => (confirmed.has(l.key) ? [i + 1] : [])) }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        track("appliance_approved", { republish: status === "ready" });
        router.refresh();
        setMessage({ kind: "ok", text: status === "ready" ? "Published. Guests see the update now." : "Approved. Your QR code is ready." });
      } else setMessage({ kind: "error", text: body.message ?? "Could not approve.", upgrade: res.status === 402 });
    }
    setBusy(false);
  }

  const onPhoto = labels.filter((l) => l.photo_index === photo);

  return (
    <div className="flex flex-col gap-6">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Name</span>
        <input className="rounded-md border border-neutral-300 px-3 py-2" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      </label>

      {photoUrls.length > 1 && (
        <div className="flex gap-2">
          {photoUrls.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setPhoto(i)}
              className={`rounded-md border px-3 py-1 text-sm ${photo === i ? "bg-neutral-900 text-white" : ""}`}
            >
              Photo {i + 1}
            </button>
          ))}
        </div>
      )}
      <PinEditor
        photoUrl={photoUrls[photo]}
        labels={onPhoto}
        numberOf={numberOf}
        selected={selected}
        onSelect={setSelected}
        onChangeBox={(key, box) => update(key, { box })}
      />
      <button type="button" onClick={addLabel} className="self-start rounded-md border px-3 py-1.5 text-sm">
        + Add a label on this photo
      </button>

      <ol className="flex flex-col gap-3">
        {labels.map((l, i) => (
          <li
            key={l.key}
            onClick={() => {
              setSelected(l.key);
              setPhoto(l.photo_index);
            }}
            className={`flex flex-col gap-2 rounded-md border p-3 ${selected === l.key ? "border-sky-500" : "border-neutral-200"}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold">{i + 1}.</span>
              <input
                aria-label="Text on the device"
                className="min-w-0 flex-1 rounded border border-neutral-300 px-2 py-1"
                placeholder="Text exactly as printed (empty if none)"
                value={l.text_original ?? ""}
                onChange={(e) => update(l.key, { text_original: e.target.value })}
              />
              {!l.is_verified && <span className="rounded bg-neutral-100 px-1.5 text-xs text-neutral-700">Please check</span>}
            </div>
            <input
              aria-label="What it is"
              className="rounded border border-neutral-300 px-2 py-1 text-sm"
              placeholder="What it is (plain English)"
              value={l.function_en}
              onChange={(e) => update(l.key, { function_en: e.target.value })}
            />
            <input
              aria-label="What happens"
              className="rounded border border-neutral-300 px-2 py-1 text-sm"
              placeholder="What happens when you use it"
              value={l.action_en}
              onChange={(e) => update(l.key, { action_en: e.target.value })}
            />
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <select value={l.kind} onChange={(e) => update(l.key, { kind: e.target.value as EditableLabel["kind"] })} className="rounded border px-1 py-0.5">
                {CONTROL_KINDS.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <select value={l.risk} onChange={(e) => update(l.key, { risk: e.target.value as EditableLabel["risk"] })} className="rounded border px-1 py-0.5">
                {RISKS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
              <button type="button" className="rounded border px-2" onClick={() => moveLabel(l.key, -1)} aria-label="Move up">
                ↑
              </button>
              <button type="button" className="rounded border px-2" onClick={() => moveLabel(l.key, 1)} aria-label="Move down">
                ↓
              </button>
              <button type="button" className="ml-auto text-red-700 underline" onClick={() => setLabels((ls) => ls.filter((x) => x.key !== l.key))}>
                Delete
              </button>
            </div>
            {l.risk === "danger" && (
              <label className="flex items-center gap-2 rounded bg-red-50 p-2 text-sm text-red-900">
                <input
                  type="checkbox"
                  checked={confirmed.has(l.key)}
                  onChange={(e) =>
                    setConfirmed((s) => {
                      const n = new Set(s);
                      if (e.target.checked) n.add(l.key);
                      else n.delete(l.key);
                      return n;
                    })
                  }
                />
                I checked this on the real device. The text and explanation are correct.
              </label>
            )}
          </li>
        ))}
      </ol>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Steps for guests</h2>
        {steps.map((s, i) => (
          <div key={s.key} className="flex items-center gap-2">
            <span className="w-5 text-sm">{i + 1}.</span>
            <input
              className="flex-1 rounded border border-neutral-300 px-2 py-1 text-sm"
              value={s.text_en}
              maxLength={200}
              onChange={(e) => setSteps((ss) => ss.map((x) => (x.key === s.key ? { ...x, text_en: e.target.value } : x)))}
            />
            <label className="flex items-center gap-1 text-xs">
              <input
                type="checkbox"
                checked={s.warning}
                onChange={(e) => setSteps((ss) => ss.map((x) => (x.key === s.key ? { ...x, warning: e.target.checked } : x)))}
              />
              warning
            </label>
            <button type="button" className="text-sm text-red-700 underline" onClick={() => setSteps((ss) => ss.filter((x) => x.key !== s.key))}>
              Delete
            </button>
          </div>
        ))}
        <button
          type="button"
          className="self-start rounded-md border px-3 py-1.5 text-sm"
          onClick={() => setSteps((ss) => [...ss, { key: newKey(), text_en: "", warning: false }])}
        >
          + Add a step
        </button>
      </section>

      {message && (
        <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "text-red-700" : "text-green-700"}>
          {message.text}
          {message.upgrade && (
            <>
              {" "}
              <a href="/dashboard/upgrade" className="font-medium underline">
                See plans
              </a>
            </>
          )}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {status === "needs_review" && (
          <button type="button" disabled={busy} onClick={onSave} className="rounded-md border px-4 py-2.5 disabled:opacity-60">
            Save draft
          </button>
        )}
        <button
          type="button"
          disabled={busy || !allDangerConfirmed || labels.length === 0}
          onClick={onApprove}
          className="rounded-md bg-neutral-900 px-4 py-2.5 font-medium text-white disabled:opacity-50"
        >
          {status === "ready" ? "Save & publish" : "Approve & get QR"}
        </button>
        {!allDangerConfirmed && <span className="text-sm text-red-700">Confirm every danger label to approve.</span>}
      </div>
    </div>
  );
}
