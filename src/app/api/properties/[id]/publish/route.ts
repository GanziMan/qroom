import { revalidatePath } from "next/cache";
import { after, NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/apiError";
import { readOnlyResponse } from "@/lib/billing/writable";
import { translateGuideNow } from "@/lib/guide/translateGuideJob";
import { hostContext } from "@/lib/hostContext";
import { isGuestLang } from "@/lib/i18n/langs";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 300;

const Body = z.object({ publish: z.boolean() });

/** Publish (or unpublish) the guide. Publishing translates changed sections in the background. */
export async function POST(request: Request, ctx: RouteContext<"/api/properties/[id]/publish">) {
  const { id } = await ctx.params;
  const host = await hostContext();
  if (!host) return apiError(401, "unauthorized", "Please sign in again.");
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, "bad_request", "Invalid request.");

  const db = supabaseAdmin();
  const { data: property } = await db
    .from("properties")
    .update(parsed.data.publish ? { status: "published", published_at: new Date().toISOString() } : { status: "draft" })
    .eq("id", id)
    .eq("user_id", host.user.id)
    .select("id, host_lang, languages, guide_code")
    .maybeSingle();
  if (!property) return apiError(404, "not_found", "Property not found.");
  const ro = await readOnlyResponse(host.user.id, id);
  if (ro) return ro;

  revalidatePath("/g/[guideCode]/[lang]", "page");
  if (parsed.data.publish) {
    const langs = property.languages.filter(isGuestLang).filter((l) => l !== property.host_lang);
    after(() => translateGuideNow(id, langs));
  }
  return NextResponse.json({ ok: true, guideCode: property.guide_code });
}
