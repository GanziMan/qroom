import { NextResponse, type NextRequest } from "next/server";
import { webhooks } from "@polar-sh/sdk/2026-10";
import { orderCredits, productKeyFor, subscriptionRowStatus, userIdFrom } from "@/lib/billing/events";
import { PRODUCTS, productByPolarId } from "@/lib/billing/products";
import type { Json } from "@/lib/supabase/database.types";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { reportError } from "@/lib/ops/report";

const SUBSCRIPTION_EVENTS = new Set([
  "subscription.created",
  "subscription.active",
  "subscription.updated",
  "subscription.canceled",
  "subscription.uncanceled",
  "subscription.past_due",
  "subscription.revoked",
]);

const lookup = (id: string) => productByPolarId(id)?.key;

/**
 * Polar webhooks (API 2026-10). Signature checked with the SDK, deliveries deduplicated by
 * `webhook-id`, and every RPC is idempotent, so a retry after a 500 is safe.
 * order.paid grants credits (purchases and every renewal); subscription.* and lifetime orders set the plan.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.POLAR_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 500 });

  const body = await req.text();
  const headers = {
    "webhook-id": req.headers.get("webhook-id") ?? "",
    "webhook-timestamp": req.headers.get("webhook-timestamp") ?? "",
    "webhook-signature": req.headers.get("webhook-signature") ?? "",
  };
  let event: webhooks.WebhookPayload;
  try {
    event = await webhooks.validateEvent(body, headers, secret);
  } catch (err) {
    if (err instanceof webhooks.PolarWebhookVerificationError) return NextResponse.json({ error: "invalid_signature" }, { status: 403 });
    return NextResponse.json({ received: true, ignored: true }); // unknown event type for this API version
  }

  const db = supabaseAdmin();
  const eventId = headers["webhook-id"];
  const { data: fresh, error: beginErr } = await db.rpc("begin_webhook", {
    p_provider: "polar",
    p_event_id: eventId,
    p_type: event.type,
    p_payload: JSON.parse(body) as Json,
  });
  if (beginErr) return NextResponse.json({ error: "db" }, { status: 500 });
  if (!fresh) return NextResponse.json({ received: true, duplicate: true });

  try {
    await handle(event);
  } catch (err) {
    reportError("polar webhook failed", { eventId, type: event.type }, err);
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
  await db.rpc("finish_webhook", { p_provider: "polar", p_event_id: eventId });
  return NextResponse.json({ received: true });
}

async function handle(event: webhooks.WebhookPayload) {
  const db = supabaseAdmin();

  if (event.type === "order.paid") {
    const o = event.data;
    const userId = userIdFrom(o.customer.external_id);
    const key = productKeyFor(o.product_id, lookup);
    if (!userId) return console.warn("order without our customer id", { order: o.id });
    if (!key) return console.warn("order for unknown product", { order: o.id, product: o.product_id });
    const { data, error } = await db.rpc("record_paid_order", {
      p_user: userId,
      p_order_id: o.id,
      p_checkout_id: o.checkout_id ?? "",
      p_subscription_id: o.subscription_id ?? "",
      p_customer_id: o.customer_id,
      p_product_id: o.product_id ?? "",
      p_product_key: key,
      p_product_type: PRODUCTS[key].type,
      p_amount_cents: o.total_amount,
      p_currency: o.currency,
      p_billing_reason: o.billing_reason,
      p_credits: orderCredits(key, o.billing_reason),
      p_payload: { id: o.id, billing_reason: o.billing_reason, status: o.status, total_amount: o.total_amount } as Json,
    });
    if (error) throw error;
    if (data === "unknown_user") console.warn("order for unknown user", { order: o.id });
    return;
  }

  if (event.type === "order.refunded") {
    const o = event.data;
    const { error } = await db.rpc("record_order_refund", { p_order_id: o.id, p_full: o.status === "refunded" });
    if (error) throw error;
    return;
  }

  if (SUBSCRIPTION_EVENTS.has(event.type) && "data" in event && event.type.startsWith("subscription.")) {
    const s = (event as webhooks.WebhookSubscriptionUpdatedPayload).data;
    const userId = userIdFrom(s.customer.external_id);
    const key = productKeyFor(s.product_id, lookup);
    if (!userId || !key) return console.warn("subscription not ours", { sub: s.id });
    const { error } = await db.rpc("record_subscription", {
      p_user: userId,
      p_subscription_id: s.id,
      p_product_id: s.product_id,
      p_product_key: key,
      p_status: subscriptionRowStatus(event.type, s.status, s.cancel_at_period_end),
      p_period_start: s.current_period_start,
      p_period_end: s.current_period_end,
      p_cancel_at_period_end: s.cancel_at_period_end,
    });
    if (error) throw error;
  }
}
