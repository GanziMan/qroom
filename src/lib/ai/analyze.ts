import "server-only";
import { AiError } from "./errors";
import { finalizeLabels, mergeBoxes, mismatchRate, passABoxes, type LabelDraft } from "./finalize";
import { passA, passB, passC } from "./passes";
import { toClaudeImage, type WorkingImage } from "./preprocess";
import type { PassAOutput, PassBOutput, PassCOutput } from "./schemas";
import { sumUsage, type CallUsage } from "./usage";

export type AnalyzeOptions = {
  hostName: string | null;
  hostLang: string;
  /** Eval switches: measure the pipeline without Gemini or without verification. */
  skipPassB?: boolean;
  skipPassC?: boolean;
};

type Common = { usage: CallUsage[]; totals: ReturnType<typeof sumUsage>; durationMs: number };

export type AnalysisResult =
  | (Common & {
      outcome: "ok";
      device: {
        type: PassAOutput["device_type"];
        name_en: string;
        brand: string | null;
        model: string | null;
        ui_language: string;
        primary_photo_index: number;
        confidence: number;
      };
      labels: LabelDraft[];
      steps: PassAOutput["steps"];
      safety_notes: string[];
      notes: string;
      mismatch_rate: number;
      retried: boolean;
      pass_b_errors: string[];
    })
  | (Common & { outcome: "needs_closeup"; hint: string | null })
  | (Common & { outcome: "unknown" });

/**
 * S2-S5 for one appliance. Photos must already be working images (toWorkingImage).
 * Throws AiError when the appliance cannot be analysed at all (caller refunds the credit).
 * "needs_closeup" and "unknown" are returned, not thrown: the caller refunds and shows the hint.
 */
export async function analyzeAppliance(photos: WorkingImage[], opts: AnalyzeOptions): Promise<AnalysisResult> {
  if (photos.length < 1 || photos.length > 3) throw new AiError("bad_image", "Send 1 to 3 photos");
  const started = Date.now();
  const usage: CallUsage[] = [];
  const sent = await Promise.all(photos.map(toClaudeImage));
  const done = <T extends object>(r: T) => ({ ...r, usage, totals: sumUsage(usage), durationMs: Date.now() - started });

  let first = await runOnce(sent, photos, opts, usage);
  if (first.kind !== "labels") return done(first.result);

  let retried = false;
  if (first.mismatch > 0.4) {
    retried = true;
    const second = await runOnce(sent, photos, opts, usage);
    if (second.kind === "labels" && second.mismatch < first.mismatch) first = second;
  }

  const a = first.a;
  return done({
    outcome: "ok" as const,
    device: {
      type: a.device_type,
      name_en: a.device_name_en,
      brand: a.brand,
      model: a.model,
      ui_language: a.ui_language_detected,
      primary_photo_index: Math.min(Math.max(0, a.primary_photo_index), photos.length - 1),
      confidence: a.confidence,
    },
    labels: first.labels,
    steps: a.steps.slice(0, 8),
    safety_notes: a.safety_notes,
    notes: a.notes,
    mismatch_rate: first.mismatch,
    retried,
    pass_b_errors: first.passBErrors,
  });
}

type RunResult =
  | { kind: "labels"; a: PassAOutput; labels: LabelDraft[]; mismatch: number; passBErrors: string[] }
  | { kind: "early"; result: { outcome: "needs_closeup"; hint: string | null } | { outcome: "unknown" } };

async function runOnce(
  sent: WorkingImage[],
  working: WorkingImage[],
  opts: AnalyzeOptions,
  usage: CallUsage[],
): Promise<RunResult> {
  const a = await passA({ photos: sent, hostName: opts.hostName, hostLang: opts.hostLang });
  usage.push(a.usage);
  if (a.data.device_type === "unknown") return { kind: "early", result: { outcome: "unknown" } };
  if (a.data.needs_closeup || a.data.controls.length === 0) {
    return { kind: "early", result: { outcome: "needs_closeup", hint: a.data.closeup_hint } };
  }

  const aBoxes = passABoxes(a.data.controls, sent);
  const photoIdx = [...new Set(aBoxes.map((x) => x.control.photo_index))];

  // S3: Gemini per photo, in parallel. Failures fall back to Pass A boxes.
  const bBoxes: PassBOutput["boxes"] = [];
  const passBErrors: string[] = [];
  if (!opts.skipPassB) {
    const results = await Promise.all(
      photoIdx.map((pi) =>
        passB(
          working[pi],
          aBoxes
            .filter((x) => x.control.photo_index === pi)
            .map(({ control, box }) => ({
              id: control.id,
              text_original: control.text_original,
              kind: control.kind,
              function_en: control.function_en,
              approx: box,
            })),
        ),
      ),
    );
    for (const r of results) {
      if (r.usage) usage.push(r.usage);
      if (r.data) bBoxes.push(...r.data.boxes);
      if (r.error) passBErrors.push(r.error);
    }
  }
  const merged = mergeBoxes(aBoxes, bBoxes);

  // S4: verify crops per photo. A failed check leaves labels unverified instead of failing the job.
  let verify: PassCOutput["results"] | null = null;
  if (!opts.skipPassC) {
    const results = await Promise.all(
      photoIdx.map(async (pi) => {
        try {
          const items = merged
            .filter((m) => m.control.photo_index === pi)
            .map((m) => ({
              id: m.control.id,
              box: m.box,
              text_original: m.control.text_original,
              kind: m.control.kind,
              function_en: m.control.function_en,
            }));
          const r = await passC(working[pi], items);
          usage.push(r.usage);
          return r.data.results;
        } catch (err) {
          if (err instanceof AiError && err.detail && typeof err.detail === "object" && "usage" in err.detail) {
            usage.push((err.detail as { usage: CallUsage }).usage);
          }
          return null;
        }
      }),
    );
    const ok = results.filter((r): r is PassCOutput["results"] => r !== null);
    verify = ok.length ? ok.flat() : null;
  }

  const labels = finalizeLabels(merged, verify);
  return { kind: "labels", a: a.data, labels, mismatch: mismatchRate(verify, merged.length), passBErrors };
}
