"use client";

import { useActionState } from "react";
import type { DeleteState } from "./deleteActions";

/** "Type DELETE" confirmation form for irreversible deletes. */
export function DeleteForm({
  action,
  id,
  title,
  description,
}: {
  action: (prev: DeleteState, form: FormData) => Promise<DeleteState>;
  id?: string;
  title: string;
  description: string;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });
  return (
    <form action={formAction} className="flex flex-col gap-2 rounded-md border border-red-200 p-4">
      <h2 className="font-semibold text-red-800">{title}</h2>
      <p className="text-sm text-neutral-700">{description}</p>
      {id && <input type="hidden" name="id" value={id} />}
      <label className="flex flex-col gap-1 text-sm">
        Type DELETE to confirm
        <input name="confirm" autoComplete="off" className="w-40 rounded-md border border-neutral-300 px-2 py-1" />
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="w-fit rounded-md bg-red-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-60">
        {pending ? "Deleting…" : title}
      </button>
    </form>
  );
}
