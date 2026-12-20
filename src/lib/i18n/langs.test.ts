import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceType, pickLang, toGuestLang } from "./langs";

const ALL = ["en", "ko", "ja", "zh-Hans", "es", "de", "fr", "pt"];

test("pickLang follows q-values within the offered languages", () => {
  assert.equal(pickLang("ko-KR,ko;q=0.9,en;q=0.8", ALL, "en"), "ko");
  assert.equal(pickLang("fr;q=0.5,ja;q=0.9", ALL, "en"), "ja");
  assert.equal(pickLang("ja", ["en", "ko"], "ko"), "ko");
  assert.equal(pickLang(null, ["en", "ko"], "ko"), "ko");
  assert.equal(pickLang("xx", ["ko"], "de"), "en");
  assert.equal(pickLang("zh-CN,zh;q=0.9", ALL, "en"), "zh-Hans");
  assert.equal(pickLang("zh-TW,ja;q=0.5", ALL, "en"), "ja");
  assert.equal(pickLang("en;q=0, ko", ALL, "en"), "ko");
});

test("toGuestLang", () => {
  assert.equal(toGuestLang("pt-BR"), "pt");
  assert.equal(toGuestLang("zh-Hant-TW"), null);
  assert.equal(toGuestLang("*"), null);
});

test("deviceType flags bots", () => {
  assert.equal(deviceType("curl/8.0"), "bot");
  assert.equal(deviceType("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile"), "mobile");
  assert.equal(deviceType("Slackbot-LinkExpanding 1.0"), "bot");
  assert.equal(deviceType(null), "unknown");
});
