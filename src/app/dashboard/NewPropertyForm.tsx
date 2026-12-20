"use client";

import { useActionState } from "react";
import { createProperty, type CreatePropertyState } from "./actions";

const LANGS = [
  ["en", "English"],
  ["ko", "한국어"],
  ["ja", "日本語"],
  ["zh-Hans", "简体中文"],
  ["es", "Español"],
  ["de", "Deutsch"],
  ["fr", "Français"],
  ["pt", "Português"],
] as const;

export function NewPropertyForm() {
  const [state, action, pending] = useActionState<CreatePropertyState, FormData>(createProperty, { error: null });
  return (
    <form action={action} className="flex flex-col gap-3 rounded-md border border-neutral-200 p-4">
      <h2 className="font-semibold">Add a place</h2>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Name</span>
        <input name="name" required maxLength={80} placeholder="e.g. Mangwon Studio" className="rounded-md border border-neutral-300 px-3 py-2" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Your language</span>
        <select name="host_lang" defaultValue="en" className="rounded-md border border-neutral-300 px-3 py-2">
          {LANGS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="self-start rounded-md bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-60">
        Create
      </button>
    </form>
  );
}
