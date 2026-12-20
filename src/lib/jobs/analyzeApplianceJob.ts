import "server-only";
import { analyzeAppliance, type AnalysisResult } from "@/lib/ai/analyze";
import { AiError } from "@/lib/ai/errors";
import { MODELS } from "@/lib/ai/models";
import { toWorkingImage, type WorkingImage } from "@/lib/ai/preprocess";
import type { CallUsage } from "@/lib/ai/usage";
import { sumUsage } from "@/lib/ai/usage";
import type { Json } from "@/lib/supabase/database.types";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { reportError } from "@/lib/ops/report";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Runs one analyze_appliance job (called from after() in the analyze route).
 * begin_job makes this safe to call twice: only one runner gets the job.
 * Transient errors (API, storage) are retried once in-process; everything else
 * fails the job, which refunds the credit (or gives the free try one retry).
 */
export async function runAnalyzeJob(jobId: string): Promise<void> {
  const db = supabaseAdmin();

  for (let round = 0; round < 2; round++) {
    const { data: started, error: beginErr } = await db.rpc("begin_job", { p_job: jobId });
    if (beginErr) throw beginErr;
    if (!started) return;

    let usage: CallUsage[] = [];
    try {
      const { data: job } = await db.from("jobs").select("appliance_id").eq("id", jobId).single();
      if (!job?.appliance_id) throw new Error("job has no appliance");
      const { data: app } = await db
        .from("appliances")
        .select("id, name, photo_paths, properties(host_lang)")
        .eq("id", job.appliance_id)
        .single();
      if (!app) throw new Error("appliance not found");

      const photos = await loadPhotos(app.photo_paths);
      const result = await analyzeAppliance(photos, {
        hostName: app.name || null,
        hostLang: app.properties?.host_lang ?? "en",
      });
      usage = result.usage;

      if (result.outcome === "ok") {
        const { error } = await db.rpc("save_appliance_analysis", {
          p_job: jobId,
          p_result: toSavePayload(result, photos) as Json,
        });
        if (error) throw error;
        return;
      }
      await fail(jobId, result.outcome, result.outcome === "needs_closeup" ? result.hint : null, false, usage);
      return;
    } catch (err) {
      const aiUsage = err instanceof AiError ? (err.detail as { usage?: CallUsage } | undefined)?.usage : undefined;
      if (aiUsage) usage = [...usage, aiUsage];
      const code = err instanceof AiError && (err.kind === "refusal" || err.kind === "bad_image") ? err.kind : "failed";
      const retry = !(err instanceof AiError) || err.kind === "api";
      reportError("analyze job failed", { jobId, round, code }, err);
      await fail(jobId, code, null, retry, usage);
      if (!retry) return;
      await sleep(3_000);
    }
  }
}

async function loadPhotos(paths: string[]): Promise<WorkingImage[]> {
  const bucket = supabaseAdmin().storage.from("uploads");
  return Promise.all(
    paths.map(async (p) => {
      const { data, error } = await bucket.download(p);
      if (error || !data) throw new Error(`download failed: ${p}`);
      const img = await toWorkingImage(Buffer.from(await data.arrayBuffer()));
      // Keep the normalized copy (rotated, max 2000px, no EXIF/GPS) for renders and the review screen.
      await bucket.upload(p, img.jpeg, { contentType: "image/jpeg", upsert: true });
      return img;
    }),
  );
}

async function fail(jobId: string, code: string, hint: string | null, retry: boolean, usage: CallUsage[]) {
  const t = sumUsage(usage);
  const { error } = await supabaseAdmin().rpc("fail_appliance_analysis", {
    p_job: jobId,
    p_error: code,
    p_closeup_hint: hint ?? undefined,
    p_retry: retry,
    p_input_tokens: t.inputTokens,
    p_output_tokens: t.outputTokens,
    p_cost: Number(t.costUsd.toFixed(5)),
  });
  if (error) console.error("fail_appliance_analysis error", error);
}

function toSavePayload(r: Extract<AnalysisResult, { outcome: "ok" }>, photos: WorkingImage[]) {
  const primary = photos[r.device.primary_photo_index] ?? photos[0];
  return {
    appliance: {
      device_type: r.device.type,
      device_name_en: r.device.name_en,
      brand: r.device.brand,
      model: r.device.model,
      detected_lang: r.device.ui_language,
      primary_photo_index: r.device.primary_photo_index,
      photo_width: primary.width,
      photo_height: primary.height,
      analysis: {
        confidence: r.device.confidence,
        notes: r.notes,
        labels: r.labels.map((l) => ({ idx: l.idx, id: l.id, flags: l.flags, visible_text: l.visible_text, box_source: l.box_source })),
      },
      analysis_model: MODELS.understand.id,
      verification: { mismatch_rate: r.mismatch_rate, retried: r.retried, pass_b_errors: r.pass_b_errors },
      steps: r.steps.map((s) => ({ order: s.order, text_en: s.text_en, warning: s.warning })),
      safety_notes: r.safety_notes,
    },
    labels: r.labels.map((l) => ({
      idx: l.idx,
      photo_index: l.photo_index,
      text_original: l.text_original,
      legible: l.legible,
      kind: l.kind,
      box: l.box,
      shape: l.shape,
      function_en: l.function_en,
      action_en: l.action_en,
      risk: l.risk,
      confidence: Number(l.confidence.toFixed(3)),
      is_verified: l.is_verified,
    })),
    usage: {
      input_tokens: r.totals.inputTokens,
      output_tokens: r.totals.outputTokens,
      cost_usd: Number(r.totals.costUsd.toFixed(5)),
    },
  };
}
