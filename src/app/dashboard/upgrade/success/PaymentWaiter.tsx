"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Waits up to ~15 s for the webhook to record the payment, then goes to the dashboard. */
export function PaymentWaiter({ checkoutId }: { checkoutId: string | null }) {
  const router = useRouter();
  const [late, setLate] = useState(!checkoutId);

  useEffect(() => {
    if (!checkoutId) return;
    let stop = false;
    const started = Date.now();
    (async () => {
      while (!stop && Date.now() - started < 15_000) {
        const res = await fetch(`/api/checkout/status?checkout_id=${encodeURIComponent(checkoutId)}`).catch(() => null);
        const body = res?.ok ? await res.json() : null;
        if (body?.done) {
          router.replace("/dashboard?paid=1");
          router.refresh();
          return;
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      if (!stop) setLate(true);
    })();
    return () => {
      stop = true;
    };
  }, [checkoutId, router]);

  if (!late) return <p role="status">Confirming your payment…</p>;
  return (
    <p>
      Your payment went through. Your plan and credits will appear in a minute; you&apos;ll also get a receipt by email.{" "}
      <a href="/dashboard" className="underline">
        Go to your dashboard
      </a>
    </p>
  );
}
