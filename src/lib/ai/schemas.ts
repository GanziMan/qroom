import { z } from "zod";
import { CONTROL_KINDS, DEVICE_TYPES, RISKS } from "@/lib/appliances/types";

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
  controls: z
    .array(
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
    )
    .max(20),
  steps: z.array(z.object({ order: z.number().int(), text_en: z.string(), warning: z.boolean() })),
  safety_notes: z.array(z.string()),
  notes: z.string(),
});
export type PassAOutput = z.infer<typeof PassAOutput>;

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
