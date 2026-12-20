import { CustomerPortal } from "@polar-sh/nextjs";
import type { NextRequest } from "next/server";
import { appUrl } from "@/lib/appUrl";
import { polarEnvironment } from "@/lib/billing/polar";
import { supabaseServer } from "@/lib/supabase/server";

/** Polar customer portal for the signed-in host (subscriptions, receipts, cancel). */
export async function GET(req: NextRequest) {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return Response.redirect(new URL("/login?next=/dashboard/account", req.url), 303);
  const handler = CustomerPortal({
    accessToken: process.env.POLAR_ACCESS_TOKEN ?? "",
    environment: polarEnvironment(),
    returnUrl: `${appUrl()}/dashboard/account`,
    getExternalCustomerId: async () => user.id,
  });
  return handler(req);
}
