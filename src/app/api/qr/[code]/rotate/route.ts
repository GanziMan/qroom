import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/apiError";
import { hostContext } from "@/lib/hostContext";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Retire a QR code (e.g. a guest shared it) and issue a new one. The host reprints that sticker. */
export async function POST(_request: Request, ctx: RouteContext<"/api/qr/[code]/rotate">) {
  const { code } = await ctx.params;
  const host = await hostContext();
  if (!host) return apiError(401, "unauthorized", "Please sign in again.");
  const { data: newCode, error } = await supabaseAdmin().rpc("rotate_qr", { p_user: host.user.id, p_code: code });
  if (error) return apiError(500, "failed", "Could not change the code. Please try again.");
  if (!newCode) return apiError(404, "not_found", "Code not found.");
  revalidatePath("/g/[guideCode]/[lang]", "page");
  revalidatePath("/g/[guideCode]/[lang]/a/[code]", "page");
  return NextResponse.json({ code: newCode });
}
