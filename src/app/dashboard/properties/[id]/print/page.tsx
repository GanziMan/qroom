import Link from "next/link";
import { notFound } from "next/navigation";
import { getAccount } from "@/lib/account";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Print · Qroom" };

export default async function PrintPage({ params }: PageProps<"/dashboard/properties/[id]/print">) {
  const { id } = await params;
  const { user, entitlements } = await getAccount();
  const supabase = await supabaseServer();
  const { data: property } = await supabase
    .from("properties")
    .select("id, name, appliances(id, name, status, qr_code, created_at)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!property) notFound();
  const ready = property.appliances.filter((a) => a.status === "ready" && a.qr_code).sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <section className="flex flex-col gap-6">
      <div>
        <Link href={`/dashboard/properties/${id}`} className="text-sm text-neutral-500 underline">
          Back to {property.name}
        </Link>
        <h1 className="text-2xl font-semibold">Print</h1>
        <p className="text-sm text-neutral-600">Print at 100% (turn off &quot;fit to page&quot;). Stickers are 50×30mm with a 22mm QR.</p>
        {entitlements.watermark && <p className="text-sm text-neutral-500">Free plan prints include a small Qroom mark.</p>}
      </div>

      <form action={`/api/print/${id}/stickers`} method="get" className="flex flex-col gap-2 rounded-md border border-neutral-200 p-4">
        <h2 className="font-semibold">Appliance stickers (A4, 12 per page)</h2>
        {ready.length === 0 ? (
          <p className="text-sm text-neutral-600">Approve an appliance to print its sticker.</p>
        ) : (
          <>
            {ready.map((a) => (
              <label key={a.id} className="flex items-center gap-2">
                <input type="checkbox" name="ids" value={a.id} defaultChecked />
                {a.name}
              </label>
            ))}
            <button className="self-start rounded-md bg-neutral-900 px-4 py-2 font-medium text-white">Download sticker PDF</button>
          </>
        )}
      </form>

      <div className="flex flex-col gap-2 rounded-md border border-neutral-200 p-4">
        <h2 className="font-semibold">Guide QR</h2>
        <a className="underline" href={`/api/print/${id}/poster`}>
          A5 poster for the door or fridge (PDF)
        </a>
        <a className="underline" href={`/api/print/${id}/wifi`}>
          Wi-Fi cards, 100×70mm (PDF)
        </a>
        <p className="text-sm text-neutral-500">Wi-Fi details come from the guide; until then the card has blank lines to write on.</p>
      </div>
    </section>
  );
}
