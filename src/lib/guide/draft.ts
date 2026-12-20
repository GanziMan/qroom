import type { DraftGuideOutput } from "@/lib/ai/schemas";

export type SectionInsert = {
  kind: string;
  title: string;
  body: string | null;
  items: { label: string; value: string }[];
  sort_order: number;
  is_private: boolean;
};

const PRIVATE_TITLE: Record<string, string> = {
  ko: "도착 안내 (비공개)",
  ja: "到着のご案内（非公開）",
  "zh-Hans": "入住信息（不公开）",
  en: "Arrival details (private)",
};

/**
 * Turn Prompt E output into rows: empty kinds are kept (the host fills them in),
 * and items labelled "PRIVATE: ..." move into a private arrival section that only
 * the private arrival link shows.
 */
export function draftToSections(draft: DraftGuideOutput, hostLang: string): SectionInsert[] {
  const rows: SectionInsert[] = [];
  const privateItems: { label: string; value: string }[] = [];
  draft.sections.forEach((s, i) => {
    const items = s.items.filter((it) => {
      const m = /^\s*PRIVATE:\s*/i.exec(it.label);
      if (m) privateItems.push({ label: it.label.slice(m[0].length), value: it.value });
      return !m;
    });
    rows.push({ kind: s.kind, title: s.title.trim() || s.kind, body: s.body.trim() || null, items, sort_order: (i + 1) * 10, is_private: false });
  });
  if (privateItems.length) {
    const after = rows.find((r) => r.kind === "checkin")?.sort_order ?? 0;
    rows.push({
      kind: "checkin",
      title: PRIVATE_TITLE[hostLang] ?? PRIVATE_TITLE.en,
      body: null,
      items: privateItems,
      sort_order: after + 1,
      is_private: true,
    });
  }
  return rows.sort((a, b) => a.sort_order - b.sort_order);
}

const TEMPLATE_TITLES: Record<string, Record<string, string>> = {
  en: { welcome: "Welcome", checkin: "Check-in", wifi: "Wi-Fi", house_rules: "House rules", trash: "Trash & recycling", checkout: "Check-out", neighborhood: "Around here", emergency: "Emergency" },
  ko: { welcome: "환영합니다", checkin: "체크인", wifi: "와이파이", house_rules: "숙소 이용 규칙", trash: "분리수거", checkout: "체크아웃", neighborhood: "주변 정보", emergency: "긴급 연락" },
  ja: { welcome: "ようこそ", checkin: "チェックイン", wifi: "Wi-Fi", house_rules: "ハウスルール", trash: "ゴミの出し方", checkout: "チェックアウト", neighborhood: "周辺情報", emergency: "緊急連絡先" },
};

/** Empty guide for hosts who'd rather write it themselves. */
export function templateSections(hostLang: string): SectionInsert[] {
  const titles = TEMPLATE_TITLES[hostLang] ?? TEMPLATE_TITLES.en;
  return Object.entries(titles).map(([kind, title], i) => ({
    kind,
    title,
    body: null,
    items: kind === "wifi" ? [{ label: "Network", value: "" }, { label: "Password", value: "" }] : [],
    sort_order: (i + 1) * 10,
    is_private: false,
  }));
}
