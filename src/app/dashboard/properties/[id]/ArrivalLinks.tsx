"use client";

import { useActionState } from "react";
import { createArrivalLink, revokeArrivalLink, type ArrivalState } from "./arrivalActions";
import { CopyText } from "./CopyText";

type Link = { id: string; url: string; guest: string | null; checkout: string | null; expiresAt: string | null; active: boolean };

export function ArrivalLinks({ propertyId, links, enabled }: { propertyId: string; links: Link[]; enabled: boolean }) {
  const [state, action, pending] = useActionState<ArrivalState, FormData>(createArrivalLink, { error: null });
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">Private arrival links</h2>
      <p className="text-sm text-neutral-600">
        Send one link per booking. It shows your private sections (door code, lockbox) and stops working the day after check-out.
      </p>
      {!enabled ? (
        <p className="text-sm">
          Available on paid plans.{" "}
          <a href="/dashboard/upgrade" className="underline">
            See plans
          </a>
        </p>
      ) : (
        <form action={action} className="flex flex-wrap items-end gap-2 text-sm">
          <input type="hidden" name="propertyId" value={propertyId} />
          <label className="flex flex-col gap-1">
            Guest note
            <input name="guest" maxLength={80} placeholder="Sarah · 2 guests" className="rounded-md border border-neutral-300 px-2 py-1.5" />
          </label>
          <label className="flex flex-col gap-1">
            Check-in
            <input name="checkin" type="date" className="rounded-md border border-neutral-300 px-2 py-1.5" />
          </label>
          <label className="flex flex-col gap-1">
            Check-out
            <input name="checkout" type="date" required className="rounded-md border border-neutral-300 px-2 py-1.5" />
          </label>
          <button type="submit" disabled={pending} className="rounded-md bg-neutral-900 px-3 py-2 font-medium text-white disabled:opacity-60">
            Create link
          </button>
          {state.error && (
            <p role="alert" className="w-full text-red-700">
              {state.error}
            </p>
          )}
        </form>
      )}
      {links.length > 0 && (
        <ul className="flex flex-col gap-2 text-sm">
          {links.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-2 rounded-md border border-neutral-200 p-2">
              <span className="font-medium">{l.guest ?? "Guest"}</span>
              <span className="text-neutral-500">
                {l.active ? `until ${l.expiresAt?.slice(0, 10)}` : "expired or revoked"}
              </span>
              {l.active && (
                <>
                  <CopyText text={l.url} />
                  <form action={revokeArrivalLink}>
                    <input type="hidden" name="id" value={l.id} />
                    <button type="submit" className="text-red-700 underline">
                      Revoke
                    </button>
                  </form>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
