import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { textRuns, type FontKey } from "./textRuns";

export const mm = (v: number) => (v * 72) / 25.4;

const FONT_FILES: Record<FontKey | "latinBold" | "mono", string> = {
  latin: "NotoSans-Regular.ttf",
  latinBold: "NotoSans-Bold.ttf",
  mono: "NotoSansMono-Medium.ttf",
  ko: "NotoSansKR-Bold.ttf",
  ja: "NotoSansJP-Bold.ttf",
  sc: "NotoSansSC-Bold.ttf",
};
type FontName = keyof typeof FONT_FILES;

const fileCache = new Map<FontName, Promise<Buffer>>();
function fontBytes(name: FontName) {
  if (!fileCache.has(name)) fileCache.set(name, readFile(path.join(process.cwd(), "assets/fonts", FONT_FILES[name])));
  return fileCache.get(name)!;
}

// Parsed fonts, only to ask "does this font have this character?" for CJK fallback.
const parsedCache = new Map<FontName, Promise<ReturnType<typeof fontkit.create>>>();
function parsed(name: FontName) {
  if (!parsedCache.has(name)) parsedCache.set(name, fontBytes(name).then((b) => fontkit.create(b)));
  return parsedCache.get(name)!;
}
const CJK_ORDER: FontKey[] = ["sc", "ja", "ko"];

/**
 * textRuns() picks a font by script; a Han character the host-language font lacks
 * (e.g. simplified 扫 in the Korean font) falls back to another CJK font that has it.
 */
async function resolveRuns(text: string, hostLang: string): Promise<{ text: string; font: FontKey }[]> {
  const out: { text: string; font: FontKey }[] = [];
  for (const run of textRuns(text, hostLang)) {
    for (const ch of run.text) {
      let font = run.font;
      if (font !== "latin" && !/\s/.test(ch)) {
        const cp = ch.codePointAt(0)!;
        if (!(await parsed(font)).hasGlyphForCodePoint(cp)) {
          for (const alt of CJK_ORDER) {
            if ((await parsed(alt)).hasGlyphForCodePoint(cp)) {
              font = alt;
              break;
            }
          }
        }
      }
      const last = out[out.length - 1];
      if (last && last.font === font) last.text += ch;
      else out.push({ text: ch, font });
    }
  }
  return out;
}

/** A PDF document plus lazily embedded, subset fonts and mixed-script text helpers. */
export class PrintDoc {
  private fonts = new Map<FontName, Promise<PDFFont>>();
  private constructor(
    readonly doc: PDFDocument,
    private hostLang: string,
  ) {}

  static async create(title: string, hostLang: string): Promise<PrintDoc> {
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    doc.setTitle(title);
    doc.setCreator("Qroom");
    doc.setProducer("Qroom");
    return new PrintDoc(doc, hostLang);
  }

  font(name: FontName): Promise<PDFFont> {
    if (!this.fonts.has(name)) this.fonts.set(name, fontBytes(name).then((b) => this.doc.embedFont(b, { subset: true })));
    return this.fonts.get(name)!;
  }

  private async runFonts(text: string, bold: boolean) {
    return Promise.all(
      (await resolveRuns(text, this.hostLang)).map(async (r) => ({
        text: r.text,
        font: await this.font(r.font === "latin" ? (bold ? "latinBold" : "latin") : r.font),
      })),
    );
  }

  async width(text: string, size: number, bold = false): Promise<number> {
    const runs = await this.runFonts(text, bold);
    return runs.reduce((w, r) => w + r.font.widthOfTextAtSize(r.text, size), 0);
  }

  /** Largest size <= max (down to min) at which the text fits maxWidth. */
  async fitSize(text: string, maxWidth: number, max: number, min: number, bold = false): Promise<number> {
    let size = max;
    while (size > min && (await this.width(text, size, bold)) > maxWidth) size -= 0.25;
    return size;
  }

  /** Cut with an ellipsis so the text fits maxWidth at this size. */
  async truncate(text: string, maxWidth: number, size: number, bold = false): Promise<string> {
    if ((await this.width(text, size, bold)) <= maxWidth) return text;
    const chars = Array.from(text);
    while (chars.length > 1 && (await this.width(chars.join("") + "…", size, bold)) > maxWidth) chars.pop();
    return chars.join("") + "…";
  }

  async text(
    page: PDFPage,
    text: string,
    x: number,
    y: number,
    size: number,
    opts: { bold?: boolean; color?: [number, number, number]; align?: "left" | "center"; maxWidth?: number } = {},
  ) {
    let t = text;
    if (opts.maxWidth) t = await this.truncate(t, opts.maxWidth, size, opts.bold);
    const runs = await this.runFonts(t, Boolean(opts.bold));
    let cx = opts.align === "center" ? x - (await this.width(t, size, opts.bold)) / 2 : x;
    const color = rgb(...(opts.color ?? [0.07, 0.09, 0.15]));
    for (const r of runs) {
      page.drawText(r.text, { x: cx, y, size, font: r.font, color });
      cx += r.font.widthOfTextAtSize(r.text, size);
    }
  }

  async monoText(page: PDFPage, text: string, x: number, y: number, size: number) {
    page.drawText(text, { x, y, size, font: await this.font("mono"), color: rgb(0.07, 0.09, 0.15) });
  }
}

/**
 * Vector QR (error correction M, 4-module quiet zone included in `size`).
 * Dark modules are merged into horizontal runs to keep the PDF small.
 */
export function drawQr(page: PDFPage, content: string, x: number, y: number, size: number) {
  const qr = QRCode.create(content, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const quiet = 4;
  const cell = size / (n + 2 * quiet);
  page.drawRectangle({ x, y, width: size, height: size, color: rgb(1, 1, 1) });
  for (let row = 0; row < n; row++) {
    let col = 0;
    while (col < n) {
      if (!qr.modules.get(row, col)) {
        col++;
        continue;
      }
      const start = col;
      while (col < n && qr.modules.get(row, col)) col++;
      page.drawRectangle({
        x: x + (quiet + start) * cell,
        y: y + size - (quiet + row + 1) * cell,
        width: (col - start) * cell + 0.01, // hairline overlap avoids seams in some viewers
        height: cell + 0.01,
        color: rgb(0, 0, 0),
      });
    }
  }
  return { modules: n, moduleMm: (cell * 25.4) / 72 };
}

export function cropMarks(page: PDFPage, x: number, y: number, w: number, h: number) {
  const len = mm(2.5);
  const gap = mm(1);
  const color = rgb(0.6, 0.6, 0.6);
  const t = 0.3;
  for (const [cx, cy, sx, sy] of [
    [x, y, -1, -1],
    [x + w, y, 1, -1],
    [x, y + h, -1, 1],
    [x + w, y + h, 1, 1],
  ] as const) {
    page.drawLine({ start: { x: cx + sx * gap, y: cy }, end: { x: cx + sx * (gap + len), y: cy }, thickness: t, color });
    page.drawLine({ start: { x: cx, y: cy + sy * gap }, end: { x: cx, y: cy + sy * (gap + len) }, thickness: t, color });
  }
}
