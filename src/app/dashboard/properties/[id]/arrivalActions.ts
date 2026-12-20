"use server";

import { revalidatePath } from "next/cache";
import { getAccount } from "@/lib/account";
import { arrivalExpiry, isValidDate } from "@/lib/ops/arrival";
import { supabaseServer } from "@/lib/supabase/server";

export type ArrivalState = { error: string | null };

/** Private arrival link for one booking: shows private sections (door code etc.) until the day after check-out. */
export async function createArrivalLink(_prev: ArrivalState, form: FormData): Promise<ArrivalState> {
  const { user, entitlements } = await getAccount();
  if (!entitlements.privateArrivalLinks) return { error: "Private arrival links come with paid plans." };
  const propertyId = String(form.get("propertyId") ?? "");
  const guest = String(form.get("guest") ?? "").trim().slice(0, 80) || null;
  const checkin = form.get("checkin");
  const checkout = form.get("checkout");
  if (!isValidDate(checkout)) return { error: "Choose the check-out date." };
  if (checkin && (!isValidDate(checkin) || checkin > checkout)) return { error: "Check-in must be before check-out." };

  const supabase = await supabaseServer();
  const { data: property } = await supabase.from("properties").select("id, timezone").eq("id", propertyId).eq("user_id", user.id).maybeSingle();
  if (!property) return { error: "Property not found." };
  const expires = arrivalExpiry(checkout, property.timezone);
  if (expires < new Date()) return { error: "That check-out date has passed." };

  const { error } = await supabase.from("booking_access").insert({
    property_id: property.id,
    user_id: user.id,
    guest_name: guest,
    checkin_date: isValidDate(checkin) ? checkin : null,
    checkout_date: checkout,
    expires_at: expires.toISOString(),
  });
  if (error) return { error: "Could not create the link. Please try again." };
  revalidatePath(`/dashboard/properties/${property.id}`);
  return { error: null };
}

export async function revokeArrivalLink(form: FormData): Promise<void> {
  const { user } = await getAccount();
  const id = String(form.get("id") ?? "");
  const supabase = await supabaseServer();
  const { data } = await supabase.from("booking_access").update({ revoked: true }).eq("id", id).eq("user_id", user.id).select("property_id").maybeSingle();
  if (data) revalidatePath(`/dashboard/properties/${data.property_id}`);
}
