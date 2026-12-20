import { after, NextResponse } from "next/server";
import { apiError } from "@/lib/apiError";
import { readOnlyResponse } from "@/lib/billing/writable";
import { MAX_PHOTOS, photoPath } from "@/lib/appliances/paths";
import { ipHash } from "@/lib/ipHash";
import { runAnalyzeJob } from "@/lib/jobs/analyzeApplianceJob";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { TRIAL_LIMITS, TRIAL_MESSAGES } from "@/lib/trial";

// The analysis runs in after() and shares this function's time limit.
export const maxDuration = 300;

const START_ERRORS: Record<string, [number, string]> = {
  not_found: [404, "Appliance not found."],
  busy: [409, "This appliance is already being analysed."],
  already_analyzed: [409, "This appliance has already been analysed."],
  no_photos: [400, "Upload at least one photo first."],
  no_credits: [402, "You're out of credits. Upgrade or buy a credit pack to label more appliances."],
  ...Object.fromEntries(Object.entries(TRIAL_MESSAGES).map(([k, v]) => [k, [429, v] as [number, string]])),
};

/** Start the analysis of an uploaded appliance: free trial for anonymous visitors, 1 credit otherwise. */
export async function POST(request: Request, ctx: RouteContext<"/api/appliances/[id]/analyze">) {
  const { id } = await ctx.params;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return apiError(401, "unauthorized", "Please reload the page and try again.");

  const db = supabaseAdmin();
  const { data: allowed } = await db.rpc("hit_rate_limit", { p_key: `analyze:${user.id}`, p_window_seconds: 3600, p_max: 20 });
  if (!allowed) return apiError(429, "rate_limited", "Too many analyses in a short time. Try again in an hour.");

  const { data: app } = await db
    .from("appliances")
    .select("id, property_id, status")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!app) return apiError(404, "not_found", "Appliance not found.");
  if (!user.is_anonymous) {
    const ro = await readOnlyResponse(user.id, app.property_id);
    if (ro) return ro;
  }

  // Record which photos actually arrived (uploaded straight to Storage with signed URLs).
  if (app.status === "draft" || app.status === "failed") {
    const folder = photoPath(user.id, app.property_id, id, 0).replace(/\/0\.jpg$/, "");
    const { data: files } = await db.storage.from("uploads").list(folder);
    const paths = Array.from({ length: MAX_PHOTOS }, (_, i) => photoPath(user.id, app.property_id, id, i)).filter((p) =>
      files?.some((f) => p.endsWith(`/${f.name}`)),
    );
    await db.from("appliances").update({ photo_paths: paths }).eq("id", id);
  }

  const { data, error } = await db.rpc("start_appliance_analysis", {
    p_user: user.id,
    p_appliance: id,
    p_mode: user.is_anonymous ? "trial" : "credit",
    p_ip_hash: user.is_anonymous ? ipHash(request.headers) : undefined,
    p_ip_daily_max: TRIAL_LIMITS.ipDailyMax,
    p_global_daily_max: TRIAL_LIMITS.globalDailyMax,
  });
  if (error || !data?.[0]) return apiError(500, "failed", "Could not start the analysis. Please try again.");
  const { result, job_id } = data[0];
  if (result !== "ok") {
    const [status, message] = START_ERRORS[result] ?? [500, "Could not start the analysis."];
    return apiError(status, result, message);
  }

  after(() => runAnalyzeJob(job_id));
  return NextResponse.json({ jobId: job_id }, { status: 202 });
}
