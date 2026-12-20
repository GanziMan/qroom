import { z } from "zod";
import { CONTROL_KINDS, RISKS } from "./types";

const Box = z.object({
  x: z.number().min(0).max(1000),
  y: z.number().min(0).max(1000),
  w: z.number().min(5).max(1000),
  h: z.number().min(5).max(1000),
});

/** What the review screen sends when the host saves. Order of labels = displayed numbers 1..N. */
export const ReviewInput = z.object({
  name: z.string().trim().max(60),
  labels: z
    .array(
      z.object({
        photo_index: z.number().int().min(0).max(2),
        text_original: z.string().trim().max(80).nullable(),
        kind: z.enum(CONTROL_KINDS),
        box: Box,
        shape: z.enum(["rect", "circle"]).default("rect"),
        function_en: z.string().trim().max(200),
        action_en: z.string().trim().max(200),
        risk: z.enum(RISKS),
        confidence: z.number().min(0).max(1).nullable().optional(),
        is_verified: z.boolean().optional(),
        is_host_added: z.boolean().optional(),
      }),
    )
    .max(30),
  steps: z
    .array(z.object({ order: z.number().int(), text_en: z.string().trim().min(1).max(200), warning: z.boolean() }))
    .max(12),
});
export type ReviewInput = z.infer<typeof ReviewInput>;

/** Danger labels the host has not ticked. Approval is blocked until this is empty. */
export function unconfirmedDanger(labels: { idx: number; risk: string }[], confirmed: number[]): number[] {
  const ok = new Set(confirmed);
  return labels.filter((l) => l.risk === "danger" && !ok.has(l.idx)).map((l) => l.idx);
}
