import { test } from "node:test";
import assert from "node:assert/strict";
import { ReviewInput, unconfirmedDanger } from "./review";

test("unconfirmedDanger lists danger labels without a tick", () => {
  const labels = [
    { idx: 1, risk: "safe" },
    { idx: 2, risk: "danger" },
    { idx: 3, risk: "danger" },
  ];
  assert.deepEqual(unconfirmedDanger(labels, [2]), [3]);
  assert.deepEqual(unconfirmedDanger(labels, [2, 3]), []);
});

test("ReviewInput rejects boxes off the 0-1000 scale and unknown risks", () => {
  const label = {
    photo_index: 0,
    text_original: "난방",
    kind: "button",
    box: { x: 10, y: 10, w: 50, h: 50 },
    function_en: "Heating",
    action_en: "Turns heating on",
    risk: "safe",
  };
  assert.ok(ReviewInput.safeParse({ name: "Boiler", labels: [label], steps: [] }).success);
  assert.ok(!ReviewInput.safeParse({ name: "Boiler", labels: [{ ...label, box: { x: 10, y: 10, w: 2000, h: 50 } }], steps: [] }).success);
  assert.ok(!ReviewInput.safeParse({ name: "Boiler", labels: [{ ...label, risk: "fine" }], steps: [] }).success);
});
