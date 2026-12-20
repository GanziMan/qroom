import { rgb, type PDFPage } from "pdf-lib";
import { cropMarks, drawQr, mm, PrintDoc } from "./pdfKit";

/** PRD §4.5-4/5 print layouts. All sizes in mm unless noted. */

const A4 = { w: 210, h: 297 };
const A5 = { w: 148, h: 210 };
const GRAY: [number, number, number] = [0.45, 0.47, 0.5];

export type StickerItem = { name: string; label: string; url: string };

function dashedRoundRect(page: PDFPage, x: number, y: number, w: number, h: number, r: number) {
  // drawSvgPath draws from (x, y) with the SVG y axis pointing down.
  const W = mm(w);
  const H = mm(h);
  const R = mm(r);
  const d = `M ${R} 0 H ${W - R} A ${R} ${R} 0 0 1 ${W} ${R} V ${H - R} A ${R} ${R} 0 0 1 ${W - R} ${H} H ${R} A ${R} ${R} 0 0 1 0 ${H - R} V ${R} A ${R} ${R} 0 0 1 ${R} 0 Z`;
  page.drawSvgPath(d, { x: mm(x), y: mm(y + h), borderColor: rgb(0.65, 0.65, 0.65), borderWidth: 0.3, borderDashArray: [2, 2] });
}

/** A4 sheet of 50x30mm stickers, 3 columns x 4 rows, more pages as needed. */
export async function stickerSheet(opts: {
  propertyName: string;
  hostLang: string;
  items: StickerItem[];
  watermark: boolean;
}): Promise<Uint8Array> {
  const pdf = await PrintDoc.create(`Qroom stickers — ${opts.propertyName}`, opts.hostLang);
  const cols = 3;
  const rows = 4;
  const sw = 50;
  const sh = 30;
  const gap = 5;
  const left = (A4.w - (cols * sw + (cols - 1) * gap)) / 2;
  const top = A4.h - 10 - 12; // margin + title area

  for (let p = 0; p * cols * rows < Math.max(1, opts.items.length); p++) {
    const page = pdf.doc.addPage([mm(A4.w), mm(A4.h)]);
    await pdf.text(page, `Qroom stickers — ${opts.propertyName} · print at 100% (no "fit to page")`, mm(left), mm(A4.h - 16), 8, {
      color: GRAY,
      maxWidth: mm(A4.w - 2 * left),
    });

    const pageItems = opts.items.slice(p * cols * rows, (p + 1) * cols * rows);
    for (const [i, it] of pageItems.entries()) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = left + col * (sw + gap);
      const y = top - (row + 1) * sh - row * gap;
      dashedRoundRect(page, x, y, sw, sh, 2);
      cropMarks(page, mm(x), mm(y), mm(sw), mm(sh));

      drawQr(page, it.url, mm(x + 4), mm(y + (sh - 22) / 2), mm(22));
      const tx = x + 4 + 22 + 1.5;
      const tw = mm(sw - (tx - x) - 2.5);
      const nameSize = await pdf.fitSize(it.name, tw, 9, 6, true);
      await pdf.text(page, it.name, mm(tx), mm(y + sh - 8.5), nameSize, { bold: true, maxWidth: tw });
      await pdf.text(page, "Scan · 스캔", mm(tx), mm(y + sh - 14), 5.5, { color: GRAY, maxWidth: tw });
      await pdf.text(page, "スキャン · 扫码", mm(tx), mm(y + sh - 17), 5.5, { color: GRAY, maxWidth: tw });
      await pdf.text(page, it.label, mm(tx), mm(y + 5), 6, { bold: true });
      if (opts.watermark) await pdf.text(page, "qroom", mm(x + sw - 9), mm(y + 2.2), 4.5, { color: GRAY });
    }
  }
  return pdf.doc.save();
}

