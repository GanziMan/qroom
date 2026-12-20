import { z } from "zod";
import { CONTROL_KINDS, DEVICE_TYPES, RISKS } from "@/lib/appliances/types";

/**
 * Structured-output schemas. Keep them to features structured outputs supports
 * (no min/max on arrays or numbers); limits are enforced in code after parsing.
 */

/** Pass A output (PRD §4.4 A), with boxes in PIXELS of the image we sent. */
export const PassAOutput = z.object({
  device_type: z.enum(DEVICE_TYPES),
  device_name_en: z.string(),
  brand: z.string().nullable(),
  model: z.string().nullable(),
  confidence: z.number(),
  ui_language_detected: z.string(),
  primary_photo_index: z.number().int(),
  needs_closeup: z.boolean(),
  closeup_hint: z.string().nullable(),
  controls: z.array(
    z.object({
      id: z.string(),
      photo_index: z.number().int(),
      text_original: z.string().nullable(),
      legible: z.boolean(),
      kind: z.enum(CONTROL_KINDS),
      box_px: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }),
      shape: z.enum(["rect", "circle"]),
      function_en: z.string(),
      action_en: z.string(),
      risk: z.enum(RISKS),
      confidence: z.number(),
    }),
  ),
  steps: z.array(z.object({ order: z.number().int(), text_en: z.string(), warning: z.boolean() })),
  safety_notes: z.array(z.string()),
  notes: z.string(),
});
export type PassAOutput = z.infer<typeof PassAOutput>;
export type PassAControl = PassAOutput["controls"][number];

/** Pass B output (PRD §4.4 B): Gemini boxes, [ymin, xmin, ymax, xmax] on 0-1000. */
export const PassBOutput = z.object({
  boxes: z.array(
    z.object({
      id: z.string(),
      box: z.array(z.number()).nullable(),
      confidence: z.number(),
    }),
  ),
});
export type PassBOutput = z.infer<typeof PassBOutput>;

/** Pass C output (PRD §4.4 C). */
export const PassCOutput = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      match: z.boolean(),
      visible_text: z.string().nullable(),
      kind_ok: z.boolean(),
      risk_hint: z.enum(RISKS),
      note: z.string(),
    }),
  ),
});
export type PassCOutput = z.infer<typeof PassCOutput>;

/** Prompt D output. Arrays instead of id-keyed objects: structured outputs need fixed keys. */
export const TranslateOutput = z.object({
  name: z.string(),
  controls: z.array(z.object({ idx: z.number().int(), label: z.string(), function: z.string(), action: z.string() })),
  steps: z.array(z.string()),
  safety_notes: z.array(z.string()),
});
export type TranslateOutput = z.infer<typeof TranslateOutput>;

export const BackTranslateOutput = z.object({
  results: z.array(z.object({ idx: z.number().int(), back_en: z.string(), same_meaning: z.boolean() })),
});

export const GUIDE_KINDS = ["welcome", "checkin", "wifi", "house_rules", "trash", "checkout", "neighborhood", "emergency"] as const;

const GuideItem = z.object({ label: z.string(), value: z.string() });

/** Prompt E output. */
export const DraftGuideOutput = z.object({
  property_name_guess: z.string().nullable(),
  sections: z.array(z.object({ kind: z.enum(GUIDE_KINDS), title: z.string(), items: z.array(GuideItem), body: z.string() })),
  questions_for_host: z.array(z.string()),
});
export type DraftGuideOutput = z.infer<typeof DraftGuideOutput>;

/** Prompt F output. */
export const TranslateGuideOutput = z.object({
  sections: z.array(z.object({ id: z.string(), title: z.string(), items: z.array(GuideItem), body: z.string() })),
});
