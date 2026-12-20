import { PaymentWaiter } from "./PaymentWaiter";

export const metadata = { title: "Thank you · Qroom" };

export default async function SuccessPage({ searchParams }: PageProps<"/dashboard/upgrade/success">) {
  const { checkout_id } = await searchParams;
  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-2xl font-semibold">Thank you!</h1>
      <PaymentWaiter checkoutId={typeof checkout_id === "string" ? checkout_id : null} />
    </section>
  );
}
