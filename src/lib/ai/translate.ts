import "server-only";
import type { GuestLang } from "@/lib/appliances/types";
import { LANG_NAMES } from "@/lib/i18n/langs";
import { callClaude, textBlock } from "./claude";
import { BACK_TRANSLATE_SYSTEM, TRANSLATE_APPLIANCE_SYSTEM } from "./prompts";
import { BackTranslateOutput, TranslateOutput } from "./schemas";
import type { CallUsage } from "./usage";

export type TranslateSource = {
  name: string;
  controls: { idx: number; original_text: string | null; function: string; action: string; risk: string }[];
  steps: { text: string; warning: boolean }[];
  safety_notes: string[];
};

export type LabelTranslation = { idx: number; label: string; function: string; action: string; check: "ok" | "mismatch" | "n/a" };

export type ApplianceTranslation = {
  summary: { name: string; safety_notes: string[] };
  labels: LabelTranslation[];
  steps: string[];
  usage: CallUsage[];
};

/**
 * S7: translate one appliance into one language (Prompt D), then back-translate danger labels.
 * Counts must match the source (steps, controls); otherwise the call is treated as failed.
 */
export async function translateAppliance(src: TranslateSource, lang: GuestLang): Promise<ApplianceTranslation> {
  const usage: CallUsage[] = [];
  const t = await callClaude({
    role: "translateRisky",
    system: TRANSLATE_APPLIANCE_SYSTEM,
    content: [textBlock(`Target language: ${LANG_NAMES[lang].english} (${lang})\n\n${JSON.stringify(src)}`)],
    schema: TranslateOutput,
    maxTokens: 8_000,
  });
  usage.push(t.usage);

  const byIdx = new Map(t.data.controls.map((c) => [c.idx, c]));
  if (t.data.steps.length !== src.steps.length || src.controls.some((c) => !byIdx.has(c.idx))) {
    throw new Error("translation shape mismatch");
  }

  const danger = src.controls.filter((c) => c.risk === "danger");
  const checks = new Map<number, boolean>();
  if (danger.length) {
    const items = danger.map((c) => {
      const tr = byIdx.get(c.idx)!;
      return { idx: c.idx, source_en: `${c.function} ${c.action}`, translation: `${tr.label}: ${tr.function} ${tr.action}` };
    });
    const b = await callClaude({
      role: "translateRisky",
      system: BACK_TRANSLATE_SYSTEM,
      content: [textBlock(JSON.stringify({ language: lang, items }))],
      schema: BackTranslateOutput,
      maxTokens: 4_000,
    });
    usage.push(b.usage);
    for (const r of b.data.results) checks.set(r.idx, r.same_meaning);
  }

  return {
    summary: { name: t.data.name, safety_notes: t.data.safety_notes },
    labels: src.controls.map((c) => {
      const tr = byIdx.get(c.idx)!;
      const check: LabelTranslation["check"] = c.risk !== "danger" ? "n/a" : checks.get(c.idx) === true ? "ok" : "mismatch";
      return { idx: c.idx, label: tr.label, function: tr.function, action: tr.action, check };
    }),
    steps: t.data.steps,
    usage,
  };
}
