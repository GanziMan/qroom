import QRCode from "qrcode";
import { qrUrl } from "@/lib/appUrl";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** 1024px PNG QR (300 dpi at ~87mm). */
export async function GET(_request: Request, ctx: RouteContext<"/api/qr/[code]/png">) {
  const { code } = await ctx.params;
  const { data } = await supabaseAdmin().from("qr_codes").select("code").eq("code", code).eq("is_active", true).maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });
  const png = await QRCode.toBuffer(qrUrl(code), { type: "png", errorCorrectionLevel: "M", margin: 4, width: 1024 });
  return new Response(new Uint8Array(png), {
    headers: { "content-type": "image/png", "content-disposition": `attachment; filename="qroom-${code}.png"`, "cache-control": "public, max-age=86400" },
  });
}