/** A5 door/fridge poster with the guide QR. */
export async function posterA5(opts: {
  propertyName: string;
  hostLang: string;
  url: string;
  languages: string[]; // native names
  watermark: boolean;
}): Promise<Uint8Array> {
  const pdf = await PrintDoc.create(`${opts.propertyName} — guest guide`, opts.hostLang);
  const page = pdf.doc.addPage([mm(A5.w), mm(A5.h)]);
  const cx = mm(A5.w / 2);
  const width = mm(A5.w - 24);
  const titleSize = await pdf.fitSize(opts.propertyName, width, 22, 12, true);
  await pdf.text(page, opts.propertyName, cx, mm(A5.h - 26), titleSize, { bold: true, align: "center", maxWidth: width });
  await pdf.text(page, "Welcome! Your guide is one scan away.", cx, mm(A5.h - 35), 11, { align: "center", color: GRAY });
  drawQr(page, opts.url, mm((A5.w - 70) / 2), mm(A5.h - 45 - 70), mm(70));
  await pdf.text(page, "Wi-Fi · Check-in · House guide · Appliances", cx, mm(A5.h - 125), 11, { bold: true, align: "center" });
  await pdf.text(page, "No app needed — scan with your camera", cx, mm(A5.h - 132), 9, { align: "center", color: GRAY });
  await pdf.text(page, opts.languages.join(" · "), cx, mm(A5.h - 142), 8, { align: "center", color: GRAY, maxWidth: width });
  if (opts.watermark) await pdf.text(page, "Made with Qroom", cx, mm(10), 7, { align: "center", color: GRAY });
  cropMarks(page, 0, 0, mm(A5.w), mm(A5.h));
  return pdf.doc.save();
}

/** Two 100x70mm Wi-Fi cards on A4 (one for the fridge, one spare). Blank lines when Wi-Fi isn't filled in yet. */
export async function wifiCards(opts: {
  propertyName: string;
  hostLang: string;
  ssid: string | null;
  password: string | null;
  url: string;
  watermark: boolean;
}): Promise<Uint8Array> {
  const pdf = await PrintDoc.create(`${opts.propertyName} — Wi-Fi`, opts.hostLang);
  const page = pdf.doc.addPage([mm(A4.w), mm(A4.h)]);
  const cw = 100;
  const ch = 70;
  const x = (A4.w - cw) / 2;
  for (const y of [A4.h - 20 - ch, A4.h - 20 - 2 * ch - 15]) {
    dashedRoundRect(page, x, y, cw, ch, 3);
    cropMarks(page, mm(x), mm(y), mm(cw), mm(ch));
    const tx = mm(x + 7);
    const tw = mm(cw - 7 - 30 - 9);
    await pdf.text(page, "Wi-Fi", tx, mm(y + ch - 13), 14, { bold: true });
    await pdf.text(page, "Network", tx, mm(y + ch - 24), 7, { color: GRAY });
    if (opts.ssid) await pdf.text(page, opts.ssid, tx, mm(y + ch - 31), await pdf.fitSize(opts.ssid, tw, 16, 9, true), { bold: true, maxWidth: tw });
    else page.drawLine({ start: { x: tx, y: mm(y + ch - 31) }, end: { x: tx + tw, y: mm(y + ch - 31) }, thickness: 0.5, color: rgb(0.7, 0.7, 0.7) });
    await pdf.text(page, "Password", tx, mm(y + ch - 41), 7, { color: GRAY });
    if (opts.password) {
      const size = Math.min(16, Math.max(8, 16 * (14 / Math.max(14, opts.password.length))));
      await pdf.monoText(page, opts.password, tx, mm(y + ch - 48), size);
    } else page.drawLine({ start: { x: tx, y: mm(y + ch - 48) }, end: { x: tx + tw, y: mm(y + ch - 48) }, thickness: 0.5, color: rgb(0.7, 0.7, 0.7) });
    drawQr(page, opts.url, mm(x + cw - 30 - 5), mm(y + ch - 30 - 12), mm(30));
    await pdf.text(page, "Tap in the guide to copy", mm(x + cw - 20), mm(y + ch - 46), 6, { align: "center", color: GRAY });
    await pdf.text(page, opts.propertyName, tx, mm(y + 7), 7, { color: GRAY, maxWidth: tw });
    if (opts.watermark) await pdf.text(page, "qroom", mm(x + cw - 12), mm(y + 4), 5, { color: GRAY });
  }
  return pdf.doc.save();
}
