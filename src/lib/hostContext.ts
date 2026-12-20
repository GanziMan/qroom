import "server-only";
import { entitlementsFor } from "@/lib/billing/entitlements";
import type { Plan } from "@/lib/billing/products";
import { supabaseServer } from "@/lib/supabase/server";

/** Signed-in (non-anonymous) host and their entitlements, for route handlers. Null when signed out. */
export async function hostContext() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return null;
  const { data: profile } = await supabase.from("profiles").select("plan, plan_expires_at").eq("id", user.id).maybeSingle();
  const entitlements = entitlementsFor(
    (profile?.plan ?? "free") as Plan,
    profile?.plan_expires_at ? new Date(profile.plan_expires_at) : null,
  );
  return { user, supabase, entitlements };
}
