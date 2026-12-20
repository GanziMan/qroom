import { NextResponse } from "next/server";
import { ipHash } from "@/lib/ipHash";
import { deviceType, pickLang, toGuestLang } from "@/lib/i18n/langs";
import { supabaseAdmin } from "@/lib/supabase/admin";

const MOVED_HTML = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Guide moved</title><body style="font-family:system-ui;padding:2rem;max-width:28rem;margin:auto"><h1 style="font-size:1.25rem">This guide has moved.</h1><p>Ask your host for the new QR code.</p></body></html>`;

/** Printed QR target: log the scan (bots excluded), pick the guest's language, redirect. */
export async function GET(request: Request, ctx: RouteContext<"/q/[code]">) {
  const { code } = await ctx.params;
  const h = request.headers;
  const device = deviceType(h.get("user-agent"));
  const firstLang = toGuestLang((h.get("accept-language") ?? "").split(",")[0]?.split(";")[0] ?? "");

  const { data, error } = await supabaseAdmin().rpc("log_scan", {
    p_code: code,
    p_lang: firstLang ?? "",
    p_country: h.get("x-vercel-ip-country") ?? "",
    p_device: device,
    p_referrer: h.get("referer") ?? "",
    p_ip_hash: process.env.SCAN_HASH_PEPPER ? ipHash(h) : "",
    p_count: device !== "bot",
  });
  const row = data?.[0];
  if (error || !row) return new NextResponse("Not found", { status: 404 });
  if (!row.is_active) return new NextResponse(MOVED_HTML, { status: 410, headers: { "content-type": "text/html; charset=utf-8" } });

  const lang = pickLang(h.get("accept-language"), row.languages, row.default_lang);
  const path = row.kind === "appliance" ? `/g/${row.guide_code}/${lang}/a/${row.appliance_code}` : `/g/${row.guide_code}/${lang}`;
  const res = NextResponse.redirect(new URL(path, request.url), 302);
  res.headers.set("cache-control", "no-store");
  return res;
}
