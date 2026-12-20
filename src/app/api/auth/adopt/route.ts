import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { ANON_CLAIM_COOKIE, adoptAnonymousTrial } from "@/lib/anonClaim";

/** After an email-code sign-in (no callback redirect), move the visitor's trial into the account. */
export async function POST(request: NextRequest) {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return NextResponse.json({ adopted: false }, { status: 401 });

  const adopted = await adoptAnonymousTrial(request.cookies.get(ANON_CLAIM_COOKIE)?.value, user.id);
  const res = NextResponse.json({ adopted });
  res.cookies.delete(ANON_CLAIM_COOKIE);
  return res;
}
