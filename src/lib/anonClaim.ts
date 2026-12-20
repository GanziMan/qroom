import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Short-lived, signed cookie that remembers which anonymous trial user started a sign-in.
 * If the visitor ends up in an account that already exists, /auth/callback uses it to move
 * the trial (property, appliance, labels) into that account with adopt_anonymous_data().
 */
export const ANON_CLAIM_COOKIE = "qroom_anon_claim";
const TTL_SECONDS = 60 * 60;

function secret(): string {
  const s = process.env.ANON_CLAIM_SECRET;
  if (!s) throw new Error("Missing ANON_CLAIM_SECRET");
  return s;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function makeAnonClaim(anonUserId: string, now = Date.now()): string {
  const payload = `${anonUserId}.${Math.floor(now / 1000) + TTL_SECONDS}`;
  return `${payload}.${sign(payload)}`;
}

/** Returns the anonymous user id if the cookie is valid and unexpired. */
export function readAnonClaim(value: string | undefined, now = Date.now()): string | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [id, exp, mac] = parts;
  const expected = Buffer.from(sign(`${id}.${exp}`));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(exp) * 1000 < now) return null;
  return id;
}

export const anonClaimCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: TTL_SECONDS,
};

/** Move a remembered anonymous trial into `userId`. Returns true if something was adopted. */
export async function adoptAnonymousTrial(claimCookie: string | undefined, userId: string): Promise<boolean> {
  const anonId = readAnonClaim(claimCookie);
  if (!anonId || anonId === userId) return false;
  const { supabaseAdmin } = await import("@/lib/supabase/admin");
  const { error } = await supabaseAdmin().rpc("adopt_anonymous_data", { p_anon: anonId, p_user: userId });
  if (error) {
    // Already adopted or the anonymous user is gone: nothing left to move.
    console.error("adopt_anonymous_data failed", error.message);
    return false;
  }
  return true;
}
