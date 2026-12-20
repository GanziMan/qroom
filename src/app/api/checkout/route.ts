import { NextResponse, type NextRequest } from "next/server";
import { appUrl } from "@/lib/appUrl";
import { polar } from "@/lib/billing/polar";
import { isProductKey, polarProductId } from "@/lib/billing/products";
import { supabaseServer } from "@/lib/supabase/server";
import { reportError } from "@/lib/ops/report";

/**
 * GET /api/checkout?product=pro_1_m → Polar checkout.
 * Built server-side (not the query-string Checkout adapter) so the customer is always the
 * signed-in user: external_customer_id = Supabase user id, never taken from the URL.
 */
export async function GET(req: NextRequest) {
  const product = req.nextUrl.searchParams.get("product");
  if (!isProductKey(product)) return NextResponse.redirect(new URL("/dashboard/upgrade", req.url), 303);

  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(`/api/checkout?product=${product}`)}`, req.url), 303);
  }

  try {
    const checkout = await polar().checkouts.create({
      products: [polarProductId(product)],
      external_customer_id: user.id,
      customer_email: user.email ?? null,
      metadata: { product_key: product },
      success_url: `${appUrl()}/dashboard/upgrade/success?checkout_id={CHECKOUT_ID}`,
      return_url: `${appUrl()}/dashboard/upgrade`,
    });
    return NextResponse.redirect(checkout.url, 303);
  } catch (err) {
    reportError("checkout failed", { product }, err);
    return NextResponse.redirect(new URL("/dashboard/upgrade?error=checkout", req.url), 303);
  }
}
