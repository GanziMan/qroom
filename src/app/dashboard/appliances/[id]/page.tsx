import Link from "next/link";
import { notFound } from "next/navigation";
import { getAccount } from "@/lib/account";
import { qrUrl } from "@/lib/appUrl";
import { analysisErrorMessage } from "@/lib/appliances/errors";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { QrActions } from "@/components/appliances/QrActions";
import { QrPreview } from "@/components/appliances/QrPreview";
import { ReviewEditor } from "@/components/appliances/review/ReviewEditor";
import type { EditableLabel } from "@/components/appliances/review/types";

export default async function AppliancePage({ params }: PageProps<"/dashboard/appliances/[id]">) {
  const { id } = await params;
  const { user, plan, credits } = await getAccount();
  const supabase = await supabaseServer();
  const { data: app } = await supabase
    .from("appliances")
    .select(
      "id, name, status, error, closeup_hint, property_id, photo_paths, primary_photo_index, steps, pins_path, qr_code, appliance_labels(idx, photo_index, text_original, kind, box, shape, function_en, action_en, risk, confidence, is_verified, is_host_added)",
    )
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!app) notFound();

  const back = (
    <Link href={`/dashboard/properties/${app.property_id}`} className="text-sm text-neutral-500 underline">
      Back to property
    </Link>
  );

  if (app.status === "failed") {
    return (
      <section className="flex flex-col gap-4">
        {back}
        <div role="alert" className="rounded-md bg-red-50 p-3 text-red-800">
          <p>{analysisErrorMessage(app.error)}</p>
          {app.closeup_hint && <p className="mt-1 text-sm">Tip: {app.closeup_hint}</p>}
        </div>
      </section>
    );
  }
  if (app.status !== "needs_review" && app.status !== "ready") {
    return (
      <section className="flex flex-col gap-4">
        {back}
        <p className="text-neutral-600">This appliance is still being analysed. Reload in a moment.</p>
      </section>
    );
  }

  // Photos come from the host's own uploads folder (RLS read policy); pin image is read with the service role.
  const signed = await supabase.storage.from("uploads").createSignedUrls(app.photo_paths, 3600);
  const photoUrls = (signed.data ?? []).map((s) => s.signedUrl ?? "");
  const pinsUrl = app.pins_path
    ? (await supabaseAdmin().storage.from("renders").createSignedUrl(app.pins_path, 3600)).data?.signedUrl
    : null;
  const { data: qr } = app.qr_code
    ? await supabase.from("qr_codes").select("label").eq("code", app.qr_code).maybeSingle()
    : { data: null };

  const labels = [...app.appliance_labels]
    .sort((a, b) => a.idx - b.idx)
    .map((l) => ({
      photo_index: l.photo_index,
      text_original: l.text_original,
      kind: l.kind,
      box: l.box,
      shape: l.shape,
      function_en: l.function_en ?? "",
      action_en: l.action_en ?? "",
      risk: l.risk,
      confidence: l.confidence,
      is_verified: l.is_verified,
      is_host_added: l.is_host_added,
    })) as Omit<EditableLabel, "key">[];
  const steps = ((app.steps ?? []) as { text_en: string; warning: boolean }[]).map((s) => ({ text_en: s.text_en, warning: s.warning }));

  return (
    <section className="flex flex-col gap-6">
      {back}
      {app.status === "ready" && app.qr_code && (
        <div className="flex flex-col gap-3">
          <h1 className="text-2xl font-semibold">{app.name}</h1>
          <QrPreview url={qrUrl(app.qr_code)} label={qr?.label ?? null} />
          <QrActions code={app.qr_code} />
          {plan === "free" && credits <= 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p>
                That&apos;s your free appliance labels used. Your next machine, maybe the washing machine, is one photo away. Unlock more labels and
                remove the watermark: $9/month, or <strong>$29 once</strong> as a founding host.
              </p>
              <Link href="/dashboard/upgrade" className="mt-1 inline-block font-medium underline">
                See plans
              </Link>
            </div>
          )}
          <Link href={`/dashboard/properties/${app.property_id}/print`} className="text-sm underline">
            Print stickers
          </Link>
          {pinsUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from a private bucket
            <img src={pinsUrl} alt={`${app.name} with numbered buttons`} className="w-full rounded-md" />
          )}
          <h2 className="pt-4 text-lg font-semibold">Edit</h2>
        </div>
      )}
      {app.status === "needs_review" && <h1 className="text-2xl font-semibold">Check the labels</h1>}
      <ReviewEditor
        key={app.pins_path ?? "draft"}
        applianceId={app.id}
        status={app.status}
        initialName={app.name}
        photoUrls={photoUrls}
        primaryPhoto={app.primary_photo_index}
        initialLabels={labels}
        initialSteps={steps}
      />
    </section>
  );
}
