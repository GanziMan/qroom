/** Split mixed-script text into runs so each run can use a font that has its glyphs. Pure. */

export type FontKey = "latin" | "ko" | "ja" | "sc";

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/;
const KANA = /[\u3040-\u30FF\u31F0-\u31FF]/;
const HAN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
const CJK_PUNCT = /[\u3000-\u303F\uFF00-\uFFEF]/;

/** Han characters use the font for the host's language (Japanese kanji vs Chinese hanzi vs hanja). */
export function hanFont(hostLang: string): FontKey {
  if (hostLang === "ja") return "ja";
  if (hostLang === "ko") return "ko";
  return "sc";
}

function fontFor(ch: string, han: FontKey): FontKey | null {
  if (HANGUL.test(ch)) return "ko";
  if (KANA.test(ch)) return "ja";
  if (HAN.test(ch)) return han;
  if (CJK_PUNCT.test(ch)) return han;
  if (/\s/.test(ch) || /[·\-–—.,:;!?()'"/]/.test(ch)) return null; // neutral: joins the current run
  return "latin";
}

export function textRuns(text: string, hostLang = "en"): { text: string; font: FontKey }[] {
  const han = hanFont(hostLang);
  const runs: { text: string; font: FontKey }[] = [];
  for (const ch of text) {
    const f = fontFor(ch, han);
    const last = runs[runs.length - 1];
    if (last && (f === null || f === last.font)) last.text += ch;
    else runs.push({ text: ch, font: f ?? "latin" });
  }
  return runs;
}
