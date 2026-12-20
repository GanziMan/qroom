import { chooseBox, clampBox, fromYxyx, overlapOfSmaller } from "./boxes";
import type { NormBox } from "./imageSize";
import type { PassAControl, PassBOutput, PassCOutput } from "./schemas";
import type { RISKS } from "@/lib/appliances/types";

/** Pure post-processing (S5). No I/O, so the eval script and unit tests run it directly. */

type Risk = (typeof RISKS)[number];
const RISK_ORDER: Risk[] = ["safe", "caution", "danger"];
export const MAX_CONTROLS = 20;

export type LabelFlag =
  | "box_disagree" // Pass A and Pass B boxes far apart
  | "overlap" // heavily overlaps a more confident box
  | "text_mismatch" // Pass C saw different text
  | "kind_mismatch"
  | "not_checked" // Pass C did not run or failed
  | "illegible"
  | "low_confidence";

export type LabelDraft = {
  idx: number; // 1..N shown to guests
  id: string; // c1..cN from Pass A
  photo_index: number;
  text_original: string | null;
  legible: boolean;
  kind: PassAControl["kind"];
  box: NormBox;
  box_source: "a" | "b";
  shape: "rect" | "circle";
  function_en: string;
  action_en: string;
  risk: Risk;
  confidence: number;
  is_verified: boolean;
  visible_text: string | null; // what Pass C read, for the review screen
  flags: LabelFlag[];
};

export function maxRisk(a: Risk, b: Risk): Risk {
  return RISK_ORDER.indexOf(a) >= RISK_ORDER.indexOf(b) ? a : b;
}

/** Pass A controls -> clamped 0-1000 boxes using the size of the image Claude saw. */
export function passABoxes(
  controls: PassAControl[],
  sentSizes: { width: number; height: number }[],
): { control: PassAControl; box: NormBox }[] {
  const out: { control: PassAControl; box: NormBox }[] = [];
  for (const c of controls.slice(0, MAX_CONTROLS)) {
    const pi = c.photo_index >= 0 && c.photo_index < sentSizes.length ? c.photo_index : 0;
    const { width, height } = sentSizes[pi];
    const box = clampBox({
      x: (c.box_px.x / width) * 1000,
      y: (c.box_px.y / height) * 1000,
      w: (c.box_px.w / width) * 1000,
      h: (c.box_px.h / height) * 1000,
    });
    if (box) out.push({ control: { ...c, photo_index: pi }, box });
  }
  return out;
}

export function mergeBoxes(
  a: { control: PassAControl; box: NormBox }[],
  b: PassBOutput["boxes"],
): { control: PassAControl; box: NormBox; source: "a" | "b"; disagree: boolean }[] {
  const byId = new Map(b.map((x) => [x.id, x]));
  return a.map(({ control, box }) => {
    const hit = byId.get(control.id);
    const bBox = hit ? clampBox(fromYxyx(hit.box) ?? { x: -1, y: -1, w: 0, h: 0 }) : null;
    const pick = chooseBox(
      { box, confidence: control.confidence },
      bBox && hit ? { box: bBox, confidence: hit.confidence } : null,
    );
    return { control, ...pick };
  });
}

export function finalizeLabels(
  merged: { control: PassAControl; box: NormBox; source: "a" | "b"; disagree: boolean }[],
  verify: PassCOutput["results"] | null,
): LabelDraft[] {
  const checks = new Map((verify ?? []).map((r) => [r.id, r]));
  const drafts: LabelDraft[] = merged.map((m, i) => {
    const c = m.control;
    const check = checks.get(c.id);
    const flags: LabelFlag[] = [];
    if (m.disagree) flags.push("box_disagree");
    if (!c.legible || c.text_original == null) flags.push("illegible");
    if (c.confidence < 0.5) flags.push("low_confidence");
    if (!check) flags.push("not_checked");
    else {
      if (!check.match) flags.push("text_mismatch");
      if (!check.kind_ok) flags.push("kind_mismatch");
    }
    return {
      idx: i + 1,
      id: c.id,
      photo_index: c.photo_index,
      text_original: c.legible ? c.text_original : null,
      legible: c.legible,
      kind: c.kind,
      box: m.box,
      box_source: m.source,
      shape: c.shape,
      function_en: c.function_en,
      action_en: c.action_en,
      // Safety first: take the higher of Pass A's risk and Pass C's hint.
      risk: check ? maxRisk(c.risk, check.risk_hint) : c.risk,
      confidence: Math.max(0, Math.min(1, c.confidence)),
      is_verified: false,
      visible_text: check?.visible_text ?? null,
      flags,
    };
  });

  // Heavy overlap on the same photo: the less confident box needs a look.
  for (let i = 0; i < drafts.length; i++) {
    for (let j = i + 1; j < drafts.length; j++) {
      const a = drafts[i];
      const b = drafts[j];
      if (a.photo_index !== b.photo_index || overlapOfSmaller(a.box, b.box) <= 0.7) continue;
      const loser = a.confidence < b.confidence ? a : b;
      if (!loser.flags.includes("overlap")) loser.flags.push("overlap");
    }
  }

  for (const d of drafts) d.is_verified = d.flags.length === 0;
  return drafts;
}

/** Share of checked controls Pass C rejected (PRD S4: > 40% triggers one Pass A retry). */
export function mismatchRate(verify: PassCOutput["results"] | null, total: number): number {
  if (!verify || total === 0) return 0;
  return verify.filter((r) => !r.match).length / total;
}
