import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/** Has the webhook recorded the payment for this checkout yet? Polled by the success page. */
export async function GET(req: NextRequest) {
  const checkoutId = req.nextUrl.searchParams.get("checkout_id");
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !checkoutId) return NextResponse.json({ done: false }, { status: 400 });
  // RLS: users read their own payments only.
  const { data } = await supabase.from("payments").select("id").eq("provider_checkout_id", checkoutId).limit(1).maybeSingle();
  return NextResponse.json({ done: Boolean(data) });
}
