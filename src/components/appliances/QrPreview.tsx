"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** On-screen QR for an approved appliance. Print-quality vector QR comes with the sticker PDF. */
export function QrPreview({ url, label }: { url: string; label: string | null }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 4, width: 320 }).then(setSrc, () => setSrc(null));
  }, [url]);
  return (
    <div className="flex items-center gap-4 rounded-md border border-neutral-200 p-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
      {src && <img src={src} alt={`QR code for ${url}`} width={160} height={160} />}
      <div className="flex flex-col gap-1 text-sm">
        {label && <span className="text-lg font-semibold">{label}</span>}
        <span className="break-all text-neutral-600">{url}</span>
      </div>
    </div>
  );
}
