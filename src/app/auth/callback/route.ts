import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safeNext";
import { ANON_CLAIM_COOKIE, adoptAnonymousTrial } from "@/lib/anonClaim";

/**
 * OAuth (Google), Google identity linking for trial users, and email-link sign-in land here.
 * - Linking an anonymous trial user to Google keeps the same user id: nothing to move.
 * - If that Google account already exists, Supabase returns identity_already_exists: we send
 *   the visitor to a normal sign-in, and after it the trial is adopted into that account.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"));
  const errorCode = url.searchParams.get("error_code");

  if (errorCode === "identity_already_exists") {
    const login = new URL("/login", url.origin);
    login.searchParams.set("next", next);
    login.searchParams.set("reason", "existing");
    return NextResponse.redirect(login);
  }

  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await supabaseServer();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const res = NextResponse.redirect(new URL(next, url.origin));
      const claim = request.cookies.get(ANON_CLAIM_COOKIE)?.value;
      if (claim && !data.user.is_anonymous) {
        await adoptAnonymousTrial(claim, data.user.id);
        res.cookies.delete(ANON_CLAIM_COOKIE);
      }
      return res;
    }
  }

  const login = new URL("/login", url.origin);
  login.searchParams.set("error", "auth");
  login.searchParams.set("next", next);
  return NextResponse.redirect(login);
}
