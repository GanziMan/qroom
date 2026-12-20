import "server-only";
import type { GuestLang } from "@/lib/appliances/types";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Guest-facing reads. Service role, so every query here must filter to published content:
 * appliances with status 'ready' and is_published, on an active QR code.
 */

export type GuestProperty = {
  id: string;
  name: string;
  guideCode: string;
  languages: string[];
  defaultLang: string;
  hostLang: string;
  published: boolean;
};

export async function getGuestProperty(guideCode: string): Promise<GuestProperty | null> {
  const { data } = await supabaseAdmin()
    .from("properties")
    .select("id, name, guide_code, languages, default_guest_lang, host_lang, status")
    .eq("guide_code", guideCode)
    .neq("status", "archived")
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    guideCode: data.guide_code,
    languages: data.languages,
    defaultLang: data.default_guest_lang,
    hostLang: data.host_lang,
    published: data.status === "published",
  };
}

export async function listGuestAppliances(propertyId: string, lang: GuestLang) {
  const { data } = await supabaseAdmin()
    .from("appliances")
    .select("id, name, qr_code, summary_i18n, created_at")
    .eq("property_id", propertyId)
    .eq("status", "ready")
    .eq("is_published", true)
    .order("created_at");
  return (data ?? [])
    .filter((a) => a.qr_code)
    .map((a) => ({ code: a.qr_code!, name: localizedName(a.summary_i18n, lang) ?? a.name }));
}

type LabelI18n = { label?: string; function?: string; action?: string; check?: string };

export type GuestAppliance = {
  id: string;
  name: string;
  translated: boolean; // false = showing English while the translation is made
  imageUrl: string | null;
  labels: {
    idx: number;
    original: string | null;
    label: string | null;
    function: string;
    action: string;
    risk: string;
    showEnglish: boolean; // danger label whose back-translation did not match
    functionEn: string;
    actionEn: string;
  }[];
  steps: { text: string; warning: boolean }[];
  safetyNotes: string[];
};

export async function getGuestAppliance(propertyId: string, code: string, lang: GuestLang): Promise<GuestAppliance | null> {
  const db = supabaseAdmin();
  const { data: qr } = await db
    .from("qr_codes")
    .select("appliance_id")
    .eq("code", code)
    .eq("kind", "appliance")
    .eq("is_active", true)
    .eq("property_id", propertyId)
    .maybeSingle();
  if (!qr?.appliance_id) return null;
  const { data: a } = await db
    .from("appliances")
    .select("id, name, pins_path, summary_i18n, steps, appliance_labels(idx, text_original, function_en, action_en, risk, i18n)")
    .eq("id", qr.appliance_id)
    .eq("status", "ready")
    .eq("is_published", true)
    .maybeSingle();
  if (!a) return null;

  const summary = a.summary_i18n as Record<string, { name?: string; safety_notes?: string[] } | undefined>;
  const translated = lang === "en" || Boolean(summary[lang]);
  const use = translated ? lang : "en";
  const steps = (a.steps ?? []) as { text_en: string; warning: boolean; i18n?: Record<string, string> }[];
  const hash = a.pins_path?.match(/pins-([0-9a-f]+)\.webp$/)?.[1];

  return {
    id: a.id,
    name: (use !== "en" ? summary[use]?.name : null) ?? a.name,
    translated,
    imageUrl: a.pins_path ? `/api/g/img/${code}?v=${hash ?? "0"}` : null,
    labels: [...a.appliance_labels]
      .sort((x, y) => x.idx - y.idx)
      .map((l) => {
        const t = use !== "en" ? ((l.i18n as Record<string, LabelI18n>)[use] ?? null) : null;
        return {
          idx: l.idx,
          original: l.text_original,
          label: t?.label ?? null,
          function: t?.function ?? l.function_en ?? "",
          action: t?.action ?? l.action_en ?? "",
          risk: l.risk,
          showEnglish: Boolean(t && l.risk === "danger" && t.check !== "ok"),
          functionEn: l.function_en ?? "",
          actionEn: l.action_en ?? "",
        };
      }),
    steps: steps.map((s) => ({ text: (use !== "en" ? s.i18n?.[use] : null) ?? s.text_en, warning: s.warning })),
    safetyNotes: (use !== "en" ? summary[use]?.safety_notes : null) ?? summary.en?.safety_notes ?? [],
  };
}

function localizedName(summary: unknown, lang: string): string | null {
  const s = summary as Record<string, { name?: string } | undefined>;
  return lang !== "en" ? (s[lang]?.name ?? null) : null;
}

export type GuestSection = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  items: { label: string; value: string }[];
};

/**
 * Public guide sections in the guest's language. Host-language guests read the source.
 * Others read the translation (a stale one is better than none). `missing` is true when
 * a section has no current translation yet, so the page can ask for one.
 */
export async function listGuestSections(property: GuestProperty, lang: GuestLang): Promise<{ sections: GuestSection[]; missing: boolean }> {
  if (!property.published) return { sections: [], missing: false };
  const db = supabaseAdmin();
  const { data } = await db
    .from("guide_sections")
    .select("id, kind, title, body, items, sort_order")
    .eq("property_id", property.id)
    .eq("is_visible", true)
    .eq("is_private", false)
    .order("sort_order");
  const source = (data ?? []).map((s) => ({ id: s.id, kind: s.kind, title: s.title, body: s.body, items: toItems(s.items) }));
  if (lang === property.hostLang || source.length === 0) return { sections: source, missing: false };

  const { data: tr } = await db
    .from("section_translations")
    .select("section_id, title, body, items, status")
    .eq("property_id", property.id)
    .eq("lang", lang)
    .in("status", ["ready", "stale"]);
  const byId = new Map((tr ?? []).map((t) => [t.section_id, t]));
  let missing = false;
  const sections = source.map((s) => {
    const t = byId.get(s.id);
    if (!t?.title) {
      missing = true;
      return s;
    }
    if (t.status !== "ready") missing = true;
    const items = toItems(t.items);
    return { ...s, title: t.title, body: t.body, items: items.length === s.items.length ? items : s.items };
  });
  return { sections, missing };
}

function toItems(v: unknown): { label: string; value: string }[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((i: { label?: unknown; value?: unknown } | null) =>
    i && typeof i.label === "string" && typeof i.value === "string" ? [{ label: i.label, value: i.value }] : [],
  );
}
