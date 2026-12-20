import QRCode from "qrcode";
import { qrUrl } from "@/lib/appUrl";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Vector QR for hosts who print their own labels. Codes are public (they are printed), so no auth. */
export async function GET(_request: Request, ctx: RouteContext<"/api/qr/[code]/svg">) {
  const { code } = await ctx.params;
  const { data } = await supabaseAdmin().from("qr_codes").select("code").eq("code", code).eq("is_active", true).maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });
  const svg = await QRCode.toString(qrUrl(code), { type: "svg", errorCorrectionLevel: "M", margin: 4 });
  return new Response(svg, {
    headers: { "content-type": "image/svg+xml", "content-disposition": `attachment; filename="qroom-${code}.svg"`, "cache-control": "public, max-age=86400" },
  });
}
