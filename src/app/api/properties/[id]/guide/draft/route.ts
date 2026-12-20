import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/apiError";
import { readOnlyResponse } from "@/lib/billing/writable";
import { callClaude, textBlock } from "@/lib/ai/claude";
import { AiError } from "@/lib/ai/errors";
import { DRAFT_GUIDE_SYSTEM } from "@/lib/ai/prompts";
import { DraftGuideOutput, GUIDE_KINDS } from "@/lib/ai/schemas";
import { draftToSections } from "@/lib/guide/draft";
import { hostContext } from "@/lib/hostContext";
import type { Json } from "@/lib/supabase/database.types";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { reportError } from "@/lib/ops/report";

export const maxDuration = 90;

const Body = z.object({ text: z.string().trim().min(20).max(20_000) });

/** S8: pasted listing text / notes -> guide draft (no credit). Only when the guide has no sections yet. */
export async function POST(request: Request, ctx: RouteContext<"/api/properties/[id]/guide/draft">) {
  const { id } = await ctx.params;
  const host = await hostContext();
  if (!host) return apiError(401, "unauthorized", "Please sign in again.");
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, "bad_request", "Paste at least a few sentences about your place.");

  const db = supabaseAdmin();
  const { data: property } = await db
    .from("properties")
    .select("id, host_lang, property_type")
    .eq("id", id)
    .eq("user_id", host.user.id)
    .maybeSingle();
  if (!property) return apiError(404, "not_found", "Property not found.");
  const ro = await readOnlyResponse(host.user.id, id);
  if (ro) return ro;
  const { count } = await db.from("guide_sections").select("id", { count: "exact", head: true }).eq("property_id", id);
  if ((count ?? 0) > 0) return apiError(409, "has_sections", "Your guide already has sections.");
  const { data: allowed } = await db.rpc("hit_rate_limit", { p_key: `draft_guide:${host.user.id}`, p_window_seconds: 86_400, p_max: 10 });
  if (!allowed) return apiError(429, "rate_limited", "Too many drafts today. Try again tomorrow.");

  let draft: DraftGuideOutput;
  try {
    const r = await callClaude({
      role: "draftGuide",
      system: DRAFT_GUIDE_SYSTEM,
      content: [
        textBlock(
          `Host language: ${property.host_lang}\nProperty type: ${property.property_type ?? "unknown"}\nSection kinds: ${GUIDE_KINDS.join(", ")}\n\nHost's text:\n${parsed.data.text}`,
        ),
      ],
      schema: DraftGuideOutput,
      maxTokens: 16_000,
      timeoutMs: 80_000,
    });
    draft = r.data;
  } catch (err) {
    reportError("draft guide failed", { propertyId: id }, err);
    const msg = err instanceof AiError && err.kind === "refusal" ? "We couldn't use this text. Try the empty template instead." : "The draft didn't work this time. Try again or start from the empty template.";
    return apiError(502, "draft_failed", msg);
  }

  const rows = draftToSections(draft, property.host_lang).map((r) => ({ ...r, property_id: id, user_id: host.user.id, items: r.items as NonNullable<Json> }));
  const { error } = await db.from("guide_sections").insert(rows);
  if (error) return apiError(500, "failed", "Could not save the draft.");
  await db
    .from("properties")
    .update({ guide_draft: draft as Json, questions_for_host: draft.questions_for_host as NonNullable<Json>, listing_source: { type: "text", raw_text: parsed.data.text } })
    .eq("id", id);
  return NextResponse.json({ ok: true, questions: draft.questions_for_host });
}
