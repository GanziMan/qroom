import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { posterA5, stickerSheet, wifiCards } from "./layouts";
import { drawQr, mm } from "./pdfKit";

const url = (i: number) => `https://qroom-abc123.vercel.app/q/Ab3dE${String(i).padStart(2, "0")}`;

test("sticker sheet: 12 per A4 page, extra pages added", async () => {
  const items = Array.from({ length: 13 }, (_, i) => ({ name: ["보일러", "エアコン", "电饭煲", "Washer"][i % 4], label: `A${i + 1}`, url: url(i) }));
  const doc = await PDFDocument.load(await stickerSheet({ propertyName: "망원 스튜디오", hostLang: "ko", items, watermark: true }));
  assert.equal(doc.getPageCount(), 2);
  const { width, height } = doc.getPage(0).getSize();
  assert.ok(Math.abs(width - mm(210)) < 0.5 && Math.abs(height - mm(297)) < 0.5);
});

test("22mm sticker QR keeps modules >= 0.5mm for a typical URL", async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  const { moduleMm } = drawQr(page, url(1), 0, 0, mm(22));
  assert.ok(moduleMm >= 0.5, `module ${moduleMm.toFixed(2)}mm`);
});

test("poster and Wi-Fi cards render", async () => {
  const poster = await PDFDocument.load(
    await posterA5({ propertyName: "Mangwon Studio", hostLang: "en", url: url(2), languages: ["English", "한국어"], watermark: false }),
  );
  assert.equal(poster.getPageCount(), 1);
  const wifi = await PDFDocument.load(
    await wifiCards({ propertyName: "P", hostLang: "ja", ssid: null, password: null, url: url(3), watermark: true }),
  );
  assert.equal(wifi.getPageCount(), 1);
});
