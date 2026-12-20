import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/guest/CopyButton";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Per-booking secrets: never cache, never index.
export const dynamic = "force-dynamic";
export const metadata = { title: "Arrival details", robots: { index: false, follow: false } };

type Item = { label: string; value: string };

/** Private arrival page: the property's private sections, only while the booking link is valid. */
export default async function ArrivalPage({ params }: PageProps<"/a/[token]">) {
  const { token } = await params;
  if (!/^[A-Za-z0-9]{10,40}$/.test(token)) notFound();
  const db = supabaseAdmin();
  const { data: link } = await db
    .from("booking_access")
    .select("property_id, guest_name, checkin_date, checkout_date, expires_at, revoked")
    .eq("token", token)
    .maybeSingle();
  const valid = link && !link.revoked && (!link.expires_at || new Date(link.expires_at) > new Date());
  if (!link || !valid) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <h1 className="text-xl font-semibold">This arrival link has expired</h1>
        <p className="text-neutral-700">Please message your host for a new one.</p>
      </main>
    );
  }

  const [{ data: property }, { data: sections }] = await Promise.all([
    db.from("properties").select("name, guide_code, default_guest_lang, host_lang, status").eq("id", link.property_id).maybeSingle(),
    db.from("guide_sections").select("id, title, body, items").eq("property_id", link.property_id).eq("is_private", true).eq("is_visible", true).order("sort_order"),
  ]);
  if (!property) notFound();

  return (
    <main lang={property.host_lang} className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-6">
      <div>
        <p className="text-sm text-neutral-600">Arrival details{link.guest_name ? ` for ${link.guest_name}` : ""}</p>
        <h1 className="text-2xl font-semibold">{property.name}</h1>
        {link.checkout_date && <p className="text-sm text-neutral-600">Valid until the day after check-out ({link.checkout_date}).</p>}
      </div>
      {(sections ?? []).length === 0 && <p className="text-neutral-700">Your host hasn&apos;t added private arrival details yet.</p>}
      {(sections ?? []).map((s) => (
        <section key={s.id} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{s.title}</h2>
          {Array.isArray(s.items) &&
            (s.items as Item[]).map((i, n) => (
              <div key={n} className="flex items-center gap-2 rounded-md border border-neutral-200 px-3 py-2">
                <span className="w-28 shrink-0 text-sm text-neutral-600">{i.label}</span>
                <span className="min-w-0 flex-1 break-words font-medium">{i.value}</span>
                {i.value && <CopyButton value={i.value} label="Copy" done="Copied" />}
              </div>
            ))}
          {s.body && <p className="whitespace-pre-line">{s.body}</p>}
        </section>
      ))}
      {property.status === "published" && (
        <Link href={`/g/${property.guide_code}/${property.default_guest_lang}`} prefetch={false} className="underline">
          Open the full house guide
        </Link>
      )}
    </main>
  );
}
