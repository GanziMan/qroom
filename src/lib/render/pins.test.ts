import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { layoutPins, PIN_RADIUS } from "./pinLayout";
import { pinsSvg } from "./pins";

test("pins sit at box centres, small boxes at their corner", () => {
  const [big, small] = layoutPins(
    [
      { idx: 1, box: { x: 100, y: 100, w: 400, h: 400 } },
      { idx: 2, box: { x: 800, y: 800, w: 15, h: 15 } },
    ],
    1000,
    1000,
  );
  assert.deepEqual([big.cx, big.cy], [300, 300]);
  assert.deepEqual([small.cx, small.cy], [800, 800]);
});

test("overlapping pins are pushed apart and stay inside the image", () => {
  const pins = Array.from({ length: 6 }, (_, i) => ({ idx: i + 1, box: { x: 0, y: 0, w: 20, h: 20 } }));
  const placed = layoutPins(pins, 400, 300);
  for (const a of placed) {
    assert.ok(a.cx >= PIN_RADIUS && a.cx <= 400 - PIN_RADIUS && a.cy >= PIN_RADIUS && a.cy <= 300 - PIN_RADIUS);
    for (const b of placed) if (a !== b) assert.ok(Math.hypot(a.cx - b.cx, a.cy - b.cy) >= 2 * PIN_RADIUS + 8 - 1e-6);
  }
});

test("pin SVG rasterizes without fonts", async () => {
  const svg = pinsSvg([{ idx: 12, box: { x: 100, y: 100, w: 300, h: 200 }, risk: "danger" }], 700, 500);
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  const meta = await sharp(png).metadata();
  assert.equal(meta.width, 700);
});
