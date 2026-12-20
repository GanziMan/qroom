"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Download links and "change code" for an approved appliance's QR. */
export function QrActions({ code }: { code: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function rotate() {
    if (!window.confirm("Make a new code? The old sticker will stop working and show “This guide has moved”. You'll need to print a new sticker.")) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/qr/${code}/rotate`, { method: "POST" });
    setBusy(false);
    if (res.ok) router.refresh();
    else setError("Could not change the code. Please try again.");
  }

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <a className="underline" href={`/api/qr/${code}/png`}>
        Download PNG
      </a>
      <a className="underline" href={`/api/qr/${code}/svg`}>
        Download SVG
      </a>
      <button type="button" disabled={busy} onClick={rotate} className="text-red-700 underline disabled:opacity-60">
        Change code (old sticker stops working)
      </button>
      {error && <span role="alert" className="text-red-700">{error}</span>}
    </div>
  );
}
