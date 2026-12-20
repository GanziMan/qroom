import "server-only";
import { apiError } from "@/lib/apiError";
import { entitlementsFor } from "@/lib/billing/entitlements";
import type { Plan } from "@/lib/billing/products";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * After a downgrade, properties past the plan's limit stay live for guests but the host can't
 * add, analyze, approve or publish in them. The oldest N properties stay writable.
 * Returns a 402 response to send back, or null when the property is writable.
 */
export async function readOnlyResponse(userId: string, propertyId: string) {
  const db = supabaseAdmin();
  const { data: profile } = await db.from("profiles").select("plan, plan_expires_at").eq("id", userId).maybeSingle();
  const ent = entitlementsFor((profile?.plan ?? "free") as Plan, profile?.plan_expires_at ? new Date(profile.plan_expires_at) : null);
  const { data: writable } = await db.rpc("property_is_writable", { p_user: userId, p_property: propertyId, p_max: ent.maxProperties });
  if (writable) return null;
  return apiError(
    402,
    "read_only",
    `Your plan covers ${ent.maxProperties} ${ent.maxProperties === 1 ? "property" : "properties"}, so this one is read-only. Guests can still use it. Upgrade to edit it again.`,
  );
}
