import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/apiError";
import type { NormBox } from "@/lib/ai/imageSize";
import { unconfirmedDanger } from "@/lib/appliances/review";
import { renderPins } from "@/lib/render/pins";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

const Body = z.object({ confirmedDanger: z.array(z.number().int()).default([]) });

/**
 * Approve (or re-publish) an appliance: every danger label must be confirmed, then the pin image
 * is rendered, the credit is charged once and the appliance QR is issued once.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/appliances/[id]/approve">) {
  const { id } = await ctx.params;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return apiError(401, "unauthorized", "Please sign in again.");
  if (user.is_anonymous) return apiError(403, "sign_in_required", "Sign in to save and get your QR.");

  const parsed = Body.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return apiError(400, "bad_request", "Invalid request.");

  const db = supabaseAdmin();
  const { data: app } = await db
    .from("appliances")
    .select("id, property_id, status, photo_paths, primary_photo_index, appliance_labels(idx, photo_index, box, risk)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!app) return apiError(404, "not_found", "Appliance not found.");
  if (app.status !== "needs_review" && app.status !== "ready") return apiError(409, "not_ready", "This appliance hasn't been analysed yet.");
  if (app.appliance_labels.length === 0) return apiError(400, "no_labels", "Add at least one label before approving.");

  const missing = unconfirmedDanger(app.appliance_labels, parsed.data.confirmedDanger);
  if (missing.length) {
    return apiError(400, "confirm_danger", `Confirm the danger labels first: ${missing.map((n) => `#${n}`).join(", ")}.`);
  }

  // S6: pin image for the primary photo, immutable name with a content hash.
  const photoPath = app.photo_paths[app.primary_photo_index] ?? app.photo_paths[0];
  const { data: photo, error: dlErr } = await db.storage.from("uploads").download(photoPath);
  if (dlErr || !photo) return apiError(500, "failed", "Could not read the photo. Please try again.");
  const { webp, hash } = await renderPins(
    Buffer.from(await photo.arrayBuffer()),
    app.appliance_labels
      .filter((l) => l.photo_index === app.primary_photo_index)
      .map((l) => ({ idx: l.idx, box: l.box as NormBox, risk: l.risk })),
  );
  const pinsPath = `${user.id}/${app.property_id}/${app.id}/pins-${hash}.webp`;
  const { error: upErr } = await db.storage.from("renders").upload(pinsPath, webp, { contentType: "image/webp", upsert: true });
  if (upErr) return apiError(500, "failed", "Could not save the image. Please try again.");

  const { data, error } = await db.rpc("approve_appliance", { p_user: user.id, p_appliance: id, p_pins_path: pinsPath });
  if (error || !data?.[0]) return apiError(500, "failed", "Could not approve. Please try again.");
  const { result, qr_code } = data[0];
  if (result === "no_credits") return apiError(402, "no_credits", "You're out of credits. Upgrade or buy a credit pack to publish this appliance.");
  if (result !== "ok") return apiError(409, result, "Could not approve this appliance.");
  return NextResponse.json({ qrCode: qr_code, pinsPath });
}
