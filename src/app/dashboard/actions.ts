"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { GUEST_LANGS } from "@/lib/appliances/types";
import { supabaseServer } from "@/lib/supabase/server";

const PropertyInput = z.object({
  name: z.string().trim().min(1).max(80),
  host_lang: z.enum(GUEST_LANGS),
});

export type CreatePropertyState = { error: string | null };

/** Minimal property setup: name + the host's language. The rest comes with the guide editor. */
export async function createProperty(_prev: CreatePropertyState, form: FormData): Promise<CreatePropertyState> {
  const { user, entitlements } = await getAccount();
  const parsed = PropertyInput.safeParse({ name: form.get("name"), host_lang: form.get("host_lang") });
  if (!parsed.success) return { error: "Enter a name for your place." };

  const supabase = await supabaseServer();
  const { count } = await supabase.from("properties").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= entitlements.maxProperties) {
    return { error: `Your plan covers ${entitlements.maxProperties} ${entitlements.maxProperties === 1 ? "property" : "properties"}. Upgrade to add more.` };
  }
  const { data, error } = await supabase
    .from("properties")
    .insert({ user_id: user.id, name: parsed.data.name, host_lang: parsed.data.host_lang })
    .select("id")
    .single();
  if (error || !data) return { error: "Could not save. Please try again." };
  redirect(`/dashboard/properties/${data.id}`);
}
