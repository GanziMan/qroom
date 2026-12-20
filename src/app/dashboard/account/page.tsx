import { getAccount } from "@/lib/account";
import { DeleteForm } from "../DeleteForm";
import { deleteAccount } from "../deleteActions";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Account · Qroom" };

/** Plan, credits and purchase history. Subscription changes and receipts live in the Polar portal. */
export default async function AccountPage() {
  const { user, email, plan, credits } = await getAccount();
  const supabase = await supabaseServer();
  const [{ data: payments }, { data: profile }] = await Promise.all([
    supabase.from("payments").select("id, product_key, amount_cents, currency, status, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("profiles").select("plan_expires_at").eq("id", user.id).maybeSingle(),
  ]);
  const list = payments ?? [];

  return (
    <section className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">Account</h1>
      <dl className="grid grid-cols-[8rem_1fr] gap-y-1 text-sm">
        <dt className="text-neutral-600">Email</dt>
        <dd>{email}</dd>
        <dt className="text-neutral-600">Plan</dt>
        <dd>
          {plan}
          {profile?.plan_expires_at && <span className="text-neutral-600"> · renews or ends {new Date(profile.plan_expires_at).toISOString().slice(0, 10)}</span>}
        </dd>
        <dt className="text-neutral-600">Credits</dt>
        <dd>{credits}</dd>
      </dl>
      <div className="flex gap-3 text-sm">
        <a href="/dashboard/upgrade" className="underline">
          {plan === "free" ? "Upgrade" : "Change plan"}
        </a>
        {list.length > 0 && (
          <a href="/api/portal" className="underline">
            Manage billing &amp; receipts
          </a>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Purchases</h2>
        {list.length === 0 && <p className="text-sm text-neutral-600">No purchases yet.</p>}
        <ul className="flex flex-col gap-1 text-sm">
          {list.map((p) => (
            <li key={p.id} className="flex justify-between rounded border border-neutral-200 px-3 py-2">
              <span>
                {p.created_at.slice(0, 10)} · {p.product_key}
              </span>
              <span>
                {((p.amount_cents ?? 0) / 100).toFixed(2)} {(p.currency ?? "usd").toUpperCase()}
                {p.status !== "paid" && <span className="text-neutral-500"> · {p.status}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <DeleteForm
        action={deleteAccount}
        title="Delete my account"
        description="Deletes every property, photo, sticker, QR code and guide page. Printed QR codes stop working. A renewing subscription must be canceled first."
      />
    </section>
  );
}
