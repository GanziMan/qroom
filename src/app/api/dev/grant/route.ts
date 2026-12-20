import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { isProductKey, PRODUCTS } from "@/lib/billing/products";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Local testing only: POST /api/dev/grant?product=lifetime_1 records a fake paid order for the
 * signed-in user through the same RPC the webhook uses. 404 in production.
 */
export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === "production") return new NextResponse(null, { status: 404 });
  const product = req.nextUrl.searchParams.get("product") ?? "lifetime_1";
  if (!isProductKey(product)) return NextResponse.json({ error: "bad_product" }, { status: 400 });
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return NextResponse.json({ error: "sign_in" }, { status: 401 });

  const p = PRODUCTS[product];
  const db = supabaseAdmin();
  const orderId = `dev_${randomUUID()}`;
  let subId = "";
  if (p.type === "subscription") {
    subId = `dev_sub_${randomUUID()}`;
    const days = product.endsWith("_y") ? 365 : 30;
    await db.rpc("record_subscription", {
      p_user: user.id,
      p_subscription_id: subId,
      p_product_id: "dev",
      p_product_key: product,
      p_status: "active",
      p_period_start: new Date().toISOString(),
      p_period_end: new Date(Date.now() + days * 86_400_000).toISOString(),
      p_cancel_at_period_end: false,
    });
  }
  const { data, error } = await db.rpc("record_paid_order", {
    p_user: user.id,
    p_order_id: orderId,
    p_checkout_id: "",
    p_subscription_id: subId,
    p_customer_id: "dev",
    p_product_id: "dev",
    p_product_key: product,
    p_product_type: p.type,
    p_amount_cents: p.priceUsd * 100,
    p_currency: "usd",
    p_billing_reason: p.type === "subscription" ? "subscription_create" : "purchase",
    p_credits: p.credits,
    p_payload: { dev: true },
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ result: data, orderId });
}
