import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { ANON_CLAIM_COOKIE, anonClaimCookieOptions, makeAnonClaim } from "@/lib/anonClaim";

/**
 * Called by the "Save & get PDF" gate right before the anonymous visitor signs in.
 * Remembers the anonymous user id so the trial can be adopted if they sign in to an existing account.
 */
export async function POST() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "no_session" }, { status: 401 });
  if (!user.is_anonymous) return NextResponse.json({ ok: true, anonymous: false });

  const res = NextResponse.json({ ok: true, anonymous: true });
  res.cookies.set(ANON_CLAIM_COOKIE, makeAnonClaim(user.id), anonClaimCookieOptions);
  return res;
}
