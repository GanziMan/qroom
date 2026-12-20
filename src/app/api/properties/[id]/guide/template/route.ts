import { NextResponse } from "next/server";
import { apiError } from "@/lib/apiError";
import { templateSections } from "@/lib/guide/draft";
import { hostContext } from "@/lib/hostContext";
import type { Json } from "@/lib/supabase/database.types";

/** Empty guide sections to fill in by hand. */
export async function POST(_request: Request, ctx: RouteContext<"/api/properties/[id]/guide/template">) {
  const { id } = await ctx.params;
  const host = await hostContext();
  if (!host) return apiError(401, "unauthorized", "Please sign in again.");
  const { data: property } = await host.supabase.from("properties").select("id, host_lang").eq("id", id).maybeSingle();
  if (!property) return apiError(404, "not_found", "Property not found.");
  const { count } = await host.supabase.from("guide_sections").select("id", { count: "exact", head: true }).eq("property_id", id);
  if ((count ?? 0) > 0) return apiError(409, "has_sections", "Your guide already has sections.");
  const rows = templateSections(property.host_lang).map((r) => ({ ...r, property_id: id, user_id: host.user.id, items: r.items as NonNullable<Json> }));
  const { error } = await host.supabase.from("guide_sections").insert(rows);
  if (error) return apiError(500, "failed", "Could not create the template.");
  return NextResponse.json({ ok: true });
}
