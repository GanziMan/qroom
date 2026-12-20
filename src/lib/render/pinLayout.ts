import type { NormBox } from "@/lib/ai/imageSize";

/** Pure pin placement for the pin overlay (PRD §4.5-2). Works in output pixels. */

export type PinInput = { idx: number; box: NormBox };
export type PlacedPin = { idx: number; cx: number; cy: number; rect: { x: number; y: number; w: number; h: number } };

export const PIN_RADIUS = 16;
const GAP = 8;

/**
 * Badge at the box centre; small boxes get it on their top-left corner so the control stays visible.
 * Overlapping badges move along a spiral until they are at least GAP apart, staying inside the image.
 */
export function layoutPins(pins: PinInput[], width: number, height: number, r = PIN_RADIUS): PlacedPin[] {
  const placed: PlacedPin[] = [];
  const minDist = 2 * r + GAP;
  const clampX = (x: number) => Math.min(width - r, Math.max(r, x));
  const clampY = (y: number) => Math.min(height - r, Math.max(r, y));

  for (const p of [...pins].sort((a, b) => a.idx - b.idx)) {
    const rect = {
      x: (p.box.x / 1000) * width,
      y: (p.box.y / 1000) * height,
      w: (p.box.w / 1000) * width,
      h: (p.box.h / 1000) * height,
    };
    const small = rect.w < 3 * r || rect.h < 3 * r;
    const ox = small ? rect.x : rect.x + rect.w / 2;
    const oy = small ? rect.y : rect.y + rect.h / 2;

    let cx = clampX(ox);
    let cy = clampY(oy);
    const free = (x: number, y: number) => placed.every((q) => Math.hypot(q.cx - x, q.cy - y) >= minDist);
    for (let step = 1; step <= 200 && !free(cx, cy); step++) {
      const angle = step * 0.6;
      const dist = 4 * step;
      cx = clampX(ox + Math.cos(angle) * dist);
      cy = clampY(oy + Math.sin(angle) * dist);
    }
    placed.push({ idx: p.idx, cx, cy, rect });
  }
  return placed;
}
