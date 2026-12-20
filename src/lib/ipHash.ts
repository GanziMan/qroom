import "server-only";
import { createHmac } from "node:crypto";

/** Client IP from Vercel's forwarding headers. Never store it raw. */
export function clientIp(headers: Headers): string {
  return headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "0.0.0.0";
}

/** HMAC-SHA256 of the IP with SCAN_HASH_PEPPER, used for scans and trial limits. */
export function ipHash(headers: Headers): string {
  const pepper = process.env.SCAN_HASH_PEPPER;
  if (!pepper) throw new Error("Missing SCAN_HASH_PEPPER");
  return createHmac("sha256", pepper).update(clientIp(headers)).digest("hex");
}
