import sharp, { type OverlayOptions } from "sharp";
import type { NormBox } from "./imageSize";

/**
 * Pass C contact sheet: one tile per control, cropped from the working photo with some context,
 * and the control id drawn in a white band at the top. Ids are drawn from a tiny built-in
 * pixel font (rects only) so rendering needs no system fonts on the server.
 */

const TILE = 240;
const BAND = 34;
const COLS = 4;
const PAD = 0.35; // context around each box, as a share of the box size

// 5x7 glyphs for the characters an id can contain.
const GLYPHS: Record<string, string[]> = {
  c: ["00000", "00000", "01110", "10000", "10000", "10001", "01110"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
};

/** SVG rects spelling `text` with the pixel font, `scale` px per dot. */
export function pixelText(text: string, x: number, y: number, scale: number): string {
  let out = "";
  let cx = x;
  for (const ch of text) {
    const g = GLYPHS[ch];
    if (g) {
      g.forEach((row, ry) => {
        for (let rx = 0; rx < 5; rx++) {
          if (row[rx] === "1") out += `<rect x="${cx + rx * scale}" y="${y + ry * scale}" width="${scale}" height="${scale}"/>`;
        }
      });
    }
    cx += 6 * scale;
  }
  return out;
}

export type SheetItem = { id: string; box: NormBox };

export async function buildContactSheet(
  photo: { jpeg: Buffer; width: number; height: number },
  items: SheetItem[],
): Promise<Buffer> {
  const rows = Math.max(1, Math.ceil(items.length / COLS));
  const cols = Math.min(COLS, Math.max(1, items.length));
  const W = cols * TILE;
  const H = rows * (TILE + BAND);

  const composites: OverlayOptions[] = [];
  let labels = "";

  for (const [i, it] of items.entries()) {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const left = col * TILE;
    const top = row * (TILE + BAND);

    const bx = (it.box.x / 1000) * photo.width;
    const by = (it.box.y / 1000) * photo.height;
    const bw = (it.box.w / 1000) * photo.width;
    const bh = (it.box.h / 1000) * photo.height;
    const px = Math.max(bw, bh) * PAD;
    const x0 = Math.max(0, Math.floor(bx - px));
    const y0 = Math.max(0, Math.floor(by - px));
    const x1 = Math.min(photo.width, Math.ceil(bx + bw + px));
    const y1 = Math.min(photo.height, Math.ceil(by + bh + px));

    const tile = await sharp(photo.jpeg)
      .extract({ left: x0, top: y0, width: Math.max(1, x1 - x0), height: Math.max(1, y1 - y0) })
      .resize(TILE, TILE, { fit: "contain", background: "#808080" })
      .png()
      .toBuffer();
    composites.push({ input: tile, left, top: top + BAND });
    labels += `<rect x="${left}" y="${top}" width="${TILE}" height="${BAND}" fill="#ffffff"/>`;
    labels += `<g fill="#000000">${pixelText(it.id, left + 8, top + 6, 3)}</g>`;
    labels += `<rect x="${left + 0.5}" y="${top + 0.5}" width="${TILE - 1}" height="${TILE + BAND - 1}" fill="none" stroke="#000000"/>`;
  }

  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${labels}</svg>`);
  return sharp({ create: { width: W, height: H, channels: 3, background: "#808080" } })
    .composite([...composites, { input: svg, left: 0, top: 0 }])
    .jpeg({ quality: 88 })
    .toBuffer();
}
