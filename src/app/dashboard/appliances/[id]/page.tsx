import Link from "next/link";
import { notFound } from "next/navigation";
import { getAccount } from "@/lib/account";
import { analysisErrorMessage } from "@/lib/appliances/errors";
import { supabaseServer } from "@/lib/supabase/server";
import { LabelPreview } from "@/components/appliances/LabelPreview";

/** Appliance result. The editable review screen (pins, steps, approve) replaces this view in the next PR. */
export default async function AppliancePage({ params }: PageProps<"/dashboard/appliances/[id]">) {
  const { id } = await params;
  const { user } = await getAccount();
  const supabase = await supabaseServer();
  const { data: app } = await supabase
    .from("appliances")
    .select("id, name, status, error, closeup_hint, property_id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!app) notFound();

  return (
    <section className="flex flex-col gap-4">
      <Link href={`/dashboard/properties/${app.property_id}`} className="text-sm text-neutral-500 underline">
        Back to property
      </Link>
      {app.status === "needs_review" || app.status === "ready" ? (
        <LabelPreview applianceId={app.id} />
      ) : app.status === "failed" ? (
        <div role="alert" className="rounded-md bg-red-50 p-3 text-red-800">
          <p>{analysisErrorMessage(app.error)}</p>
          {app.closeup_hint && <p className="mt-1 text-sm">Tip: {app.closeup_hint}</p>}
        </div>
      ) : (
        <p className="text-neutral-600">This appliance is still being analysed. Reload in a moment.</p>
      )}
    </section>
  );
}
