import { supabaseAdmin } from "@/lib/supabase/admin";

/** Guest pin image from the private renders bucket. The URL carries the render hash, so it is immutable. */
export async function GET(request: Request, ctx: RouteContext<"/api/g/img/[code]">) {
  const { code } = await ctx.params;
  const db = supabaseAdmin();
  const { data: qr } = await db.from("qr_codes").select("appliance_id").eq("code", code).eq("is_active", true).maybeSingle();
  if (!qr?.appliance_id) return new Response("Not found", { status: 404 });
  const { data: app } = await db
    .from("appliances")
    .select("pins_path")
    .eq("id", qr.appliance_id)
    .eq("status", "ready")
    .eq("is_published", true)
    .maybeSingle();
  if (!app?.pins_path) return new Response("Not found", { status: 404 });

  const { data: file } = await db.storage.from("renders").download(app.pins_path);
  if (!file) return new Response("Not found", { status: 404 });
  const requested = new URL(request.url).searchParams.get("v");
  const current = app.pins_path.match(/pins-([0-9a-f]+)\.webp$/)?.[1];
  return new Response(file, {
    headers: {
      "content-type": "image/webp",
      "cache-control": requested && requested === current ? "public, max-age=31536000, immutable" : "public, max-age=300",
    },
  });
}
