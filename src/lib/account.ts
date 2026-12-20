import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { entitlementsFor } from "@/lib/billing/entitlements";
import type { Plan } from "@/lib/billing/products";

/** Signed-in host with plan, credits and entitlements. Redirects to /login when signed out. */
export const getAccount = cache(async () => {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) redirect("/login");

  const [{ data: profile }, { data: wallet }] = await Promise.all([
    supabase.from("profiles").select("plan, plan_expires_at, full_name, email").eq("id", user.id).maybeSingle(),
    supabase.from("credit_wallets").select("balance, reserved").eq("user_id", user.id).maybeSingle(),
  ]);

  const plan = (profile?.plan ?? "free") as Plan;
  const planExpiresAt = profile?.plan_expires_at ? new Date(profile.plan_expires_at) : null;
  return {
    user,
    email: profile?.email ?? user.email ?? "",
    plan,
    credits: wallet?.balance ?? 0,
    entitlements: entitlementsFor(plan, planExpiresAt),
  };
});
