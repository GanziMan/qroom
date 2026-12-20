import { test } from "node:test";
import assert from "node:assert/strict";
import { finalizeLabels, mergeBoxes, mismatchRate, passABoxes } from "./finalize";
import { scoreCase, normText } from "./evalScore";
import type { PassAControl } from "./schemas";

const ctrl = (id: string, over: Partial<PassAControl> = {}): PassAControl => ({
  id,
  photo_index: 0,
  text_original: id.toUpperCase(),
  legible: true,
  kind: "button",
  box_px: { x: 100, y: 100, w: 100, h: 50 },
  shape: "rect",
  function_en: "f",
  action_en: "a",
  risk: "safe",
  confidence: 0.9,
  ...over,
});

test("passABoxes converts pixels on the sent image to 0-1000 and caps at 20", () => {
  const out = passABoxes([ctrl("c1")], [{ width: 1000, height: 500 }]);
  assert.deepEqual(out[0].box, { x: 100, y: 200, w: 100, h: 100 });
  const many = passABoxes(Array.from({ length: 25 }, (_, i) => ctrl(`c${i + 1}`)), [{ width: 1000, height: 500 }]);
  assert.equal(many.length, 20);
  // Bad photo_index falls back to photo 0.
  assert.equal(passABoxes([ctrl("c1", { photo_index: 7 })], [{ width: 1000, height: 500 }])[0].control.photo_index, 0);
});

test("finalize: verified only when every check passes; risk escalates; overlap flagged", () => {
  const a = passABoxes(
    [
      ctrl("c1"),
      ctrl("c2", { box_px: { x: 600, y: 100, w: 100, h: 50 } }),
      ctrl("c3", { box_px: { x: 105, y: 105, w: 90, h: 40 }, confidence: 0.6 }),
      ctrl("c4", { box_px: { x: 600, y: 300, w: 100, h: 50 }, legible: false, text_original: null }),
    ],
    [{ width: 1000, height: 1000 }],
  );
  const merged = mergeBoxes(a, [{ id: "c2", box: [100, 600, 150, 700], confidence: 0.95 }]);
  assert.equal(merged[1].source, "b");
  const labels = finalizeLabels(merged, [
    { id: "c1", match: true, visible_text: "C1", kind_ok: true, risk_hint: "danger", note: "" },
    { id: "c2", match: false, visible_text: "C9", kind_ok: true, risk_hint: "safe", note: "" },
    { id: "c3", match: true, visible_text: "C3", kind_ok: true, risk_hint: "safe", note: "" },
    { id: "c4", match: true, visible_text: null, kind_ok: true, risk_hint: "safe", note: "" },
  ]);
  assert.deepEqual(labels.map((l) => l.idx), [1, 2, 3, 4]);
  assert.equal(labels[0].is_verified, true);
  assert.equal(labels[0].risk, "danger");
  assert.deepEqual(labels[1].flags, ["text_mismatch"]);
  assert.ok(labels[2].flags.includes("overlap"));
  assert.ok(labels[3].flags.includes("illegible"));
  assert.equal(labels[3].text_original, null);
});

test("finalize without Pass C marks everything not_checked", () => {
  const labels = finalizeLabels(mergeBoxes(passABoxes([ctrl("c1")], [{ width: 1000, height: 1000 }]), []), null);
  assert.deepEqual(labels[0].flags, ["not_checked"]);
  assert.equal(labels[0].is_verified, false);
});

test("mismatchRate", () => {
  assert.equal(mismatchRate(null, 5), 0);
  assert.equal(
    mismatchRate(
      [
        { id: "c1", match: false, visible_text: null, kind_ok: true, risk_hint: "safe", note: "" },
        { id: "c2", match: true, visible_text: null, kind_ok: true, risk_hint: "safe", note: "" },
      ],
      2,
    ),
    0.5,
  );
});

test("eval scoring matches by normalized text and measures IoU", () => {
  assert.equal(normText(" 실내 온도 "), "실내온도");
  assert.equal(normText("ＯＮ"), "on");
  const labels = finalizeLabels(
    mergeBoxes(passABoxes([ctrl("c1", { text_original: "실내온도", risk: "safe" }), ctrl("c2", { text_original: "extra" })], [{ width: 1000, height: 1000 }]), []),
    null,
  );
  const s = scoreCase(
    [
      { text: "실내 온도", box: { x: 100, y: 100, w: 100, h: 50 }, risk: "caution" },
      { text: "난방", box: { x: 0, y: 0, w: 10, h: 10 } },
      { text: null, box: { x: 0, y: 0, w: 10, h: 10 } },
    ],
    labels,
  );
  assert.equal(s.expected, 2);
  assert.equal(s.textMatched, 1);
  assert.equal(s.textRecall, 0.5);
  assert.equal(s.textPrecision, 0.5);
  assert.equal(s.meanIou, 1);
  assert.equal(s.riskMisses, 1);
});
