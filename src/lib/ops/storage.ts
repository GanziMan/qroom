import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

const BUCKETS = ["uploads", "renders", "exports"] as const;

/** Every object path under a folder (Storage `list` is one level deep, folders have no id). */
async function listAll(bucket: string, prefix: string): Promise<string[]> {
  const storage = supabaseAdmin().storage.from(bucket);
  const out: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await storage.list(prefix, { limit: 1000, offset });
    if (error) throw error;
    for (const e of data ?? []) {
      const path = `${prefix}/${e.name}`;
      if (e.id === null) out.push(...(await listAll(bucket, path)));
      else out.push(path);
    }
    if (!data || data.length < 1000) return out;
  }
}

/**
 * Deletes everything a user (prefix `{userId}`) or one property (`{userId}/{propertyId}`) stored.
 * All app paths start with `{userId}/{propertyId}/`, in every bucket.
 */
export async function removeStoragePrefix(prefix: string): Promise<number> {
  let removed = 0;
  for (const bucket of BUCKETS) {
    const paths = await listAll(bucket, prefix);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await supabaseAdmin().storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) throw error;
      removed += Math.min(100, paths.length - i);
    }
  }
  return removed;
}
