import { CLAUDE_IMAGE_LIMITS } from "./models";

/**
 * Size Claude resizes an image to before it sees it (port of Anthropic's documented algorithm).
 * We resize to this size ourselves before sending, ask for pixel coordinates on that image,
 * and convert to our 0-1000 normalized boxes in code. Claude is weaker with normalized coordinates.
 */
export function claudeResizedSize(
  width: number,
  height: number,
  maxEdge: number = CLAUDE_IMAGE_LIMITS.maxEdge,
  maxTokens: number = CLAUDE_IMAGE_LIMITS.maxVisualTokens,
): { width: number; height: number } {
  const fits = (w: number, h: number) =>
    Math.ceil(w / 28) * 28 <= maxEdge &&
    Math.ceil(h / 28) * 28 <= maxEdge &&
    Math.ceil(w / 28) * Math.ceil(h / 28) <= maxTokens;

  if (fits(width, height)) return { width, height };
  if (height > width) {
    const r = claudeResizedSize(height, width, maxEdge, maxTokens);
    return { width: r.height, height: r.width };
  }
  const aspect = width / height;
  let lo = 1;
  let hi = width;
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(mid, Math.max(roundHalfEven(mid / aspect), 1))) lo = mid;
    else hi = mid;
  }
  return { width: lo, height: Math.max(roundHalfEven(lo / aspect), 1) };
}

/** Python's round(): exact halves go to the even neighbour, as the API does. */
function roundHalfEven(x: number): number {
  const f = Math.floor(x);
  const diff = x - f;
  if (diff > 0.5) return f + 1;
  if (diff < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

export type PixelBox = { x: number; y: number; w: number; h: number };
export type NormBox = { x: number; y: number; w: number; h: number }; // 0-1000

/** Pixel box on the image we sent -> 0-1000 box, clamped, min size 15 units (1.5%). */
export function pixelToNorm(b: PixelBox, imgW: number, imgH: number): NormBox {
  const clamp = (v: number) => Math.min(1000, Math.max(0, v));
  const x = clamp((b.x / imgW) * 1000);
  const y = clamp((b.y / imgH) * 1000);
  const w = Math.max(15, Math.min(1000 - x, (b.w / imgW) * 1000));
  const h = Math.max(15, Math.min(1000 - y, (b.h / imgH) * 1000));
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

/** Gemini [ymin, xmin, ymax, xmax] (0-1000) -> our {x,y,w,h}. */
export function geminiToNorm([ymin, xmin, ymax, xmax]: [number, number, number, number]): NormBox {
  return { x: xmin, y: ymin, w: Math.max(15, xmax - xmin), h: Math.max(15, ymax - ymin) };
}
