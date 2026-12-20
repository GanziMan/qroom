import type { Plan } from "./products";

export type Entitlements = {
  maxProperties: number;
  maxAppliancesPerProperty: number;
  watermark: boolean;
  privateArrivalLinks: boolean;
  scanHistoryDays: number;
  monthlyGuestViews: number | null; // null = unlimited (fair use)
};

const FREE: Entitlements = {
  maxProperties: 1,
  maxAppliancesPerProperty: 2,
  watermark: true,
  privateArrivalLinks: false,
  scanHistoryDays: 7,
  monthlyGuestViews: 200,
};

const PAID = (maxProperties: number): Entitlements => ({
  maxProperties,
  maxAppliancesPerProperty: 15,
  watermark: false,
  privateArrivalLinks: true,
  scanHistoryDays: 365,
  monthlyGuestViews: null,
});

/** Resolve entitlements from profiles.plan (+ expiry for subscriptions). Server-side only. */
export function entitlementsFor(plan: Plan, planExpiresAt: Date | null, now = new Date()): Entitlements {
  if (plan === "free") return FREE;
  if ((plan === "pro_1" || plan === "pro_3") && planExpiresAt && planExpiresAt < now) return FREE;
  return PAID(plan === "pro_3" || plan === "lifetime_3" ? 3 : 1);
}
