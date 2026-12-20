"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ApplianceUploader } from "@/components/appliances/ApplianceUploader";

function GoTo({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => router.push(href), [router, href]);
  return <p className="text-neutral-600">Done. Opening the labels…</p>;
}

export function AddAppliance({ propertyId }: { propertyId: string }) {
  return <ApplianceUploader propertyId={propertyId} onDone={(id) => <GoTo href={`/dashboard/appliances/${id}`} />} />;
}
