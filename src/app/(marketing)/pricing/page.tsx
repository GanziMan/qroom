import Link from "next/link";
import { PRODUCTS } from "@/lib/billing/products";

export const metadata = { title: "Pricing · Qroom" };

const ROWS = [
  { name: "Free", price: "$0", detail: "1 property · 2 appliance labels in total · small \"Made with Qroom\" mark on prints", cta: { href: "/try", label: "Start free" } },
  { name: "Pro · 1 property", price: `$${PRODUCTS.pro_1_m.priceUsd}/month or $${PRODUCTS.pro_1_y.priceUsd}/year`, detail: `${PRODUCTS.pro_1_m.credits} labels a month (${PRODUCTS.pro_1_y.credits} a year) · no watermark · private arrival links` },
  { name: "Pro · 3 properties", price: `$${PRODUCTS.pro_3_m.priceUsd}/month or $${PRODUCTS.pro_3_y.priceUsd}/year`, detail: `${PRODUCTS.pro_3_m.credits} labels a month (${PRODUCTS.pro_3_y.credits} a year) · no watermark · private arrival links` },
  { name: "Founding Host · 1 property", price: `$${PRODUCTS.lifetime_1.priceUsd} once`, detail: `${PRODUCTS.lifetime_1.credits} labels included · no watermark · private arrival links · no subscription` },
  { name: "Founding Host · 3 properties", price: `$${PRODUCTS.lifetime_3.priceUsd} once`, detail: `${PRODUCTS.lifetime_3.credits} labels included · no watermark · private arrival links · no subscription` },
] as const;

export default function PricingPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-semibold">Pricing</h1>
      <p className="text-neutral-700">
        1 credit = 1 appliance labelled. Re-translating, re-rendering and reprinting the same appliance is free, and failed analyses are refunded
        automatically. Paid plans allow up to 15 appliances per property.
      </p>
      <div className="flex flex-col gap-3">
        {ROWS.map((r) => (
          <div key={r.name} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-neutral-200 p-4">
            <div>
              <p className="font-medium">{r.name}</p>
              <p className="text-sm text-neutral-600">{r.detail}</p>
            </div>
            <p className="font-semibold">{r.price}</p>
          </div>
        ))}
      </div>
      <div className="flex gap-3">
        <Link href="/try" className="rounded-md bg-neutral-900 px-4 py-2.5 font-medium text-white">
          Try it free
        </Link>
        <Link href="/dashboard/upgrade" className="rounded-md border px-4 py-2.5">
          Choose a plan
        </Link>
      </div>
      <p className="text-sm text-neutral-600">
        All prices are in USD. Sales tax / VAT is calculated and collected at checkout by our merchant of record, Polar (polar.sh). Subscriptions renew
        monthly or yearly until canceled; you can cancel any time in the customer portal from your account page. Credits have no cash value. Unused
        subscription credits carry over for at most one billing period. See the <Link href="/refund-policy">refund policy</Link>.
      </p>
    </main>
  );
}
