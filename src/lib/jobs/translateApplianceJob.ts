import "server-only";
import { revalidatePath } from "next/cache";
import { translateAppliance } from "@/lib/ai/translate";
import { sumUsage } from "@/lib/ai/usage";
import type { GuestLang } from "@/lib/appliances/types";
import type { Json } from "@/lib/supabase/database.types";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { reportError } from "@/lib/ops/report";

/** Queue and run translations for an appliance (deduplicated in the DB). Safe to call from after(). */
export async function translateApplianceNow(applianceId: string, langs: GuestLang[]): Promise<void> {
  const db = supabaseAdmin();
  for (const lang of langs) {
    const { data: jobId } = await db.rpc("enqueue_translation", { p_appliance: applianceId, p_lang: lang });
    if (jobId) await runTranslateJob(jobId, lang);
  }
}

async function runTranslateJob(jobId: string, lang: GuestLang): Promise<void> {
  const db = supabaseAdmin();
  const { data: started } = await db.rpc("begin_job", { p_job: jobId });
  if (!started) return;
  try {
    const { data: job } = await db.from("jobs").select("appliance_id").eq("id", jobId).single();
    const { data: app } = await db
      .from("appliances")
      .select("name, steps, summary_i18n, appliance_labels(idx, text_original, function_en, action_en, risk)")
      .eq("id", job!.appliance_id!)
      .single();
    if (!app) throw new Error("appliance not found");

    const steps = (app.steps ?? []) as { text_en: string; warning: boolean }[];
    const en = (app.summary_i18n as { en?: { safety_notes?: string[] } }).en;
    const result = await translateAppliance(
      {
        name: app.name,
        controls: [...app.appliance_labels]
          .sort((a, b) => a.idx - b.idx)
          .map((l) => ({ idx: l.idx, original_text: l.text_original, function: l.function_en ?? "", action: l.action_en ?? "", risk: l.risk })),
        steps: steps.map((s) => ({ text: s.text_en, warning: s.warning })),
        safety_notes: en?.safety_notes ?? [],
      },
      lang,
    );
    const t = sumUsage(result.usage);
    const { error } = await db.rpc("save_appliance_translation", {
      p_job: jobId,
      p_lang: lang,
      p_summary: result.summary as Json,
      p_labels: result.labels as Json,
      p_steps: result.steps as Json,
      p_input_tokens: t.inputTokens,
      p_output_tokens: t.outputTokens,
      p_cost: Number(t.costUsd.toFixed(5)),
    });
    if (error) throw error;
    revalidatePath("/g/[guideCode]/[lang]/a/[code]", "page");
  } catch (err) {
    reportError("translate job failed", { jobId, lang }, err);
    await db.rpc("fail_job", { p_job: jobId, p_error: err instanceof Error ? err.message : String(err) });
  }
}
