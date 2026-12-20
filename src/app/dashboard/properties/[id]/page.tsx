import Link from "next/link";
import { notFound } from "next/navigation";
import { getAccount } from "@/lib/account";
import { supabaseServer } from "@/lib/supabase/server";
import { AddAppliance } from "./AddAppliance";

const STATUS_TEXT: Record<string, string> = {
  draft: "Not analysed",
  queued: "Waiting…",
  analyzing: "Analysing…",
  needs_review: "Ready to review",
  ready: "Approved",
  failed: "Needs a new photo",
};

export default async function PropertyPage({ params }: PageProps<"/dashboard/properties/[id]">) {
  const { id } = await params;
  const { user, credits } = await getAccount();
  const supabase = await supabaseServer();
  const { data: property } = await supabase
    .from("properties")
    .select("id, name, appliances(id, name, status, created_at)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!property) notFound();

  const appliances = [...property.appliances].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <section className="flex flex-col gap-6">
      <div>
        <Link href="/dashboard" className="text-sm text-neutral-500 underline">
          All properties
        </Link>
        <h1 className="text-2xl font-semibold">{property.name}</h1>
        <div className="flex gap-4 text-sm">
          <Link href={`/dashboard/properties/${property.id}/guide`} className="underline">
            Guest guide
          </Link>
          <Link href={`/dashboard/properties/${property.id}/print`} className="underline">
            Print stickers, poster and Wi-Fi card
          </Link>
        </div>
      </div>
      <ul className="flex flex-col gap-2">
        {appliances.map((a) => (
          <li key={a.id}>
            <Link href={`/dashboard/appliances/${a.id}`} className="flex justify-between rounded-md border border-neutral-200 p-3 hover:bg-neutral-50">
              <span className="font-medium">{a.name || "Untitled appliance"}</span>
              <span className="text-sm text-neutral-500">{STATUS_TEXT[a.status] ?? a.status}</span>
            </Link>
          </li>
        ))}
        {appliances.length === 0 && <li className="text-neutral-600">No appliances yet.</li>}
      </ul>
      <div className="flex flex-col gap-2">
        <h2 className="font-semibold">Add an appliance</h2>
        <p className="text-sm text-neutral-600">Uses 1 credit. You have {credits}. Credits come back if the analysis fails.</p>
        <AddAppliance propertyId={property.id} />
      </div>
    </section>
  );
}
