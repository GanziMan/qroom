import type { NormBox } from "./imageSize";

/** Pure box math on 0-1000 boxes. No I/O, safe to unit test. */

export function area(b: NormBox): number {
  return Math.max(0, b.w) * Math.max(0, b.h);
}

export function intersection(a: NormBox, b: NormBox): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

export function iou(a: NormBox, b: NormBox): number {
  const i = intersection(a, b);
  const u = area(a) + area(b) - i;
  return u > 0 ? i / u : 0;
}

/** Share of the smaller box covered by the other one (PRD §4.5-1 "교차 면적 > 70%"). */
export function overlapOfSmaller(a: NormBox, b: NormBox): number {
  const s = Math.min(area(a), area(b));
  return s > 0 ? intersection(a, b) / s : 0;
}

export function center(b: NormBox): { x: number; y: number } {
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
}

/** Clamp into the image and enforce the 15-unit (1.5%) minimum size. Null if it lies entirely outside the image. */
export function clampBox(b: NormBox): NormBox | null {
  const x0 = Math.max(0, Math.min(1000, b.x));
  const y0 = Math.max(0, Math.min(1000, b.y));
  const x1 = Math.max(0, Math.min(1000, b.x + b.w));
  const y1 = Math.max(0, Math.min(1000, b.y + b.h));
  if (x1 - x0 <= 0 || y1 - y0 <= 0) return null; // entirely off the image
  const w = Math.max(15, x1 - x0);
  const h = Math.max(15, y1 - y0);
  const x = Math.min(x0, 1000 - w);
  const y = Math.min(y0, 1000 - h);
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

/** Gemini [ymin, xmin, ymax, xmax] -> {x,y,w,h}; null if malformed. */
export function fromYxyx(v: number[] | null | undefined): NormBox | null {
  if (!v || v.length !== 4 || v.some((n) => !Number.isFinite(n))) return null;
  const [ymin, xmin, ymax, xmax] = v;
  if (ymax <= ymin || xmax <= xmin) return null;
  return { x: xmin, y: ymin, w: xmax - xmin, h: ymax - ymin };
}

export function toYxyx(b: NormBox): [number, number, number, number] {
  return [b.y, b.x, b.y + b.h, b.x + b.w];
}

/**
 * Pick between Pass A and Pass B boxes (PRD §4.5-1): the higher-confidence one wins,
 * and if their centres are further apart than the box size, flag it for the host.
 */
export function chooseBox(
  a: { box: NormBox; confidence: number },
  b: { box: NormBox; confidence: number } | null,
): { box: NormBox; source: "a" | "b"; disagree: boolean } {
  if (!b) return { box: a.box, source: "a", disagree: false };
  const ca = center(a.box);
  const cb = center(b.box);
  const dist = Math.hypot(ca.x - cb.x, ca.y - cb.y);
  const size = Math.max(a.box.w, a.box.h, b.box.w, b.box.h);
  const disagree = dist > size;
  return b.confidence >= a.confidence
    ? { box: b.box, source: "b", disagree }
    : { box: a.box, source: "a", disagree };
}
