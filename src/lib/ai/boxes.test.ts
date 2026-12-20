import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseBox, clampBox, fromYxyx, iou, overlapOfSmaller } from "./boxes";
import { claudeResizedSize } from "./imageSize";

test("iou", () => {
  assert.equal(iou({ x: 0, y: 0, w: 10, h: 10 }, { x: 0, y: 0, w: 10, h: 10 }), 1);
  assert.equal(iou({ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 20, w: 10, h: 10 }), 0);
  assert.equal(iou({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 0, w: 10, h: 10 }), 50 / 150);
});

test("overlapOfSmaller: small box inside big one", () => {
  assert.equal(overlapOfSmaller({ x: 0, y: 0, w: 100, h: 100 }, { x: 10, y: 10, w: 20, h: 20 }), 1);
});

test("clampBox keeps boxes inside, enforces min size, drops off-image", () => {
  assert.deepEqual(clampBox({ x: -10, y: 990, w: 50, h: 30 }), { x: 0, y: 985, w: 40, h: 15 });
  assert.deepEqual(clampBox({ x: 100, y: 100, w: 2, h: 2 }), { x: 100, y: 100, w: 15, h: 15 });
  assert.equal(clampBox({ x: 1200, y: 100, w: 50, h: 50 }), null);
});

test("fromYxyx", () => {
  assert.deepEqual(fromYxyx([100, 200, 150, 260]), { x: 200, y: 100, w: 60, h: 50 });
  assert.equal(fromYxyx([100, 200, 90, 260]), null);
  assert.equal(fromYxyx([1, 2, 3]), null);
  assert.equal(fromYxyx(null), null);
});

test("chooseBox prefers confidence and flags far-apart boxes", () => {
  const a = { box: { x: 100, y: 100, w: 50, h: 50 }, confidence: 0.6 };
  assert.equal(chooseBox(a, null).source, "a");
  const near = chooseBox(a, { box: { x: 110, y: 105, w: 50, h: 50 }, confidence: 0.9 });
  assert.equal(near.source, "b");
  assert.equal(near.disagree, false);
  const far = chooseBox(a, { box: { x: 600, y: 600, w: 50, h: 50 }, confidence: 0.3 });
  assert.equal(far.source, "a");
  assert.equal(far.disagree, true);
});

test("claudeResizedSize stays within Claude's limits", () => {
  assert.deepEqual(claudeResizedSize(1000, 750), { width: 1000, height: 750 });
  for (const [w, h] of [[2000, 1500], [1500, 2000], [4032, 3024], [2000, 400]]) {
    const r = claudeResizedSize(w, h);
    assert.ok(Math.ceil(r.width / 28) * 28 <= 2576 && Math.ceil(r.height / 28) * 28 <= 2576);
    assert.ok(Math.ceil(r.width / 28) * Math.ceil(r.height / 28) <= 4784, `${w}x${h} -> ${r.width}x${r.height}`);
    assert.ok(Math.abs(r.width / r.height - w / h) < 0.01);
  }
});
