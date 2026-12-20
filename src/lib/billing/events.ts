import { PRODUCTS, type ProductKey } from "./products";

/**
 * Pure mapping from Polar webhook data to what the billing RPCs take. Kept free of I/O so it
 * can be unit-tested; the webhook route does the calls.
 */

export type SubscriptionRowStatus = "active" | "past_due" | "canceled" | "revoked";

/** Polar subscription status (+ event) -> subscriptions.status. */
export function subscriptionRowStatus(eventType: string, status: string, cancelAtPeriodEnd: boolean): SubscriptionRowStatus {
  if (eventType === "subscription.revoked") return "revoked";
  if (status === "canceled" || status === "incomplete_expired" || status === "unpaid") return "revoked";
  if (status === "past_due") return "past_due";
  if (cancelAtPeriodEnd) return "canceled";
  return "active";
}

/** Resolve a Polar product id to our catalogue key. `lookup` maps env product ids. */
export function productKeyFor(polarProductId: string | null | undefined, lookup: (id: string) => ProductKey | undefined): ProductKey | null {
  if (!polarProductId) return null;
  return lookup(polarProductId) ?? null;
}

/** Credits an order grants: the product's grant for purchases, subscription starts and renewals. */
export function orderCredits(key: ProductKey | null, billingReason: string): number {
  if (!key) return 0;
  if (billingReason === "subscription_update" || billingReason === "subscription_meter_cycle") return 0;
  return PRODUCTS[key].credits;
}

/** The Supabase user id we sent as external_customer_id, if it looks like one. */
export function userIdFrom(externalId: string | null | undefined): string | null {
  return externalId && /^[0-9a-f-]{36}$/i.test(externalId) ? externalId : null;
}
