import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/apiError";
import { readOnlyResponse } from "@/lib/billing/writable";
import { MAX_PHOTOS, photoPath } from "@/lib/appliances/paths";
import { GUEST_LANGS } from "@/lib/appliances/types";
import { entitlementsFor } from "@/lib/billing/entitlements";
import type { Plan } from "@/lib/billing/products";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

const Body = z.object({
  propertyId: z.string().uuid().optional(),
  name: z.string().trim().max(60).default(""),
  hostLang: z.enum(GUEST_LANGS).default("en"),
  photoCount: z.number().int().min(1).max(MAX_PHOTOS),
});

/** Anonymous visitors may create this many draft appliances (one analysis is free). */
const ANON_MAX_APPLIANCES = 3;

/**
 * Create a draft appliance and return signed upload URLs for its photos.
 * Anonymous (trial) visitors get a "My place" property created for them.
 */
export async function POST(request: Request) {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return apiError(401, "unauthorized", "Please reload the page and try again.");

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, "bad_request", "Invalid request.");
  const body = parsed.data;
  const db = supabaseAdmin();

  const { data: allowed } = await db.rpc("hit_rate_limit", { p_key: `create_appliance:${user.id}`, p_window_seconds: 3600, p_max: 30 });
  if (!allowed) return apiError(429, "rate_limited", "Too many uploads in a short time. Try again in an hour.");

  let propertyId = body.propertyId;
  if (user.is_anonymous) {
    const { count } = await db.from("appliances").select("id", { count: "exact", head: true }).eq("user_id", user.id);
    if ((count ?? 0) >= ANON_MAX_APPLIANCES) return apiError(403, "sign_in_required", "Sign in to add more appliances.");
    const { data: existing } = await db.from("properties").select("id").eq("user_id", user.id).limit(1).maybeSingle();
    propertyId = existing?.id;
    if (!propertyId) {
      const { data: created, error } = await db
        .from("properties")
        .insert({ user_id: user.id, name: "My place", host_lang: body.hostLang })
        .select("id")
        .single();
      if (error || !created) return apiError(500, "failed", "Could not start. Please try again.");
      propertyId = created.id;
    }
  } else {
    if (!propertyId) return apiError(400, "bad_request", "Choose a property first.");
    const { data: property } = await db.from("properties").select("id").eq("id", propertyId).eq("user_id", user.id).maybeSingle();
    if (!property) return apiError(404, "not_found", "Property not found.");
    const ro = await readOnlyResponse(user.id, propertyId);
    if (ro) return ro;
    const [{ data: profile }, { count }] = await Promise.all([
      db.from("profiles").select("plan, plan_expires_at").eq("id", user.id).maybeSingle(),
      db.from("appliances").select("id", { count: "exact", head: true }).eq("property_id", propertyId),
    ]);
    const ent = entitlementsFor(
      (profile?.plan ?? "free") as Plan,
      profile?.plan_expires_at ? new Date(profile.plan_expires_at) : null,
    );
    if ((count ?? 0) >= ent.maxAppliancesPerProperty) {
      return apiError(402, "plan_limit", `Your plan covers ${ent.maxAppliancesPerProperty} appliances per property. Upgrade to add more.`);
    }
  }

  const { data: appliance, error } = await db
    .from("appliances")
    .insert({ user_id: user.id, property_id: propertyId!, name: body.name, status: "draft" })
    .select("id")
    .single();
  if (error || !appliance) return apiError(500, "failed", "Could not create the appliance. Please try again.");

  const bucket = db.storage.from("uploads");
  const uploads = [];
  for (let i = 0; i < body.photoCount; i++) {
    const path = photoPath(user.id, propertyId!, appliance.id, i);
    const { data, error: signErr } = await bucket.createSignedUploadUrl(path, { upsert: true });
    if (signErr || !data) return apiError(500, "failed", "Could not prepare the upload. Please try again.");
    uploads.push({ path, token: data.token });
  }
  return NextResponse.json({ applianceId: appliance.id, propertyId, uploads }, { status: 201 });
}
