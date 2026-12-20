import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import type { NormBox } from "@/lib/ai/imageSize";
import { layoutPins, PIN_RADIUS } from "./pinLayout";
import { pixelText } from "./pixelFont";

/** S6: language-neutral pin image (boxes + numbered badges), 1400px WebP. */

export const PINS_MAX_EDGE = 1400;

const FILL: Record<string, string> = {
  safe: "rgba(17,24,39,0.10)",
  caution: "rgba(217,119,6,0.18)",
  danger: "rgba(220,38,38,0.22)",
};

export type PinLabel = { idx: number; box: NormBox; risk: string };

export function pinsSvg(labels: PinLabel[], width: number, height: number): string {
  const placed = layoutPins(labels, width, height);
  const risk = new Map(labels.map((l) => [l.idx, l.risk]));
  let body = "";
  for (const p of placed) {
    body += `<rect x="${p.rect.x.toFixed(1)}" y="${p.rect.y.toFixed(1)}" width="${p.rect.w.toFixed(1)}" height="${p.rect.h.toFixed(1)}" rx="6" fill="${FILL[risk.get(p.idx) ?? "safe"] ?? FILL.safe}" stroke="#111827" stroke-opacity="0.9" stroke-width="2.5"/>`;
  }
  for (const p of placed) {
    const text = String(p.idx);
    const scale = text.length > 1 ? 2 : 3; // two digits must fit inside the badge
    const tw = text.length * 6 * scale - scale;
    const th = 7 * scale;
    body += `<circle cx="${p.cx.toFixed(1)}" cy="${p.cy.toFixed(1)}" r="${PIN_RADIUS}" fill="#111827" stroke="#ffffff" stroke-width="2"/>`;
    body += `<g fill="#ffffff">${pixelText(text, Math.round(p.cx - tw / 2), Math.round(p.cy - th / 2), scale)}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`;
}

/** Returns the WebP and a short content hash for an immutable file name. */
export async function renderPins(photoJpeg: Buffer, labels: PinLabel[]): Promise<{ webp: Buffer; hash: string }> {
  const base = sharp(photoJpeg).rotate().resize({ width: PINS_MAX_EDGE, height: PINS_MAX_EDGE, fit: "inside", withoutEnlargement: true });
  const { data, info } = await base.toBuffer({ resolveWithObject: true });
  const svg = Buffer.from(pinsSvg(labels, info.width, info.height));
  const webp = await sharp(data).composite([{ input: svg, left: 0, top: 0 }]).webp({ quality: 80 }).toBuffer();
  return { webp, hash: createHash("sha256").update(webp).digest("hex").slice(0, 12) };
}

