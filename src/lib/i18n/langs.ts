import { GUEST_LANGS, type GuestLang } from "@/lib/appliances/types";

/** Guest language names, written in their own language (for the switcher) and in English (for prompts). */
export const LANG_NAMES: Record<GuestLang, { native: string; english: string }> = {
  en: { native: "English", english: "English" },
  ko: { native: "한국어", english: "Korean" },
  ja: { native: "日本語", english: "Japanese" },
  "zh-Hans": { native: "简体中文", english: "Simplified Chinese" },
  es: { native: "Español", english: "Spanish" },
  de: { native: "Deutsch", english: "German" },
  fr: { native: "Français", english: "French" },
  pt: { native: "Português", english: "Portuguese" },
};

export function isGuestLang(v: string): v is GuestLang {
  return (GUEST_LANGS as readonly string[]).includes(v);
}

/** Map a BCP 47 tag to one of our guest languages ("zh-CN" -> zh-Hans, "pt-BR" -> pt). */
export function toGuestLang(tag: string): GuestLang | null {
  const t = tag.trim().toLowerCase();
  if (!t) return null;
  if (t.startsWith("zh")) {
    // Traditional Chinese readers get English rather than Simplified until zh-Hant is supported.
    return /hant|-tw|-hk|-mo/.test(t) ? null : "zh-Hans";
  }
  const base = t.split("-")[0];
  return isGuestLang(base) ? base : null;
}

/**
 * Pick the guest language from Accept-Language ("ko-KR,ko;q=0.9,en;q=0.8"), limited to the
 * languages the property offers; otherwise the property's default.
 */
export function pickLang(acceptLanguage: string | null, offered: string[], fallback: string): GuestLang {
  const prefs = (acceptLanguage ?? "")
    .split(",")
    .map((part, i) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { tag, q: q ? Number(q.slice(2)) || 0 : 1, i };
    })
    .filter((p) => p.tag && p.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i);
  for (const p of prefs) {
    const lang = toGuestLang(p.tag);
    if (lang && offered.includes(lang)) return lang;
  }
  if (isGuestLang(fallback) && offered.includes(fallback)) return fallback;
  return "en";
}

/** Device type for scan stats; bots are not counted. */
export function deviceType(ua: string | null): "mobile" | "tablet" | "desktop" | "bot" | "unknown" {
  if (!ua) return "unknown";
  const u = ua.toLowerCase();
  if (/bot|spider|crawl|curl|wget|preview|facebookexternalhit|slurp|python-requests|headless/.test(u)) return "bot";
  if (/ipad|tablet/.test(u)) return "tablet";
  if (/mobi|iphone|android/.test(u)) return "mobile";
  return "desktop";
}
