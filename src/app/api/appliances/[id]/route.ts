import { NextResponse } from "next/server";
import { apiError } from "@/lib/apiError";
import { ReviewInput } from "@/lib/appliances/review";
import type { Json } from "@/lib/supabase/database.types";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/** Save the host's edits (labels, steps, name). Allowed before sign-in too; approval needs an account. */
export async function PUT(request: Request, ctx: RouteContext<"/api/appliances/[id]">) {
  const { id } = await ctx.params;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return apiError(401, "unauthorized", "Please sign in again.");

  const parsed = ReviewInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, "bad_request", "Some fields are invalid. Check the labels and try again.");
  const { name, labels, steps } = parsed.data;

  const { data, error } = await supabaseAdmin().rpc("save_appliance_review", {
    p_user: user.id,
    p_appliance: id,
    p_name: name,
    p_labels: labels as Json,
    p_steps: steps.map((s, i) => ({ ...s, order: i + 1 })) as Json,
  });
  if (error) return apiError(500, "failed", "Could not save. Please try again.");
  if (data === "not_found") return apiError(404, "not_found", "Appliance not found.");
  if (data === "not_ready") return apiError(409, "not_ready", "This appliance hasn't been analysed yet.");
  return NextResponse.json({ ok: true });
}
