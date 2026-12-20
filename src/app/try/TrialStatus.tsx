"use client";

import { useRouter } from "next/navigation";
import { useTrialSession } from "@/components/auth/TrialSession";
import { SaveGate } from "@/components/auth/SaveGate";
import { ApplianceUploader } from "@/components/appliances/ApplianceUploader";
import { LabelPreview } from "@/components/appliances/LabelPreview";

export function TrialStatus() {
  const session = useTrialSession();
  const router = useRouter();
  if (session.status === "loading") return <p className="text-neutral-600">Getting things ready…</p>;
  if (session.status === "error") return <p role="alert" className="text-red-700">{session.message}</p>;

  return (
    <ApplianceUploader
      askHostLang
      onDone={(applianceId) => {
        const next = `/dashboard/appliances/${applianceId}`;
        return (
          <div className="flex flex-col gap-6">
            <LabelPreview applianceId={applianceId} />
            <SaveGate next={next} onProceed={() => router.push(next)} />
          </div>
        );
      }}
    />
  );
}
