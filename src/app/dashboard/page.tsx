import Link from "next/link";
import { getAccount } from "@/lib/account";
import { supabaseServer } from "@/lib/supabase/server";
import { NewPropertyForm } from "./NewPropertyForm";

export const metadata = { title: "Dashboard · Qroom" };

export default async function DashboardPage() {
  const { user, email, entitlements } = await getAccount();
  const supabase = await supabaseServer();
  const { data: properties } = await supabase
    .from("properties")
    .select("id, name, appliances(count)")
    .eq("user_id", user.id)
    .order("created_at");

  const list = properties ?? [];
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Your properties</h1>
      <p className="text-sm text-neutral-600">Signed in as {email}.</p>
      {list.length > 0 && (
        <ul className="flex flex-col gap-2">
          {list.map((p) => (
            <li key={p.id}>
              <Link href={`/dashboard/properties/${p.id}`} className="block rounded-md border border-neutral-200 p-3 hover:bg-neutral-50">
                <span className="font-medium">{p.name}</span>{" "}
                <span className="text-sm text-neutral-500">· {p.appliances[0]?.count ?? 0} appliances</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {list.length < entitlements.maxProperties ? (
        <NewPropertyForm />
      ) : (
        <p className="text-sm text-neutral-600">
          Your plan covers {entitlements.maxProperties} {entitlements.maxProperties === 1 ? "property" : "properties"}.
          {entitlements.maxProperties < 3 && (
            <>
              {" "}
              <Link href="/dashboard/upgrade" className="underline">
                A 3-property plan
              </Link>{" "}
              adds two more.
            </>
          )}
        </p>
      )}
    </section>
  );
}
