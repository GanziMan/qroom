"use server";

import { redirect } from "next/navigation";
import { getAccount } from "@/lib/account";
import { removeStoragePrefix } from "@/lib/ops/storage";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export type DeleteState = { error: string | null };

/** Deletes a property, its photos, renders, exports, QR codes and scans (DB rows cascade). */
export async function deleteProperty(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const { user } = await getAccount();
  const id = String(form.get("id") ?? "");
  if (form.get("confirm") !== "DELETE") return { error: "Type DELETE to confirm." };
  const supabase = await supabaseServer();
  const { data: property } = await supabase.from("properties").select("id").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!property) return { error: "Property not found." };
  try {
    await removeStoragePrefix(`${user.id}/${id}`);
  } catch {
    return { error: "Could not delete the files. Please try again." };
  }
  const { error } = await supabaseAdmin().from("properties").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { error: "Could not delete. Please try again." };
  redirect("/dashboard");
}

/** Deletes the whole account. A renewing subscription must be canceled in the Polar portal first. */
export async function deleteAccount(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const { user } = await getAccount();
  if (form.get("confirm") !== "DELETE") return { error: "Type DELETE to confirm." };
  const db = supabaseAdmin();
  const { data: renewing } = await db.rpc("has_renewing_subscription", { p_user: user.id });
  if (renewing) return { error: "Cancel your subscription first (Manage billing), then delete your account." };
  try {
    await removeStoragePrefix(user.id);
  } catch {
    return { error: "Could not delete your files. Please try again." };
  }
  const { error } = await db.auth.admin.deleteUser(user.id);
  if (error) return { error: "Could not delete the account. Please try again." };
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/?deleted=1");
}
