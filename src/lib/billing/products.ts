/**
 * Product catalogue. Swap the provider mapping here if Polar ever has to be replaced
 * (backup candidates in PRD §1.5). Product IDs come from env so sandbox and production differ.
 */
export type Plan = "free" | "pro_1" | "pro_3" | "lifetime_1" | "lifetime_3";
export type ProductKey = "pro_1_m" | "pro_1_y" | "pro_3_m" | "pro_3_y" | "lifetime_1" | "lifetime_3";

type Product = {
  key: ProductKey;
  name: string;
  type: "subscription" | "one_time";
  priceUsd: number;
  credits: number; // per period for subscriptions, once for lifetime
  plan: Plan;
  envVar: string;
};

export const PRODUCTS: Record<ProductKey, Product> = {
  pro_1_m: { key: "pro_1_m", name: "Qroom Pro — 1 property (monthly)", type: "subscription", priceUsd: 9, credits: 20, plan: "pro_1", envVar: "POLAR_PRODUCT_PRO1_M" },
  pro_1_y: { key: "pro_1_y", name: "Qroom Pro — 1 property (yearly)", type: "subscription", priceUsd: 79, credits: 240, plan: "pro_1", envVar: "POLAR_PRODUCT_PRO1_Y" },
  pro_3_m: { key: "pro_3_m", name: "Qroom Pro — 3 properties (monthly)", type: "subscription", priceUsd: 19, credits: 50, plan: "pro_3", envVar: "POLAR_PRODUCT_PRO3_M" },
  pro_3_y: { key: "pro_3_y", name: "Qroom Pro — 3 properties (yearly)", type: "subscription", priceUsd: 149, credits: 600, plan: "pro_3", envVar: "POLAR_PRODUCT_PRO3_Y" },
  lifetime_1: { key: "lifetime_1", name: "Qroom Founding Host — Lifetime 1 property", type: "one_time", priceUsd: 29, credits: 10, plan: "lifetime_1", envVar: "POLAR_PRODUCT_LIFETIME1" },
  lifetime_3: { key: "lifetime_3", name: "Qroom Founding Host — Lifetime 3 properties", type: "one_time", priceUsd: 69, credits: 30, plan: "lifetime_3", envVar: "POLAR_PRODUCT_LIFETIME3" },
};

export function polarProductId(key: ProductKey): string {
  const id = process.env[PRODUCTS[key].envVar];
  if (!id) throw new Error(`Missing ${PRODUCTS[key].envVar}`);
  return id;
}

export function productByPolarId(polarId: string): Product | undefined {
  return Object.values(PRODUCTS).find((p) => process.env[p.envVar] === polarId);
}

export function isProductKey(v: unknown): v is ProductKey {
  return typeof v === "string" && Object.hasOwn(PRODUCTS, v);
}
