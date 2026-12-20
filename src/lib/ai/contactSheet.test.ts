import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { buildContactSheet } from "./contactSheet";
import { pixelText } from "@/lib/render/pixelFont";

test("pixelText draws only known glyphs", () => {
  assert.ok(pixelText("c12", 0, 0, 2).includes("<rect"));
  assert.equal(pixelText("?", 0, 0, 2), "");
});

test("contact sheet has one tile per control in a 4-column grid", async () => {
  const jpeg = await sharp({ create: { width: 800, height: 600, channels: 3, background: "#3366aa" } }).jpeg().toBuffer();
  const items = Array.from({ length: 5 }, (_, i) => ({ id: `c${i + 1}`, box: { x: i * 150, y: 100, w: 120, h: 80 } }));
  const sheet = await buildContactSheet({ jpeg, width: 800, height: 600 }, items);
  const meta = await sharp(sheet).metadata();
  assert.equal(meta.width, 4 * 240);
  assert.equal(meta.height, 2 * (240 + 34));
});
