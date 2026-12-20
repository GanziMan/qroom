import "server-only";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { callClaude, textBlock } from "@/lib/ai/claude";
import { MODELS } from "@/lib/ai/models";
import { TRANSLATE_GUIDE_SYSTEM } from "@/lib/ai/prompts";
import { TranslateGuideOutput } from "@/lib/ai/schemas";
import type { GuestLang } from "@/lib/appliances/types";
import { LANG_NAMES } from "@/lib/i18n/langs";
import type { Json } from "@/lib/supabase/database.types";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { reportError } from "@/lib/ops/report";

type Item = { label: string; value: string };

export function sectionHash(s: { title: string; body: string | null; items: unknown }): string {
  return createHash("sha256").update(JSON.stringify([s.title, s.body ?? "", s.items ?? []])).digest("hex").slice(0, 16);
}

/** S9: translate the property's public sections that are missing or stale in these languages. */
export async function translateGuideNow(propertyId: string, langs: GuestLang[]): Promise<void> {
  const db = supabaseAdmin();
  for (const lang of langs) {
    const { data: jobId } = await db.rpc("enqueue_property_translation", { p_property: propertyId, p_lang: lang });
    if (jobId) await run(jobId, propertyId, lang);
  }
}

async function run(jobId: string, propertyId: string, lang: GuestLang) {
  const db = supabaseAdmin();
  const { data: started } = await db.rpc("begin_job", { p_job: jobId });
  if (!started) return;
  try {
    const [{ data: sections }, { data: existing }] = await Promise.all([
      db.from("guide_sections").select("id, title, body, items").eq("property_id", propertyId).eq("is_visible", true).eq("is_private", false),
      db.from("section_translations").select("section_id, source_hash, status, is_edited").eq("property_id", propertyId).eq("lang", lang),
    ]);
    const done = new Map((existing ?? []).map((t) => [t.section_id, t]));
    const todo = (sections ?? []).filter((s) => {
      const t = done.get(s.id);
      return !t || (!t.is_edited && (t.status !== "ready" || t.source_hash !== sectionHash(s)));
    });

    let out: { section_id: string; title: string; body: string | null; items: Item[]; source_hash: string }[] = [];
    let usage = { input: 0, output: 0, cost: 0 };
    if (todo.length) {
      const input = todo.map((s) => ({ id: s.id, title: s.title, items: (s.items ?? []) as Item[], body: s.body ?? "" }));
      const r = await callClaude({
        role: "translateGuide",
        system: TRANSLATE_GUIDE_SYSTEM,
        content: [textBlock(`Target language: ${LANG_NAMES[lang].english} (${lang})\n\n${JSON.stringify({ sections: input })}`)],
        schema: TranslateGuideOutput,
        maxTokens: 16_000,
      });
      usage = { input: r.usage.inputTokens, output: r.usage.outputTokens, cost: r.usage.costUsd };
      const byId = new Map(r.data.sections.map((s) => [s.id, s]));
      out = todo.flatMap((s) => {
        const t = byId.get(s.id);
        const srcItems = (s.items ?? []) as Item[];
        if (!t || t.items.length !== srcItems.length) return []; // skip malformed; stays missing and retries next visit
        return [{ section_id: s.id, title: t.title, body: t.body || null, items: t.items, source_hash: sectionHash(s) }];
      });
    }
    const { error } = await db.rpc("save_section_translations", {
      p_job: jobId,
      p_lang: lang,
      p_model: MODELS.translateGuide.id,
      p_sections: out as Json,
      p_input_tokens: usage.input,
      p_output_tokens: usage.output,
      p_cost: Number(usage.cost.toFixed(5)),
    });
    if (error) throw error;
    revalidatePath("/g/[guideCode]/[lang]", "page");
  } catch (err) {
    reportError("guide translation failed", { jobId, lang }, err);
    await db.rpc("fail_job", { p_job: jobId, p_error: err instanceof Error ? err.message : String(err) });
  }
}
