import { test } from "node:test";
import assert from "node:assert/strict";
import { textRuns } from "./textRuns";

test("mixed scripts split into font runs, punctuation stays with its run", () => {
  assert.deepEqual(textRuns("Scan · 스캔 · スキャン · 扫码", "en"), [
    { text: "Scan · ", font: "latin" },
    { text: "스캔 · ", font: "ko" },
    { text: "スキャン · ", font: "ja" },
    { text: "扫码", font: "sc" },
  ]);
  assert.deepEqual(textRuns("給湯 40°C", "ja"), [
    { text: "給湯 ", font: "ja" },
    { text: "40°C", font: "latin" },
  ]);
  assert.deepEqual(textRuns("보일러", "ko"), [{ text: "보일러", font: "ko" }]);
});
