import { test } from "node:test";
import assert from "node:assert/strict";
import { draftToSections, templateSections } from "./draft";

test("door codes move to a private section, empty kinds stay", () => {
  const rows = draftToSections(
    {
      property_name_guess: null,
      sections: [
        { kind: "welcome", title: "환영해요", body: "편히 쉬세요", items: [] },
        { kind: "checkin", title: "체크인", body: "", items: [{ label: "시간", value: "15:00" }, { label: "PRIVATE: 도어락", value: "1234*" }] },
        { kind: "wifi", title: "와이파이", body: "", items: [{ label: "Network", value: "" }] },
      ],
      questions_for_host: ["와이파이 비밀번호는?"],
    },
    "ko",
  );
  assert.deepEqual(rows.map((r) => [r.kind, r.is_private]), [["welcome", false], ["checkin", false], ["checkin", true], ["wifi", false]]);
  assert.deepEqual(rows[1].items, [{ label: "시간", value: "15:00" }]);
  assert.deepEqual(rows[2].items, [{ label: "도어락", value: "1234*" }]);
  assert.equal(rows[2].title, "도착 안내 (비공개)");
  assert.equal(rows[1].body, null);
});

test("template has wifi fields the Wi-Fi card can read", () => {
  const wifi = templateSections("ja").find((s) => s.kind === "wifi")!;
  assert.deepEqual(wifi.items.map((i) => i.label), ["Network", "Password"]);
});
