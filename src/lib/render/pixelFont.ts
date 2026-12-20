/**
 * Tiny 5x7 pixel font drawn as SVG rects, so server-side rendering (sharp/librsvg)
 * needs no installed fonts. Covers only what ids and pin numbers use.
 */

// 5x7 glyphs for the characters an id can contain.
export const GLYPHS: Record<string, string[]> = {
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

