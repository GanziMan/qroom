import { test } from "node:test";
import assert from "node:assert/strict";
import { findForbidden } from "../../scripts/check-copy";

test("forbidden copy is caught", () => {
  assert.deepEqual(findForbidden("We scrape Airbnb listings for you"), ["scrape Airbnb"]);
  assert.equal(findForbidden("Unlimited AI generations!").length, 1);
  assert.equal(findForbidden("Made with StayLabel").length, 1);
  assert.equal(findForbidden("We never copy listing pages.").length, 0);
  assert.equal(findForbidden("Unlock more labels and remove the watermark").length, 0);
});
