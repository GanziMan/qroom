import { NextResponse, type NextRequest } from "next/server";
import { removeStoragePrefix } from "@/lib/ops/storage";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { reportError } from "@/lib/ops/report";

export const maxDuration = 300;

/**
 * Daily cleanup (vercel.json, 04:00 KST). Vercel Cron sends `Authorization: Bearer $CRON_SECRET`.
 * Deletes unsaved trial users after 7 days (with their files), expired arrival links,
 * scans older than 12 months, stale rate-limit rows, old webhook and job rows.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse(null, { status: 401 });

  const db = supabaseAdmin();
  const { data: rows, error } = await db.rpc("cleanup_rows");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: stale } = await db.rpc("stale_anonymous_users", { p_days: 7, p_limit: 200 });
  let anonDeleted = 0;
  let files = 0;
  for (const id of stale ?? []) {
    try {
      files += await removeStoragePrefix(id);
      const { error: delErr } = await db.auth.admin.deleteUser(id);
      if (delErr) throw delErr;
      anonDeleted++;
    } catch (err) {
      reportError("anonymous cleanup failed", { id }, err);
    }
  }
  return NextResponse.json({ rows, anonymousUsers: anonDeleted, files });
}
