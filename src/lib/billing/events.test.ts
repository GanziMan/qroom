import { test } from "node:test";
import assert from "node:assert/strict";
import { orderCredits, productKeyFor, subscriptionRowStatus, userIdFrom } from "./events";

test("subscription status mapping", () => {
  assert.equal(subscriptionRowStatus("subscription.active", "active", false), "active");
  assert.equal(subscriptionRowStatus("subscription.canceled", "active", true), "canceled");
  assert.equal(subscriptionRowStatus("subscription.updated", "past_due", false), "past_due");
  assert.equal(subscriptionRowStatus("subscription.updated", "canceled", false), "revoked");
  assert.equal(subscriptionRowStatus("subscription.revoked", "active", false), "revoked");
});

test("order credits by billing reason", () => {
  assert.equal(orderCredits("lifetime_1", "purchase"), 10);
  assert.equal(orderCredits("pro_3_m", "subscription_create"), 50);
  assert.equal(orderCredits("pro_1_y", "subscription_cycle"), 240);
  assert.equal(orderCredits("pro_1_m", "subscription_update"), 0);
  assert.equal(orderCredits(null, "purchase"), 0);
});

test("product key and user id", () => {
  assert.equal(productKeyFor("abc", (id) => (id === "abc" ? "pro_1_m" : undefined)), "pro_1_m");
  assert.equal(productKeyFor("zzz", () => undefined), null);
  assert.equal(productKeyFor(null, () => "pro_1_m"), null);
  assert.equal(userIdFrom("00000000-0000-0000-0000-0000000000a1"), "00000000-0000-0000-0000-0000000000a1");
  assert.equal(userIdFrom("someone@example.com"), null);
  assert.equal(userIdFrom(undefined), null);
});
