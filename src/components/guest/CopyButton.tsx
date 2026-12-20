"use client";

import { useState } from "react";

/** Copies a guide value (e.g. the Wi-Fi password) to the clipboard. */
export function CopyButton({ value, label, done }: { value: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="shrink-0 rounded border border-neutral-300 px-2 py-1 text-xs"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // Clipboard blocked (e.g. insecure context): the value is still selectable on screen.
        }
      }}
    >
      {copied ? done : label}
    </button>
  );
}
