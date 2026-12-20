import { getAccount } from "@/lib/account";
import { PRODUCTS, type ProductKey } from "@/lib/billing/products";

export const metadata = { title: "Plans · Qroom" };

const GROUPS: { title: string; note: string; keys: ProductKey[] }[] = [
  { title: "Founding Host · pay once", note: "Recommended. No subscription. Credits included; top up later if you need more.", keys: ["lifetime_1", "lifetime_3"] },
  { title: "Pro · monthly", note: "Fresh credits every month. Cancel any time.", keys: ["pro_1_m", "pro_3_m"] },
  { title: "Pro · yearly", note: "Same as monthly, about 27% less.", keys: ["pro_1_y", "pro_3_y"] },
];

/** Plan picker. Each button goes through /api/checkout, which builds the Polar checkout for this user. */
export default async function UpgradePage({ searchParams }: PageProps<"/dashboard/upgrade">) {
  const { plan, credits } = await getAccount();
  const { error } = await searchParams;

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Plans</h1>
        <p className="text-sm text-neutral-600">
          You&apos;re on <strong>{plan === "free" ? "Free" : plan}</strong> with {credits} {credits === 1 ? "credit" : "credits"}. 1 credit = 1 appliance
          labelled. Paid plans remove the Qroom mark from prints and unlock private arrival links.
        </p>
      </div>
      {error === "checkout" && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          Checkout could not start. Please try again in a moment.
        </p>
      )}
      {GROUPS.map((g) => (
        <div key={g.title} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{g.title}</h2>
          <p className="text-sm text-neutral-600">{g.note}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {g.keys.map((k) => {
              const p = PRODUCTS[k];
              const props = p.plan.endsWith("_3") ? 3 : 1;
              const per = p.type === "one_time" ? "once" : k.endsWith("_y") ? "/ year" : "/ month";
              return (
                <div key={k} className="flex flex-col gap-2 rounded-md border border-neutral-200 p-4">
                  <p className="font-medium">
                    {props} {props === 1 ? "property" : "properties"}
                  </p>
                  <p className="text-2xl font-semibold">
                    ${p.priceUsd} <span className="text-sm font-normal text-neutral-600">{per}</span>
                  </p>
                  <p className="text-sm text-neutral-600">
                    {p.credits} credits{p.type === "subscription" ? (k.endsWith("_y") ? " per year" : " per month") : ""} · up to 15 appliances per property · no watermark
                  </p>
                  {/* Plain link, not <Link>: a prefetch must never start a checkout. */}
                  <a href={`/api/checkout?product=${k}`} className="mt-1 rounded-md bg-neutral-900 px-3 py-2 text-center text-sm font-medium text-white">
                    Choose
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <p className="text-xs text-neutral-500">Prices in USD before tax. Payments are handled by Polar, our merchant of record. Full refund within 14 days of your first payment.</p>
    </section>
  );
}
