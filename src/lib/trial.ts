import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type TrialClaimResult = "ok" | "already_used" | "ip_limit" | "global_limit";

/** Per-IP and global daily caps for free anonymous analyses (each costs us ~$0.09). */
export const TRIAL_LIMITS = {
  ipDailyMax: Number(process.env.TRIAL_IP_DAILY_MAX ?? 3),
  globalDailyMax: Number(process.env.TRIAL_GLOBAL_DAILY_MAX ?? 300),
};

/** Reserve the one free analysis for an anonymous visitor. Call before starting Pass A. */
export async function claimTrialAnalysis(anonUserId: string, ipHash: string): Promise<TrialClaimResult> {
  const { data, error } = await supabaseAdmin().rpc("claim_trial_analysis", {
    p_user: anonUserId,
    p_ip_hash: ipHash,
    p_ip_daily_max: TRIAL_LIMITS.ipDailyMax,
    p_global_daily_max: TRIAL_LIMITS.globalDailyMax,
  });
  if (error) throw error;
  return data as TrialClaimResult;
}

export const TRIAL_MESSAGES: Record<Exclude<TrialClaimResult, "ok">, string> = {
  already_used: "You've used your free try. Sign in to save it and label your next appliance.",
  ip_limit: "Too many free tries from this network today. Sign in to keep going.",
  global_limit: "Free tries are busy right now. Sign in to continue — your first 2 appliances are free.",
};
