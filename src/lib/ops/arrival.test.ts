import { test } from "node:test";
import assert from "node:assert/strict";
import { arrivalExpiry, isValidDate } from "./arrival";

test("expiry is 23:59 local the day after checkout", () => {
  assert.equal(arrivalExpiry("2026-12-26", "Asia/Seoul").toISOString(), "2026-12-27T14:59:00.000Z");
  assert.equal(arrivalExpiry("2026-12-31", "UTC").toISOString(), "2027-01-01T23:59:00.000Z");
  assert.equal(arrivalExpiry("2026-07-10", "Europe/Berlin").toISOString(), "2026-07-11T21:59:00.000Z");
});

test("date validation", () => {
  assert.ok(isValidDate("2026-12-26"));
  assert.ok(!isValidDate("26/12/2026"));
  assert.ok(!isValidDate(undefined));
});
