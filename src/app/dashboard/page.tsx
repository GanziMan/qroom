import { getAccount } from "@/lib/account";

export const metadata = { title: "Dashboard · Qroom" };

export default async function DashboardPage() {
  const { email, entitlements } = await getAccount();
  return (
    <section className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">Your properties</h1>
      <p className="text-neutral-600">Signed in as {email}.</p>
      <p className="text-neutral-600">
        Your plan covers {entitlements.maxProperties} {entitlements.maxProperties === 1 ? "property" : "properties"}. Property setup
        arrives in the next update.
      </p>
    </section>
  );
}
