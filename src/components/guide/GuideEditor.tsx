"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { track } from "@/lib/analytics";

export type EditorSection = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  items: { label: string; value: string }[];
  is_visible: boolean;
  is_private: boolean;
  sort_order: number;
};

type SaveState = "saved" | "saving" | "error";

/** Section editor with autosave (1s after the last change), visibility/private toggles and ordering. */
export function GuideEditor({
  propertyId,
  initial,
  published,
  guestUrl,
  questions,
}: {
  propertyId: string;
  initial: EditorSection[];
  published: boolean;
  guestUrl: string;
  questions: string[];
}) {
  const router = useRouter();
  const [sections, setSections] = useState(initial);
  const [state, setState] = useState<Record<string, SaveState>>({});
  const [publishing, setPublishing] = useState(false);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach(clearTimeout);
  }, []);

  function persist(s: EditorSection) {
    clearTimeout(timers.current[s.id]);
    setState((st) => ({ ...st, [s.id]: "saving" }));
    timers.current[s.id] = setTimeout(async () => {
      const { error } = await supabaseBrowser()
        .from("guide_sections")
        .update({ title: s.title, body: s.body, items: s.items, is_visible: s.is_visible, is_private: s.is_private, sort_order: s.sort_order })
        .eq("id", s.id);
      setState((st) => ({ ...st, [s.id]: error ? "error" : "saved" }));
    }, 1000);
  }

  function change(id: string, patch: Partial<EditorSection>) {
    setSections((ss) =>
      ss.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s, ...patch };
        persist(next);
        return next;
      }),
    );
  }

  function move(id: string, dir: -1 | 1) {
    setSections((ss) => {
      const i = ss.findIndex((s) => s.id === id);
      const j = i + dir;
      if (j < 0 || j >= ss.length) return ss;
      const copy = [...ss];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy.map((s, k) => {
        const order = (k + 1) * 10;
        if (s.sort_order !== order) persist({ ...s, sort_order: order });
        return { ...s, sort_order: order };
      });
    });
  }

  async function addSection() {
    const { data } = await supabaseBrowser()
      .from("guide_sections")
      .insert({ property_id: propertyId, user_id: (await supabaseBrowser().auth.getUser()).data.user!.id, kind: "custom", title: "New section", sort_order: (sections.length + 1) * 10 })
      .select("id, kind, title, body, items, is_visible, is_private, sort_order")
      .single();
    if (data) setSections((ss) => [...ss, { ...data, items: (data.items ?? []) as EditorSection["items"] }]);
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this section?")) return;
    await supabaseBrowser().from("guide_sections").delete().eq("id", id);
    setSections((ss) => ss.filter((s) => s.id !== id));
  }

  async function publish(on: boolean) {
    setPublishing(true);
    if (on) track("guide_published");
    await fetch(`/api/properties/${propertyId}/publish`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ publish: on }) });
    setPublishing(false);
    router.refresh();
  }

  const anySaving = Object.values(state).includes("saving");
  const anyError = Object.values(state).includes("error");

  return (
    <div className="flex flex-col gap-5">
      {questions.length > 0 && (
        <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-medium">Please fill in:</p>
          <ul className="list-disc pl-5">
            {questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={publishing || anySaving}
          onClick={() => publish(!published)}
          className={published ? "rounded-md border px-4 py-2" : "rounded-md bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-60"}
        >
          {published ? "Unpublish" : "Publish guide"}
        </button>
        {published && (
          <a href={guestUrl} target="_blank" rel="noreferrer" className="text-sm underline">
            Open guest view
          </a>
        )}
        <span className="text-sm text-neutral-500" role="status">
          {anyError ? "Some changes didn't save. Check your connection." : anySaving ? "Saving…" : "All changes saved"}
        </span>
      </div>
      {published && <p className="text-sm text-neutral-500">Edits show up for guests within a few minutes; translations update in the background.</p>}

      {sections.map((s, i) => (
        <section key={s.id} className={`flex flex-col gap-2 rounded-md border p-3 ${s.is_private ? "border-amber-300 bg-amber-50/40" : "border-neutral-200"}`}>
          <div className="flex items-center gap-2">
            <input
              aria-label="Section title"
              value={s.title}
              onChange={(e) => change(s.id, { title: e.target.value })}
              className="min-w-0 flex-1 rounded border border-neutral-300 px-2 py-1 font-semibold"
            />
            <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(s.id, -1)} className="rounded border px-2 disabled:opacity-40">
              ↑
            </button>
            <button type="button" aria-label="Move down" disabled={i === sections.length - 1} onClick={() => move(s.id, 1)} className="rounded border px-2 disabled:opacity-40">
              ↓
            </button>
          </div>
          {s.items.map((it, k) => (
            <div key={k} className="flex gap-2">
              <input
                aria-label="Label"
                value={it.label}
                placeholder="Label"
                onChange={(e) => change(s.id, { items: s.items.map((x, j) => (j === k ? { ...x, label: e.target.value } : x)) })}
                className="w-1/3 rounded border border-neutral-300 px-2 py-1 text-sm"
              />
              <input
                aria-label="Value"
                value={it.value}
                placeholder="Value"
                onChange={(e) => change(s.id, { items: s.items.map((x, j) => (j === k ? { ...x, value: e.target.value } : x)) })}
                className="flex-1 rounded border border-neutral-300 px-2 py-1 text-sm"
              />
              <button type="button" aria-label="Remove item" onClick={() => change(s.id, { items: s.items.filter((_, j) => j !== k) })} className="text-sm text-red-700">
                ✕
              </button>
            </div>
          ))}
          <button type="button" onClick={() => change(s.id, { items: [...s.items, { label: "", value: "" }] })} className="self-start text-sm underline">
            + Add item
          </button>
          <textarea
            aria-label="Text"
            rows={3}
            value={s.body ?? ""}
            onChange={(e) => change(s.id, { body: e.target.value || null })}
            className="rounded border border-neutral-300 p-2 text-sm"
          />
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={s.is_visible} onChange={(e) => change(s.id, { is_visible: e.target.checked })} />
              Show to guests
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={s.is_private} onChange={(e) => change(s.id, { is_private: e.target.checked })} />
              Private (door codes: only on the private arrival link)
            </label>
            <button type="button" onClick={() => remove(s.id)} className="ml-auto text-red-700 underline">
              Delete
            </button>
          </div>
        </section>
      ))}
      <button type="button" onClick={addSection} className="self-start rounded-md border px-3 py-1.5 text-sm">
        + Add a section
      </button>
    </div>
  );
}
