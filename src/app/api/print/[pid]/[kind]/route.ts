import { apiError } from "@/lib/apiError";
import { qrUrl } from "@/lib/appUrl";
import { hostContext } from "@/lib/hostContext";
import { isGuestLang, LANG_NAMES } from "@/lib/i18n/langs";
import { posterA5, stickerSheet, wifiCards } from "@/lib/print/layouts";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 60;

const KINDS = {
  stickers: { db: "sticker_sheet", file: "stickers" },
  poster: { db: "poster_a5", file: "poster" },
  wifi: { db: "wifi_card", file: "wifi-card" },
} as const;

/** Print PDFs (S10). Generated on request, kept in the private exports bucket for history. */
export async function GET(request: Request, ctx: RouteContext<"/api/print/[pid]/[kind]">) {
  const { pid, kind } = await ctx.params;
  if (!(kind in KINDS)) return apiError(404, "not_found", "Unknown print type.");
  const host = await hostContext();
  if (!host) return apiError(401, "unauthorized", "Please sign in again.");
  const { user, entitlements } = host;
  const db = supabaseAdmin();

  const { data: property } = await db
    .from("properties")
    .select("id, name, host_lang, languages")
    .eq("id", pid)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!property) return apiError(404, "not_found", "Property not found.");

  let pdf: Uint8Array;
  let meta: Record<string, unknown> = { watermarked: entitlements.watermark };
  if (kind === "stickers") {
    const ids = new URL(request.url).searchParams.getAll("ids").flatMap((v) => v.split(",")).filter(Boolean);
    let q = db.from("appliances").select("id, name, qr_code, created_at").eq("property_id", pid).eq("status", "ready").not("qr_code", "is", null);
    if (ids.length) q = q.in("id", ids);
    const { data: apps } = await q.order("created_at");
    if (!apps?.length) return apiError(400, "nothing_to_print", "Approve at least one appliance first.");
    const { data: codes } = await db.from("qr_codes").select("code, label").in("code", apps.map((a) => a.qr_code!));
    const label = new Map((codes ?? []).map((c) => [c.code, c.label ?? ""]));
    pdf = await stickerSheet({
      propertyName: property.name,
      hostLang: property.host_lang,
      watermark: entitlements.watermark,
      items: apps.map((a) => ({ name: a.name, label: label.get(a.qr_code!) ?? "", url: qrUrl(a.qr_code!) })),
    });
    meta = { ...meta, appliance_ids: apps.map((a) => a.id) };
  } else {
    const { data: guideCode } = await db.rpc("ensure_guide_qr", { p_user: user.id, p_property: pid });
    if (!guideCode) return apiError(500, "failed", "Could not create the guide QR.");
    if (kind === "poster") {
      pdf = await posterA5({
        propertyName: property.name,
        hostLang: property.host_lang,
        url: qrUrl(guideCode),
        languages: property.languages.filter(isGuestLang).map((l) => LANG_NAMES[l].native),
        watermark: entitlements.watermark,
      });
    } else {
      const { data: wifi } = await db.from("guide_sections").select("items").eq("property_id", pid).eq("kind", "wifi").limit(1).maybeSingle();
      const items = (wifi?.items ?? []) as { label?: string; value?: string }[];
      const find = (re: RegExp) => items.find((i) => re.test(i.label ?? ""))?.value?.trim() || null;
      pdf = await wifiCards({
        propertyName: property.name,
        hostLang: property.host_lang,
        ssid: find(/network|ssid|name|이름|ネットワーク/i),
        password: find(/pass|비밀번호|パスワード|密码/i),
        url: qrUrl(guideCode),
        watermark: entitlements.watermark,
      });
    }
  }

  const k = KINDS[kind as keyof typeof KINDS];
  const path = `${user.id}/${pid}/${k.file}-${Date.now()}.pdf`;
  const { error: upErr } = await db.storage.from("exports").upload(path, pdf, { contentType: "application/pdf" });
  if (!upErr) await db.from("print_exports").insert({ user_id: user.id, property_id: pid, kind: k.db, storage_path: path, meta: meta as never });

  return new Response(Buffer.from(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="qroom-${k.file}.pdf"`,
      "cache-control": "no-store",
    },
  });
}
